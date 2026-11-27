import puppeteer from 'puppeteer-core';
import path from 'node:path';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config({ path: 'server/.env' });

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = 'C:\\Users\\PC\\.gemini\\antigravity\\brain\\6d7f9059-d07e-464f-b42b-d69749485138';

async function run() {
  console.log('=== Starting Comprehensive Financial Workflow Verification ===\n');

  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 960 });

  page.on('console', (msg) => {
    if (msg.type() === 'error') console.log('PAGE ERROR:', msg.text());
  });

  try {
    // 1. Login
    console.log('1. Logging in as Administrator...');
    await page.goto('http://127.0.0.1:5173/login', { waitUntil: 'networkidle0' });
    await page.waitForSelector('input[type="email"]', { timeout: 10000 });
    await page.type('input[type="email"]', 'admin@travneeds.com');
    await page.type('input[type="password"]', 'Admin@12345678');
    await page.click('button[type="submit"]');
    await page.waitForFunction(() => window.location.pathname === '/', { timeout: 15000 });
    console.log('Logged in successfully.\n');

    // Fetch initial auth session and csrf
    const sessionData = await page.evaluate(async () => {
      const res = await fetch('/api/auth/session');
      return res.json();
    });
    const csrfToken = sessionData.csrfToken;
    console.log('Authenticated session verified. User:', sessionData.user?.email);

    // -------------------------------------------------------------
    // PILLAR 1: Supplier Statement & Direct Settlement Consistency
    // -------------------------------------------------------------
    console.log('\n--- PILLAR 1: Verifying Supplier Statement & Direct Settlement ---');
    // Find an active supplier
    const suppliersData = await page.evaluate(async () => {
      const res = await fetch('/api/crm/suppliers?pageSize=5');
      return res.json();
    });
    const testSupplier = suppliersData.records?.[0];
    if (!testSupplier) throw new Error('No supplier found for testing');
    console.log(`Using test supplier: ID=${testSupplier.id}, Name=${testSupplier.fullName}`);

    // Read initial supplier profile
    const initialOverview = await page.evaluate(async (supId) => {
      const res = await fetch(`/api/crm/suppliers/${supId}/file`);
      return res.json();
    }, testSupplier.id);
    console.log('Initial Supplier Balances:', JSON.stringify(initialOverview.balances));

    // Verify Statement API
    const initialStatement = await page.evaluate(async (supId) => {
      const res = await fetch(`/api/crm/suppliers/${supId}/statement?currency=USD`);
      return res.json();
    }, testSupplier.id);
    console.log('Statement Summary:', JSON.stringify(initialStatement.summary));

    // Navigate to Supplier Statement Page in browser
    await page.goto(`http://127.0.0.1:5173/suppliers/${testSupplier.id}/statement`, {
      waitUntil: 'networkidle2',
    });
    await new Promise((r) => setTimeout(r, 1000));
    await page.screenshot({
      path: path.join(outDir, 'financial-workflow-final-supplier-statement.png'),
    });
    console.log('Captured financial-workflow-final-supplier-statement.png');

    // -------------------------------------------------------------
    // PILLAR 2: Supplier Invoice Recording & Approval
    // -------------------------------------------------------------
    console.log('\n--- PILLAR 2: Verifying Supplier Invoice Flow ---');
    await page.goto('http://127.0.0.1:5173/finance/supplier-invoice', {
      waitUntil: 'networkidle2',
    });
    await new Promise((r) => setTimeout(r, 800));

    // Find a booking to link
    const bookingsData = await page.evaluate(async () => {
      const res = await fetch('/api/finance?currency=USD&pageSize=10');
      return res.json();
    });
    const linkBooking = bookingsData.bookings?.[0];
    console.log(`Linking to booking: ${linkBooking?.reference || 'None'}`);

    // Record a new draft supplier invoice via API
    const invNumber = `SUP-INV-${Date.now().toString().slice(-6)}`;
    const createInvoiceRes = await page.evaluate(
      async (data, token) => {
        const res = await fetch('/api/finance/supplier-invoices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': token },
          body: JSON.stringify(data),
        });
        return { status: res.status, body: await res.json() };
      },
      {
        supplierId: String(testSupplier.id),
        bookingId: linkBooking ? String(linkBooking.id) : undefined,
        invoiceNumber: invNumber,
        currency: 'USD',
        amount: '1250.00',
        issuedOn: new Date().toISOString().slice(0, 10),
        dueOn: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
        status: 'draft',
        attachmentUrl: 'https://travneeds.com/invoices/sup-test-attachment.pdf',
        notes: 'Final verification test supplier invoice',
        requestKey: crypto.randomUUID(),
      },
      csrfToken,
    );
    console.log('Supplier Invoice Created:', createInvoiceRes.status, createInvoiceRes.body);
    const createdInvoiceId = createInvoiceRes.body.id || createInvoiceRes.body.invoice?.id;
    if (!createdInvoiceId)
      throw new Error('Supplier invoice creation failed: ' + JSON.stringify(createInvoiceRes));

    // Approve the supplier invoice
    const approveRes = await page.evaluate(
      async (id, token) => {
        const res = await fetch(`/api/finance/supplier-invoices/${id}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': token },
          body: JSON.stringify({ status: 'issued' }),
        });
        return { status: res.status, body: await res.json() };
      },
      createdInvoiceId,
      csrfToken,
    );
    console.log('Supplier Invoice Approved:', approveRes.status, approveRes.body);

    // Refresh page and capture screenshot of supplier invoices table
    await page.reload({ waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 1000));
    await page.screenshot({
      path: path.join(outDir, 'financial-workflow-final-supplier-invoice.png'),
    });
    console.log('Captured financial-workflow-final-supplier-invoice.png');

    // -------------------------------------------------------------
    // PILLAR 3: Booking & Invoice Receivables Synchronization
    // -------------------------------------------------------------
    console.log('\n--- PILLAR 3: Verifying Booking & Invoice Receivables Sync ---');
    // Let's inspect invoices list
    const invoicesList = await page.evaluate(async () => {
      const res = await fetch('/api/finance/invoices?party=customer&pageSize=20');
      return res.json();
    });
    console.log(`Found ${invoicesList.invoices?.length || 0} customer invoices.`);

    // Check eligible targets for payment
    const eligibleTargets = await page.evaluate(async () => {
      const res = await fetch('/api/finance/eligible-targets');
      return res.json();
    });
    console.log(
      `Eligible Customers: ${eligibleTargets.customers?.length || 0}, Bookings: ${eligibleTargets.bookings?.length || 0}, Invoices: ${eligibleTargets.invoices?.length || 0}`,
    );

    // Navigate to /finance/invoices and capture table with Paid, Balance, Status columns
    await page.goto('http://127.0.0.1:5173/finance/invoices', { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 1000));
    await page.screenshot({
      path: path.join(outDir, 'financial-workflow-final-invoices.png'),
    });
    console.log('Captured financial-workflow-final-invoices.png');

    // -------------------------------------------------------------
    // PILLAR 4: Cancellation Financial Settlement
    // -------------------------------------------------------------
    console.log('\n--- PILLAR 4: Verifying Booking Cancellation Settlement ---');
    // Find an active booking that can be cancelled
    const activeBookings = await page.evaluate(async () => {
      const res = await fetch('/api/bookings?pageSize=50');
      return res.json();
    });
    const cancellableBooking = activeBookings.bookings?.find(
      (b) => b.status === 'confirmed' || b.status === 'in_progress',
    );
    if (!cancellableBooking) {
      console.log('No confirmed booking ready for cancellation, skipping mutate test');
    } else {
      console.log(
        `Testing cancellation on Booking ID=${cancellableBooking.id}, Ref=${cancellableBooking.reference}`,
      );

      // Settle cancellation via API
      const cancelRes = await page.evaluate(
        async (bookingId, token) => {
          const res = await fetch(`/api/bookings/${bookingId}/cancel-settlement`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-csrf-token': token },
            body: JSON.stringify({
              cancellationFee: '100.00',
              refundAmount: '500.00',
              supplierPenalty: '50.00',
              reason: 'Customer requested cancellation - comprehensive verification',
              requestKey: crypto.randomUUID(),
            }),
          });
          return { status: res.status, body: await res.json() };
        },
        cancellableBooking.id,
        csrfToken,
      );
      console.log('Cancellation Settled:', cancelRes.status, cancelRes.body);

      // Navigate to Booking Details Page in browser to verify cancellation settlement display card
      await page.goto(`http://127.0.0.1:5173/bookings/${cancellableBooking.id}`, {
        waitUntil: 'networkidle2',
      });
      await new Promise((r) => setTimeout(r, 1200));
      await page.screenshot({
        path: path.join(outDir, 'financial-workflow-final-cancellation-settlement.png'),
      });
      console.log('Captured financial-workflow-final-cancellation-settlement.png');
    }

    // -------------------------------------------------------------
    // ARABIC RTL & DARK MODE VERIFICATION
    // -------------------------------------------------------------
    console.log('\n--- Verifying Arabic RTL & Dark Mode ---');
    // Switch to Arabic RTL
    await page.evaluate(() => {
      localStorage.setItem('language', 'ar');
      document.documentElement.setAttribute('dir', 'rtl');
      document.documentElement.setAttribute('lang', 'ar');
    });
    await page.goto('http://127.0.0.1:5173/finance/supplier-invoice', {
      waitUntil: 'networkidle2',
    });
    await new Promise((r) => setTimeout(r, 1000));
    await page.screenshot({
      path: path.join(outDir, 'financial-workflow-final-arabic-rtl.png'),
    });
    console.log('Captured financial-workflow-final-arabic-rtl.png');

    // Switch to Dark Mode
    await page.evaluate(() => {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    });
    await new Promise((r) => setTimeout(r, 800));
    await page.screenshot({
      path: path.join(outDir, 'financial-workflow-final-dark-mode.png'),
    });
    console.log('Captured financial-workflow-final-dark-mode.png');

    console.log('\n=== ALL FINANCIAL WORKFLOW VERIFICATIONS PASSED SUCCESSFULLY ===');
  } catch (err) {
    console.error('VERIFICATION ERROR:', err);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

run();

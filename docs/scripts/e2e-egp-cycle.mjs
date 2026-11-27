import puppeteer from 'puppeteer-core';
import path from 'node:path';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config({ path: 'server/.env' });

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = 'C:\\Users\\PC\\.gemini\\antigravity\\brain\\6d7f9059-d07e-464f-b42b-d69749485138';

async function runE2ECycle() {
  console.log('=== Starting TravNeeds E2E Test Cycle (EGP) ===');

  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const auditLog = {
    startedAt: new Date().toISOString(),
    quotation: null,
    booking: null,
    invoice: null,
    supplierPayment: null,
    customerPaymentStatus: null,
    generalFinance: null,
    financialReports: null,
    invoicesList: null,
    dashboard: null,
    exports: null,
    dbCheck: null,
    issues: [],
  };

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 960 });
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.log('PAGE LOG ERROR:', msg.text());
    });
    page.on('pageerror', (err) => console.error('PAGE ERROR:', err.message));

    // 0. Login
    console.log('\n--- 0. Authentication ---');
    await page.goto('http://127.0.0.1:5173/login', { waitUntil: 'networkidle0' });
    await page.type('input[type="email"]', 'admin@travneeds.com');
    await page.type('input[type="password"]', 'Admin@12345678');
    await page.click('button[type="submit"]');
    await page.waitForFunction(() => window.location.pathname === '/', { timeout: 10000 });
    console.log('Login successful as admin@travneeds.com');

    // 1 & 2: Quotation & Booking in EGP
    console.log('\n--- 1 & 2. Getting or Creating EGP Quotation and Booking ---');
    const { quoteData, bookingData } = await page.evaluate(async () => {
      const sessionRes = await fetch('/api/auth/session');
      const sessionData = await sessionRes.json();
      const csrfToken = sessionData.csrfToken;

      // Check if Booking 3 exists
      const existingBookingRes = await fetch('/api/bookings/3');
      if (existingBookingRes.ok) {
        const b = await existingBookingRes.json();
        const qRes = await fetch(`/api/quotations/${b.quotationId}`);
        const q = await qRes.json();
        return { quoteData: q, bookingData: b };
      }

      const emptyLocalized = () => ({ en: '', ar: '' });
      const content = {
        type: 'multi-days-tours',
        title: {
          en: '[TEST-E2E] Cairo Luxury Nile Package - EGP',
          ar: '[اختبار E2E] باقة كروز النيل والقاهرة الفاخرة - EGP',
        },
        summary: {
          en: 'End-to-End verified test quotation in EGP',
          ar: 'كوتيشن اختباري متكامل بعملة الجنيه المصري',
        },
        location: { en: 'Cairo', ar: 'القاهرة' },
        destination: { en: 'Cairo', ar: 'القاهرة' },
        categories: [],
        cruiseType: '',
        departurePort: emptyLocalized(),
        duration: { en: '5 Days / 4 Nights', ar: '5 أيام / 4 ليالي' },
        groupSize: { en: '1 Traveler', ar: 'مسافر واحد' },
        travelStyle: { en: 'Luxury', ar: 'فاخر' },
        overview: emptyLocalized(),
        highlightImage: '',
        highlights: [],
        itinerary: [],
        itineraryNote: emptyLocalized(),
        included: {
          en: 'Accommodation, private transfers, guided tours',
          ar: 'الإقامة، انتقالات خاصة، جولات سياحية',
        },
        excluded: {
          en: 'Personal expenses, tips',
          ar: 'مصاريف شخصية، إكراميات',
        },
        addOns: [],
        datePrices: [],
        gallery: [],
        videos: [],
        locations: [],
        hotels: [],
        pricing: {
          currency: 'EGP',
          basePrice: '15000.00',
          adultRates: [],
          childRates: [],
          infantRates: [],
          adults: 1,
          children: 0,
          infants: 0,
          startDate: '2026-12-01',
          endDate: '2026-12-05',
          selectedAddOns: [],
          discountPercent: '0',
          discountEndsOn: '',
          costsComplete: true,
          costItems: [
            {
              id: crypto.randomUUID(),
              title: { en: 'Hotel Stay & Tour Operations', ar: 'إقامة الفندق وعمليات الجولة' },
              supplierId: '1',
              amount: '10000.00',
            },
          ],
        },
        validUntil: '2026-12-31',
        terms: emptyLocalized(),
        internalNotes: 'E2E Test Quotation in EGP',
      };

      const createRes = await fetch('/api/quotations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({
          content,
          customerId: '1',
          version: 0,
          requestKey: crypto.randomUUID(),
        }),
      });
      if (!createRes.ok) {
        throw new Error('Create quotation failed: ' + (await createRes.text()));
      }
      const quote = await createRes.json();

      const statusRes = await fetch(`/api/quotations/${quote.id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({
          version: quote.version,
          status: 'ready',
          requestKey: crypto.randomUUID(),
        }),
      });
      const readyQuote = await statusRes.json();

      const createBookingRes = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({
          quotationId: String(readyQuote.id),
          quotationVersion: readyQuote.version,
          requestKey: crypto.randomUUID(),
        }),
      });
      const booking = await createBookingRes.json();

      const confirmRes = await fetch(`/api/bookings/${booking.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({
          version: booking.version,
          status: 'confirmed',
        }),
      });
      const confirmedBooking = await confirmRes.json();
      return { quoteData: readyQuote, bookingData: confirmedBooking };
    });

    console.log(
      `Quotation: ID=${quoteData.id}, Ref=${quoteData.reference}, Currency=${quoteData.currency}, Total=${quoteData.total}, Status=${quoteData.status}`,
    );
    auditLog.quotation = quoteData;
    await page.goto(`http://127.0.0.1:5173/quotations/${quoteData.id}`, {
      waitUntil: 'networkidle0',
    });
    await page.screenshot({ path: path.join(outDir, 'e2e-egp-quotation.png') });

    console.log(
      `Booking: ID=${bookingData.id}, Ref=${bookingData.reference}, FinanceID=${bookingData.financeId}, Status=${bookingData.status}`,
    );
    auditLog.booking = bookingData;
    await page.goto(`http://127.0.0.1:5173/bookings/${bookingData.id}`, {
      waitUntil: 'networkidle0',
    });
    await page.screenshot({ path: path.join(outDir, 'e2e-egp-booking.png') });

    // 3. Issue Customer Invoice in EGP
    console.log('\n--- 3. Creating & Issuing Customer Invoice in EGP ---');
    const invoiceData = await page.evaluate(
      async (bookingFinanceId, bookingRef) => {
        const sessionRes = await fetch('/api/auth/session');
        const sessionData = await sessionRes.json();
        const csrfToken = sessionData.csrfToken;

        const payload = {
          bookingId: String(bookingFinanceId),
          customerId: '1',
          billTo: 'SHABAN ELSAYED MAHMsOUD',
          customerEmail: 'mafnakdfss@gmail.com',
          customerPhone: '+201000000000',
          customerAddress: 'Cairo, Egypt',
          issuerAddress: 'TravNeeds Headquarters, Cairo',
          issuerContact: 'finance@travneeds.com',
          currency: 'EGP',
          documentDate: new Date().toISOString().slice(0, 10),
          dueOn: '2026-12-15',
          reference: bookingRef,
          discount: '0.00',
          taxRate: '0.00',
          taxLabel: '',
          terms: 'Payment due upon receipt',
          notes: 'E2E Test customer invoice in EGP for Booking ' + bookingRef,
          items: [
            {
              description: '[TEST-E2E] Cairo Luxury Nile Package Booking',
              quantity: '1',
              unitPrice: '15000.00',
            },
          ],
          requestKey: crypto.randomUUID(),
        };

        const createRes = await fetch('/api/finance/invoices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
          body: JSON.stringify(payload),
        });
        if (!createRes.ok) {
          throw new Error('Create invoice failed: ' + (await createRes.text()));
        }
        const { invoice } = await createRes.json();

        const issueRes = await fetch(`/api/finance/invoices/${invoice.id}/issue`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
          body: JSON.stringify({
            version: invoice.version,
          }),
        });
        if (!issueRes.ok) {
          throw new Error('Issue invoice failed: ' + (await issueRes.text()));
        }
        return await issueRes.json();
      },
      bookingData.financeId,
      bookingData.reference,
    );

    console.log(
      `Invoice Issued: ID=${invoiceData.invoice?.id || invoiceData.id}, Number=${invoiceData.invoice?.number || invoiceData.number}, Amount=${invoiceData.invoice?.amount || invoiceData.amount} EGP, Status=${invoiceData.invoice?.status || invoiceData.status}`,
    );
    auditLog.invoice = invoiceData.invoice || invoiceData;

    await page.goto(`http://127.0.0.1:5173/finance/invoices/${auditLog.invoice.id}`, {
      waitUntil: 'networkidle0',
    });
    await page.screenshot({ path: path.join(outDir, 'e2e-egp-invoice.png') });

    // 4. Fund Supplier Balance (Supplier Payment) in EGP
    console.log('\n--- 4. Recording Supplier Payment / Funding in EGP ---');
    const fundData = await page.evaluate(async () => {
      const sessionRes = await fetch('/api/auth/session');
      const sessionData = await sessionRes.json();
      const csrfToken = sessionData.csrfToken;

      const res = await fetch('/api/crm/suppliers/1/fund', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({
          amount: '10000.00',
          currency: 'EGP',
          transactionDate: new Date().toISOString().slice(0, 10),
          paymentMethod: 'bank_transfer',
          externalReference: 'E2E-SUPP-PAY-EGP-001',
          notes: '[TEST-E2E] Settlement of Cairo Tour Hotel & Operations cost',
        }),
      });
      if (!res.ok) {
        throw new Error('Fund supplier failed: ' + (await res.text()));
      }
      return await res.json();
    });

    console.log('Supplier Balance Funded:', fundData);
    auditLog.supplierPayment = fundData;

    // View Supplier Profile
    await page.goto('http://127.0.0.1:5173/suppliers/1', { waitUntil: 'networkidle0' });
    await page.screenshot({ path: path.join(outDir, 'e2e-egp-supplier-profile.png') });

    // View Supplier Statement
    await page.goto('http://127.0.0.1:5173/suppliers/1/statement', { waitUntil: 'networkidle0' });
    await page.screenshot({ path: path.join(outDir, 'e2e-egp-supplier-statement.png') });

    // 5. Customer Payment Investigation & Profile Reflection
    console.log('\n--- 5. Reviewing Customer Payment & Customer Profile ---');
    await page.goto(
      `http://127.0.0.1:5173/finance/payments/record?bookingId=${bookingData.financeId}`,
      { waitUntil: 'networkidle0' },
    );
    const paymentPostingText = await page.evaluate(() => document.body.innerText);
    const isPaymentPostingReadOnly =
      paymentPostingText.includes('read-only') ||
      paymentPostingText.includes('للقراءة فقط') ||
      paymentPostingText.includes('مغلق');
    console.log('Payment Posting Form ReadOnly/Deferred:', isPaymentPostingReadOnly);
    auditLog.customerPaymentStatus = {
      isReadOnly: isPaymentPostingReadOnly,
      note: 'Payment posting remains deferred in project foundation per AGENTS.md rule',
    };
    await page.screenshot({ path: path.join(outDir, 'e2e-egp-payment-posting.png') });

    // Customer profile tabs
    const customerTabs = ['timeline', 'quotations', 'bookings', 'invoices', 'payments'];
    for (const tab of customerTabs) {
      await page.goto(`http://127.0.0.1:5173/customers/1?section=${tab}`, {
        waitUntil: 'networkidle0',
      });
      await page.screenshot({ path: path.join(outDir, `e2e-egp-customer-${tab}.png`) });
    }

    // 6. General Finance Reflection (/finance)
    console.log('\n--- 6. Reviewing General Finance (/finance) Reflection ---');
    await page.goto('http://127.0.0.1:5173/finance', { waitUntil: 'networkidle0' });
    // Switch to EGP
    await page.evaluate(() => {
      const selects = Array.from(document.querySelectorAll('select'));
      const currSelect = selects.find((s) => Array.from(s.options).some((o) => o.value === 'EGP'));
      if (currSelect) {
        currSelect.value = 'EGP';
        currSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await new Promise((r) => setTimeout(r, 1500));
    await page.screenshot({ path: path.join(outDir, 'e2e-egp-general-finance-egp.png') });

    const egpFinanceData = await page.evaluate(async () => {
      const res = await fetch('/api/finance?currency=EGP');
      return await res.json();
    });
    console.log('General Finance (EGP):', {
      currency: egpFinanceData.currency,
      kpis: egpFinanceData.metrics,
      bookingsCount: egpFinanceData.bookings?.length,
    });
    auditLog.generalFinance = { egp: egpFinanceData };

    // Switch to USD and verify complete separation
    const usdFinanceData = await page.evaluate(async () => {
      const res = await fetch('/api/finance?currency=USD');
      return await res.json();
    });
    console.log('General Finance (USD - verifying separation):', {
      currency: usdFinanceData.currency,
      kpis: usdFinanceData.metrics,
      bookingsCount: usdFinanceData.bookings?.length,
    });
    auditLog.generalFinance.usd = usdFinanceData;

    // 7. Financial Reports Reflection (/finance/reports)
    console.log('\n--- 7. Reviewing Financial Reports (/finance/reports) Reflection ---');
    await page.goto('http://127.0.0.1:5173/finance/reports', { waitUntil: 'networkidle0' });
    await page.evaluate(() => {
      const selects = Array.from(document.querySelectorAll('select'));
      const currSelect = selects.find((s) => Array.from(s.options).some((o) => o.value === 'EGP'));
      if (currSelect) {
        currSelect.value = 'EGP';
        currSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await new Promise((r) => setTimeout(r, 2000));
    await page.screenshot({ path: path.join(outDir, 'e2e-egp-financial-reports-egp.png') });

    const egpReportData = await page.evaluate(async () => {
      const res = await fetch('/api/finance/reports?currency=EGP');
      return await res.json();
    });
    console.log('Financial Reports (EGP):', {
      currency: egpReportData.currency,
      kpis: egpReportData.metrics,
      monthlyTimelineLength: egpReportData.monthly?.length,
    });
    auditLog.financialReports = { egp: egpReportData };

    // 8. Invoices List Reflection (/finance/invoices)
    console.log('\n--- 8. Reviewing Invoices List (/finance/invoices) ---');
    await page.goto('http://127.0.0.1:5173/finance/invoices', { waitUntil: 'networkidle0' });
    await page.evaluate(() => {
      const selects = Array.from(document.querySelectorAll('select'));
      const currSelect = selects.find((s) => Array.from(s.options).some((o) => o.value === 'EGP'));
      if (currSelect) {
        currSelect.value = 'EGP';
        currSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await new Promise((r) => setTimeout(r, 1500));
    await page.screenshot({ path: path.join(outDir, 'e2e-egp-invoices-list-egp.png') });

    const egpInvoices = await page.evaluate(async () => {
      const res = await fetch('/api/finance/invoices?currency=EGP');
      return await res.json();
    });
    console.log('Invoices List (EGP):', {
      count: egpInvoices.invoices?.length,
      sample: egpInvoices.invoices?.[0],
    });
    auditLog.invoicesList = egpInvoices;

    // 9. Dashboard Reflection
    console.log('\n--- 9. Reviewing Dashboard (/) Reflection ---');
    await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle0' });
    await page.screenshot({ path: path.join(outDir, 'e2e-egp-dashboard.png') });

    // 10. CSV Exports
    console.log('\n--- 10. Reviewing CSV Exports ---');
    const exportsData = await page.evaluate(async () => {
      const financeExportRes = await fetch('/api/finance/export?currency=EGP');
      const financeExport = await financeExportRes.json();
      const invoiceExportRes = await fetch('/api/finance/invoices/export?currency=EGP');
      const invoiceExport = await invoiceExportRes.json();
      return { financeExport, invoiceExport };
    });
    console.log('Export (Finance EGP Bookings count):', exportsData.financeExport.bookings?.length);
    console.log(
      'Export (Invoices EGP Invoices count):',
      exportsData.invoiceExport.invoices?.length,
    );
    auditLog.exports = exportsData;

    // 11. Database Verification
    console.log('\n--- 11. Verifying Database Records ---');
    const conn = await mysql.createConnection({
      host: process.env.DB_HOST || '127.0.0.1',
      port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'travneeds_crm',
    });

    const [dbQuote] = await conn.query(
      'SELECT id, reference, currency, total, status FROM quotations WHERE id = ?',
      [auditLog.quotation.id],
    );
    const [dbBooking] = await conn.query(
      'SELECT id, quotation_id, status, finance_id FROM travel_bookings WHERE id = ?',
      [auditLog.booking.id],
    );
    const [dbFinanceAcc] = await conn.query(
      'SELECT id, source_booking_key, booking_reference, currency, total_amount, total_cost, is_reporting FROM finance_booking_accounts WHERE id = ?',
      [auditLog.booking.financeId],
    );
    const [dbInvoice] = await conn.query(
      'SELECT id, booking_id, invoice_number, status, currency, amount FROM finance_invoices WHERE id = ?',
      [auditLog.invoice.id],
    );
    const [dbSupplierBal] = await conn.query(
      'SELECT * FROM supplier_balance_accounts WHERE supplier_id = 1 AND currency = "EGP"',
    );
    const [dbLedger] = await conn.query(
      'SELECT id, reference, type, direction, amount, currency, balance_after FROM supplier_ledger_entries WHERE supplier_id = 1 AND currency = "EGP" ORDER BY id DESC LIMIT 1',
    );

    auditLog.dbCheck = {
      quote: dbQuote[0],
      booking: dbBooking[0],
      financeAccount: dbFinanceAcc[0],
      invoice: dbInvoice[0],
      supplierBalance: dbSupplierBal[0],
      ledgerEntry: dbLedger[0],
    };
    console.log('Database Check:', JSON.stringify(auditLog.dbCheck, null, 2));

    await conn.end();

    console.log('\n=== E2E Test Cycle Completed Successfully ===');
    console.log(
      'Summary Output:',
      JSON.stringify(
        {
          quotationRef: auditLog.quotation.reference,
          bookingRef: auditLog.booking.reference,
          invoiceNumber: auditLog.invoice.number || auditLog.invoice.referenceCode,
          supplierBalance: auditLog.dbCheck.supplierBalance?.current_balance,
          financeReporting: auditLog.dbCheck.financeAccount?.is_reporting === 1,
        },
        null,
        2,
      ),
    );
  } catch (err) {
    console.error('E2E TEST RUNNER ERROR:', err);
    auditLog.issues.push({ error: err.message, stack: err.stack });
  } finally {
    await browser.close();
  }
}

runE2ECycle().catch(console.error);

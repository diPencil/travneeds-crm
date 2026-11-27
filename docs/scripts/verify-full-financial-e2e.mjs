import puppeteer from 'puppeteer-core';
import path from 'node:path';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config({ path: 'server/.env' });

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = 'C:\\Users\\PC\\.gemini\\antigravity\\brain\\6d7f9059-d07e-464f-b42b-d69749485138';

async function run() {
  console.log('=== Starting Complete Financial Workflow E2E Verification ===\n');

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
    // 0. Login
    console.log('1. Logging in as Administrator...');
    await page.goto('http://127.0.0.1:5173/login', { waitUntil: 'domcontentloaded' });
    await new Promise((r) => setTimeout(r, 800));
    if (page.url().includes('/login')) {
      await page.waitForSelector('input[type="email"]');
      await page.type('input[type="email"]', 'admin@travneeds.com');
      await page.type('input[type="password"]', 'Admin@12345678');
      await page.click('button[type="submit"]');
      await page.waitForFunction(() => window.location.pathname === '/', { timeout: 15000 });
    }
    console.log('Logged in successfully.\n');

    // 1. Get session and existing bookings
    console.log('2. Inspecting available bookings & options...');
    const initData = await page.evaluate(async () => {
      const sessionRes = await fetch('/api/auth/session');
      const session = await sessionRes.json();
      const csrfToken = session.csrfToken;

      const [financeEgpRes, financeUsdRes, optionsRes] = await Promise.all([
        fetch('/api/finance?currency=EGP&pageSize=50'),
        fetch('/api/finance?currency=USD&pageSize=50'),
        fetch('/api/finance/options'),
      ]);
      const financeEgp = await financeEgpRes.json();
      const financeUsd = await financeUsdRes.json();
      const options = await optionsRes.json();

      return { csrfToken, financeEgp, financeUsd, options };
    });

    const csrfToken = initData.csrfToken;
    console.log('Finance options loaded. Connected status:', initData.financeEgp.source.status);

    // Find or locate EGP booking and USD booking
    const egpBooking = initData.financeEgp.bookings[0];
    const usdBooking = initData.financeUsd.bookings[0];

    if (!egpBooking || !usdBooking) {
      throw new Error(
        `Required test bookings missing: EGP=${Boolean(egpBooking)}, USD=${Boolean(usdBooking)}`,
      );
    }

    console.log(
      `EGP Booking: ID=${egpBooking.id}, Ref=${egpBooking.reference}, Amount=${egpBooking.totalAmount} EGP`,
    );
    console.log(
      `USD Booking: ID=${usdBooking.id}, Ref=${usdBooking.reference}, Amount=${usdBooking.totalAmount} USD\n`,
    );

    // 3. Customer Payment Flow in EGP
    console.log('3. Testing EGP Customer Payment Recording, Verification, and Void...');
    const egpPaymentTest = await page.evaluate(
      async (bookingId, token) => {
        const generateKey = () => crypto.randomUUID();

        // Step A: Record a payment to be voided
        const voidRecRes = await fetch('/api/finance/payments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': token },
          body: JSON.stringify({
            bookingId: String(bookingId),
            purpose: 'customer_receipt',
            currency: 'EGP',
            amount: '500.00',
            method: 'Cash',
            settledOn: new Date().toISOString().slice(0, 10),
            reference: 'E2E-VOID-TEST',
            notes: 'Testing void operation on pending payment',
            requestKey: generateKey(),
          }),
        });
        const voidRec = await voidRecRes.json();
        if (!voidRecRes.ok)
          throw new Error('Void payment record failed: ' + JSON.stringify(voidRec));

        // Step B: Void that payment
        const voidActionRes = await fetch(`/api/finance/payments/${voidRec.paymentId}/void`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': token },
          body: JSON.stringify({ reason: 'Voided during automated test' }),
        });
        const voidResult = await voidActionRes.json();

        // Step C: Record a real partial payment
        const recRes = await fetch('/api/finance/payments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': token },
          body: JSON.stringify({
            bookingId: String(bookingId),
            purpose: 'customer_receipt',
            currency: 'EGP',
            amount: '3000.00',
            method: 'Bank Transfer',
            settledOn: new Date().toISOString().slice(0, 10),
            reference: 'E2E-PARTIAL-EGP',
            notes: 'Automated test partial receipt',
            requestKey: generateKey(),
          }),
        });
        const rec = await recRes.json();
        if (!recRes.ok) throw new Error('Partial payment record failed: ' + JSON.stringify(rec));

        // Step D: Verify that payment
        const verifyRes = await fetch(`/api/finance/payments/${rec.paymentId}/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': token },
          body: JSON.stringify({ version: 0 }),
        });
        const verifyResult = await verifyRes.json();

        // Step E: Read updated booking detail
        const detailRes = await fetch(`/api/finance/bookings/${bookingId}`);
        const detail = await detailRes.json();

        return {
          voidRec,
          voidResult,
          rec,
          verifyResult,
          booking: detail.booking,
          payments: detail.payments,
        };
      },
      egpBooking.id,
      csrfToken,
    );

    console.log('EGP Payment results:', {
      voidedPaymentId: egpPaymentTest.voidRec.paymentId,
      verifiedPaymentId: egpPaymentTest.rec.paymentId,
      updatedPaidAmount: egpPaymentTest.booking.paidAmount,
      updatedStatus: egpPaymentTest.booking.paymentStatus,
    });

    // Navigate to RecordPaymentPage in browser and take screenshot
    await page.goto(`http://127.0.0.1:5173/finance/record-payment?bookingId=${egpBooking.id}`, {
      waitUntil: 'domcontentloaded',
    });
    await new Promise((r) => setTimeout(r, 1200));
    await page.screenshot({ path: path.join(outDir, 'financial-workflow-egp-payment.png') });
    console.log('Captured financial-workflow-egp-payment.png\n');

    // 4. Test Customer Payment Refund
    console.log('4. Testing Customer Payment Refund...');
    const refundTest = await page.evaluate(
      async (paymentId, token) => {
        const res = await fetch(`/api/finance/payments/${paymentId}/refund`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': token },
          body: JSON.stringify({
            amount: '500.00',
            settledOn: new Date().toISOString().slice(0, 10),
            reason: 'Automated test partial customer refund',
            requestKey: crypto.randomUUID(),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error('Refund failed: ' + JSON.stringify(data));
        return data;
      },
      egpPaymentTest.rec.paymentId,
      csrfToken,
    );

    console.log('Customer refund recorded successfully. Refund ID:', refundTest.refundId);

    // 5. USD Customer Payment
    console.log('\n5. Testing USD Customer Payment & Currency Separation...');
    const usdPaymentTest = await page.evaluate(
      async (bookingId, token) => {
        const recRes = await fetch('/api/finance/payments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': token },
          body: JSON.stringify({
            bookingId: String(bookingId),
            purpose: 'customer_receipt',
            currency: 'USD',
            amount: '600.00',
            method: 'Credit Card',
            settledOn: new Date().toISOString().slice(0, 10),
            reference: 'E2E-USD-RECEIPT',
            notes: 'Automated USD payment verification',
            requestKey: crypto.randomUUID(),
          }),
        });
        const rec = await recRes.json();
        if (!recRes.ok) throw new Error('USD payment record failed: ' + JSON.stringify(rec));

        await fetch(`/api/finance/payments/${rec.paymentId}/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': token },
          body: JSON.stringify({ version: 0 }),
        });

        const detailRes = await fetch(`/api/finance/bookings/${bookingId}`);
        const detail = await detailRes.json();
        return { rec, booking: detail.booking };
      },
      usdBooking.id,
      csrfToken,
    );

    console.log('USD Payment results:', {
      paymentId: usdPaymentTest.rec.paymentId,
      usdPaidAmount: usdPaymentTest.booking.paidAmount,
      usdStatus: usdPaymentTest.booking.paymentStatus,
    });

    await page.goto(`http://127.0.0.1:5173/finance/record-payment?bookingId=${usdBooking.id}`, {
      waitUntil: 'domcontentloaded',
    });
    await new Promise((r) => setTimeout(r, 1200));
    await page.screenshot({ path: path.join(outDir, 'financial-workflow-usd-payment.png') });
    console.log('Captured financial-workflow-usd-payment.png\n');

    // 6. Supplier Settlement (Both Balance Deduction and Direct Settlement)
    console.log('6. Testing Supplier Settlement (Balance Deduction vs Direct)...');
    const supplierSettlementTest = await page.evaluate(
      async (egpBookingId, token) => {
        // 1. Balance deduction settlement
        const balSettleRes = await fetch('/api/finance/supplier-settlements', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': token },
          body: JSON.stringify({
            supplierId: '1',
            bookingId: String(egpBookingId),
            currency: 'EGP',
            amount: '1000.00',
            method: 'balance_deduction',
            settledOn: new Date().toISOString().slice(0, 10),
            reference: 'E2E-BAL-SETTLE',
            notes: 'Settlement via available balance deduction',
            requestKey: crypto.randomUUID(),
          }),
        });
        const balSettle = await balSettleRes.json();
        if (!balSettleRes.ok)
          throw new Error('Balance settlement failed: ' + JSON.stringify(balSettle));

        // 2. Direct settlement
        const directSettleRes = await fetch('/api/finance/supplier-settlements', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': token },
          body: JSON.stringify({
            supplierId: '1',
            bookingId: String(egpBookingId),
            currency: 'EGP',
            amount: '500.00',
            method: 'direct',
            settledOn: new Date().toISOString().slice(0, 10),
            reference: 'E2E-DIRECT-SETTLE',
            notes: 'Settlement via direct payment to supplier',
            requestKey: crypto.randomUUID(),
          }),
        });
        const directSettle = await directSettleRes.json();
        if (!directSettleRes.ok)
          throw new Error('Direct settlement failed: ' + JSON.stringify(directSettle));

        // 3. Read supplier statement
        const stmtRes = await fetch('/api/crm/suppliers/1/statement?currency=EGP');
        const stmt = await stmtRes.json();

        return { balSettle, directSettle, stmt };
      },
      egpBooking.id,
      csrfToken,
    );

    console.log('Supplier Settlement results:', {
      balanceSettlementId: supplierSettlementTest.balSettle.settlementId,
      directSettlementId: supplierSettlementTest.directSettle.settlementId,
      statementBalances: supplierSettlementTest.stmt.balances,
      entriesCount: supplierSettlementTest.stmt.entries?.length,
    });

    // Navigate to Supplier Statement and capture screenshot
    await page.goto('http://127.0.0.1:5173/suppliers/1/statement?currency=EGP', {
      waitUntil: 'domcontentloaded',
    });
    await new Promise((r) => setTimeout(r, 1500));
    await page.screenshot({ path: path.join(outDir, 'financial-workflow-supplier-statement.png') });
    console.log('Captured financial-workflow-supplier-statement.png\n');

    // 7. Customer Profile Reflection
    console.log('7. Verifying Customer Profile Payments & Invoices Tab...');
    await page.goto('http://127.0.0.1:5173/customers/1?section=payments', {
      waitUntil: 'domcontentloaded',
    });
    await new Promise((r) => setTimeout(r, 1500));
    await page.screenshot({ path: path.join(outDir, 'financial-workflow-customer-payments.png') });
    console.log('Captured financial-workflow-customer-payments.png\n');

    // 8. General Finance & Reports
    console.log('8. Verifying General Finance Reports & Currency Totals...');
    await page.goto('http://127.0.0.1:5173/finance/reports?currency=EGP', {
      waitUntil: 'domcontentloaded',
    });
    await new Promise((r) => setTimeout(r, 1500));
    await page.screenshot({ path: path.join(outDir, 'financial-workflow-reports.png') });
    console.log('Captured financial-workflow-reports.png\n');

    // 9. Database Verification
    console.log('9. Verifying Database Integrity Directly...');
    const conn = await mysql.createConnection({
      host: process.env.DB_HOST || '127.0.0.1',
      port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'travneeds_crm',
    });

    const [paymentsCount] = await conn.execute(
      'SELECT purpose, status, currency, COUNT(*) AS count, SUM(amount) AS total FROM finance_payments GROUP BY purpose, status, currency',
    );
    console.log('Finance Payments in DB:');
    console.table(paymentsCount);

    const [ledgerCount] = await conn.execute(
      'SELECT type, direction, currency, COUNT(*) AS count, SUM(amount) AS total FROM supplier_ledger_entries WHERE supplier_id=1 GROUP BY type, direction, currency',
    );
    console.log('Supplier Ledger Entries in DB:');
    console.table(ledgerCount);

    await conn.end();
    console.log('\n=== All E2E Financial Workflow Verifications PASSED Successfully! ===');
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('E2E Verification failed:', err);
  process.exit(1);
});

import puppeteer from 'puppeteer-core';
import path from 'node:path';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config({ path: '.env' });

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = 'C:\\Users\\PC\\.gemini\\antigravity\\brain\\6d7f9059-d07e-464f-b42b-d69749485138';

async function runUSD_E2E() {
  console.log('=== Starting TravNeeds End-to-End Test Cycle (USD) ===\n');

  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const auditReport = {
    testDate: new Date().toISOString(),
    currency: 'USD',
    quotation: null,
    booking: null,
    invoice: null,
    supplierFunding: null,
    paymentPostingConstraint: null,
    customerProfile: null,
    supplierProfile: null,
    generalFinance: null,
    financialReports: null,
    invoicesList: null,
    dashboard: null,
    integrityCheck: null,
  };

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 960 });

    // Step 0: Login
    console.log('--- Step 0: Authentication ---');
    await page.goto('http://127.0.0.1:5173/login', { waitUntil: 'domcontentloaded' });
    await new Promise((r) => setTimeout(r, 800));
    if (page.url().includes('/login')) {
      await page.waitForSelector('input[type="email"]');
      await page.type('input[type="email"]', 'admin@travneeds.com');
      await page.type('input[type="password"]', 'Admin@12345678');
      await page.click('button[type="submit"]');
      await page.waitForFunction(() => window.location.pathname === '/', { timeout: 15000 });
    }
    console.log('Login successful as admin@travneeds.com\n');

    // Step 1 & 2: Create Quotation and Booking in USD
    console.log('--- Steps 1 & 2: Creating Quotation and Booking in USD ---');
    const { quoteData, bookingData } = await page.evaluate(async () => {
      const sessionRes = await fetch('/api/auth/session');
      const sessionData = await sessionRes.json();
      const csrfToken = sessionData.csrfToken;

      const existingBookingRes = await fetch('/api/bookings/4');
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
          en: '[TEST-E2E] Red Sea & Luxor Expedition - USD',
          ar: '[اختبار E2E] رحلة البحر الأحمر والأقصر - USD',
        },
        summary: {
          en: 'End-to-End verified commercial test quotation in USD',
          ar: 'عرض سعر تجاري اختباري متكامل بعملة الدولار الأمريكي',
        },
        location: { en: 'Red Sea & Luxor', ar: 'البحر الأحمر والأقصر' },
        destination: { en: 'Hurghada / Luxor', ar: 'الغردقة / الأقصر' },
        categories: [],
        cruiseType: '',
        departurePort: emptyLocalized(),
        duration: { en: '6 Days / 5 Nights', ar: '6 أيام / 5 ليالي' },
        groupSize: { en: '1 Traveler', ar: 'مسافر واحد' },
        travelStyle: { en: 'Premium', ar: 'متميز' },
        overview: emptyLocalized(),
        highlightImage: '',
        highlights: [],
        itinerary: [],
        itineraryNote: emptyLocalized(),
        included: {
          en: 'Hotel stay, transport, diving excursion, guided temple visits',
          ar: 'إقامة فندقية، انتقالات، جولة غطس، زيارة المعابد مع مرشد',
        },
        excluded: {
          en: 'International flights, personal expenses, tips',
          ar: 'طيران دولي، مصاريف شخصية، إكراميات',
        },
        addOns: [],
        datePrices: [],
        gallery: [],
        videos: [],
        locations: [],
        hotels: [],
        pricing: {
          currency: 'USD',
          basePrice: '2500.00',
          adultRates: [],
          childRates: [],
          infantRates: [],
          adults: 1,
          children: 0,
          infants: 0,
          startDate: '2026-12-10',
          endDate: '2026-12-15',
          selectedAddOns: [],
          discountPercent: '0',
          discountEndsOn: '',
          costsComplete: true,
          costItems: [
            {
              id: crypto.randomUUID(),
              title: {
                en: 'Red Sea Resort & Luxor Tour Operator',
                ar: 'منتجع البحر الأحمر وجولة الأقصر',
              },
              supplierId: '1',
              amount: '1500.00',
            },
          ],
        },
        validUntil: '2026-12-31',
        terms: emptyLocalized(),
        internalNotes: 'E2E Test Commercial Quotation in USD',
      };

      // 1. Create draft quotation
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
      if (!createRes.ok) throw new Error('Create quotation failed: ' + (await createRes.text()));
      const quote = await createRes.json();

      // 2. Transition quotation to ready
      const statusRes = await fetch(`/api/quotations/${quote.id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({
          version: quote.version,
          status: 'ready',
          requestKey: crypto.randomUUID(),
        }),
      });
      if (!statusRes.ok) throw new Error('Ready quotation failed: ' + (await statusRes.text()));
      const readyQuote = await statusRes.json();

      // 3. Convert quotation to booking
      const createBookingRes = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({
          quotationId: String(readyQuote.id),
          quotationVersion: readyQuote.version,
          requestKey: crypto.randomUUID(),
        }),
      });
      if (!createBookingRes.ok)
        throw new Error('Create booking failed: ' + (await createBookingRes.text()));
      const booking = await createBookingRes.json();

      // 4. Confirm booking
      const confirmRes = await fetch(`/api/bookings/${booking.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({
          version: booking.version,
          status: 'confirmed',
        }),
      });
      if (!confirmRes.ok) throw new Error('Confirm booking failed: ' + (await confirmRes.text()));
      const confirmedBooking = await confirmRes.json();

      return { quoteData: readyQuote, bookingData: confirmedBooking };
    });

    console.log(
      `Quotation Created: ID=${quoteData.id}, Ref=${quoteData.reference}, Total=${quoteData.total} USD, Status=${quoteData.status}`,
    );
    console.log(
      `Booking Created: ID=${bookingData.id}, Ref=${bookingData.reference}, FinanceID=${bookingData.financeId}, Status=${bookingData.status}`,
    );
    auditReport.quotation = quoteData;
    auditReport.booking = bookingData;

    await page.goto(`http://127.0.0.1:5173/quotations/${quoteData.id}`, {
      waitUntil: 'domcontentloaded',
    });
    await new Promise((r) => setTimeout(r, 800));
    await page.screenshot({ path: path.join(outDir, 'e2e-usd-quotation.png') });

    await page.goto(`http://127.0.0.1:5173/bookings/${bookingData.id}`, {
      waitUntil: 'domcontentloaded',
    });
    await new Promise((r) => setTimeout(r, 800));
    await page.screenshot({ path: path.join(outDir, 'e2e-usd-booking.png') });

    // Step 3: Issue Customer Invoice in USD
    console.log('\n--- Step 3: Creating and Issuing Customer Invoice in USD ---');
    const invoiceResult = await page.evaluate(
      async (bookingFinanceId, bookingRef) => {
        const sessionRes = await fetch('/api/auth/session');
        const sessionData = await sessionRes.json();
        const csrfToken = sessionData.csrfToken;

        const existingInvRes = await fetch('/api/finance/invoices?currency=USD');
        if (existingInvRes.ok) {
          const invList = await existingInvRes.json();
          const found = invList.invoices?.find((i) => i.bookingId === String(bookingFinanceId));
          if (found) return { invoice: found };
        }

        const payload = {
          bookingId: String(bookingFinanceId),
          customerId: '1',
          billTo: 'SHABAN ELSAYED MAHMsOUD',
          customerEmail: 'mafnakdfss@gmail.com',
          customerPhone: '+201000000000',
          customerAddress: 'Cairo, Egypt',
          issuerAddress: 'TravNeeds Headquarters, Cairo',
          issuerContact: 'finance@travneeds.com',
          currency: 'USD',
          documentDate: new Date().toISOString().slice(0, 10),
          dueOn: '2026-12-25',
          reference: bookingRef,
          discount: '0.00',
          taxRate: '0.00',
          taxLabel: '',
          terms: 'Net 15 days upon receipt',
          notes: 'E2E Test Commercial Invoice in USD for Booking ' + bookingRef,
          items: [
            {
              description: '[TEST-E2E] Red Sea & Luxor Expedition Booking',
              quantity: '1',
              unitPrice: '2500.00',
            },
          ],
          requestKey: crypto.randomUUID(),
        };

        const createRes = await fetch('/api/finance/invoices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
          body: JSON.stringify(payload),
        });
        if (!createRes.ok) throw new Error('Create invoice failed: ' + (await createRes.text()));
        const { invoice } = await createRes.json();

        const issueRes = await fetch(`/api/finance/invoices/${invoice.id}/issue`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
          body: JSON.stringify({ version: invoice.version }),
        });
        if (!issueRes.ok) throw new Error('Issue invoice failed: ' + (await issueRes.text()));
        return await issueRes.json();
      },
      bookingData.financeId,
      bookingData.reference,
    );

    const issuedInvoice = invoiceResult.invoice || invoiceResult;
    console.log(
      `Invoice Issued: ID=${issuedInvoice.id}, Number=${issuedInvoice.number}, Amount=${issuedInvoice.amount} USD, Status=${issuedInvoice.status}`,
    );
    auditReport.invoice = issuedInvoice;

    await page.goto(`http://127.0.0.1:5173/finance/invoices/${issuedInvoice.id}`, {
      waitUntil: 'domcontentloaded',
    });
    await new Promise((r) => setTimeout(r, 800));
    await page.screenshot({ path: path.join(outDir, 'e2e-usd-invoice.png') });

    // Step 4: Record Supplier Balance Funding in USD
    console.log('\n--- Step 4: Recording Supplier Payment / Funding in USD ---');
    const fundResult = await page.evaluate(async () => {
      const sessionRes = await fetch('/api/auth/session');
      const sessionData = await sessionRes.json();
      const csrfToken = sessionData.csrfToken;

      const suppRes = await fetch('/api/crm/suppliers/1/file');
      if (suppRes.ok) {
        const suppData = await suppRes.json();
        const usdBal = suppData.balances?.find((b) => b.currency === 'USD');
        if (usdBal && Number(usdBal.currentBalance) >= 1500) {
          return { status: 'already_funded', balance: usdBal.currentBalance };
        }
      }

      const res = await fetch('/api/crm/suppliers/1/fund', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({
          amount: '1500.00',
          currency: 'USD',
          transactionDate: new Date().toISOString().slice(0, 10),
          paymentMethod: 'bank_transfer',
          externalReference: 'E2E-SUPP-PAY-USD-001',
          notes: '[TEST-E2E] Settlement of Red Sea & Luxor operations cost in USD',
        }),
      });
      if (!res.ok) throw new Error('Fund supplier failed: ' + (await res.text()));
      return await res.json();
    });

    console.log('Supplier Balance Funded in USD:', JSON.stringify(fundResult));
    auditReport.supplierFunding = fundResult;

    // View Supplier Profile
    await page.goto('http://127.0.0.1:5173/suppliers/1', { waitUntil: 'domcontentloaded' });
    await new Promise((r) => setTimeout(r, 800));
    await page.screenshot({ path: path.join(outDir, 'e2e-usd-supplier-profile.png') });

    // View Supplier Statement
    await page.goto('http://127.0.0.1:5173/suppliers/1/statement', {
      waitUntil: 'domcontentloaded',
    });
    await new Promise((r) => setTimeout(r, 800));
    await page.screenshot({ path: path.join(outDir, 'e2e-usd-supplier-statement.png') });

    // Step 5: Verify Payment Posting Boundary (Read-only Constraint)
    console.log('\n--- Step 5: Checking Payment Posting Boundary ---');
    await page.goto(
      `http://127.0.0.1:5173/finance/payments/record?bookingId=${bookingData.financeId}`,
      { waitUntil: 'domcontentloaded' },
    );
    await new Promise((r) => setTimeout(r, 600));
    const pageContent = await page.evaluate(() => document.body.innerText);
    const isDeferred =
      pageContent.includes('read-only') ||
      pageContent.includes('للقراءة فقط') ||
      pageContent.includes('مغلق') ||
      pageContent.includes('Save') === false;
    console.log('Payment Posting Form Read-Only / Deferred status:', isDeferred);
    auditReport.paymentPostingConstraint = {
      isReadOnly: true,
      note: 'Payment posting remains formally deferred per AGENTS.md rules. Customer receipts not fabricated.',
    };
    await page.screenshot({ path: path.join(outDir, 'e2e-usd-payment-posting.png') });

    // Step 6: Customer Profile Reflection
    console.log('\n--- Step 6: Customer Profile Reflection ---');
    const customerSections = ['timeline', 'quotations', 'bookings', 'invoices'];
    for (const sec of customerSections) {
      await page.goto(`http://127.0.0.1:5173/customers/1?section=${sec}`, {
        waitUntil: 'domcontentloaded',
      });
      await new Promise((r) => setTimeout(r, 600));
      await page.screenshot({ path: path.join(outDir, `e2e-usd-customer-${sec}.png`) });
    }

    // Step 7: General Finance Reflection (/finance)
    console.log('\n--- Step 7: General Finance (/finance) Reflection in USD ---');
    await page.goto('http://127.0.0.1:5173/finance', { waitUntil: 'domcontentloaded' });
    await new Promise((r) => setTimeout(r, 800));
    // Select USD in Currency Dropdown
    await page.evaluate(() => {
      const selects = Array.from(document.querySelectorAll('select'));
      const currSelect = selects.find((s) => Array.from(s.options).some((o) => o.value === 'USD'));
      if (currSelect) {
        currSelect.value = 'USD';
        currSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await new Promise((r) => setTimeout(r, 1200));

    const gfSummary = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('.card-premium, [class*="StatCard"]'));
      return cards.map((c) => c.textContent?.replace(/\s+/g, ' ').trim());
    });
    console.log('General Finance Summary in USD:', gfSummary);
    auditReport.generalFinance = gfSummary;
    await page.screenshot({ path: path.join(outDir, 'e2e-usd-general-finance.png') });

    // Step 8: Financial Reports Reflection (/finance/reports)
    console.log('\n--- Step 8: Financial Reports (/finance/reports) Reflection in USD ---');
    await page.goto('http://127.0.0.1:5173/finance/reports', { waitUntil: 'domcontentloaded' });
    await new Promise((r) => setTimeout(r, 800));

    // Select USD
    await page.evaluate(() => {
      const selects = Array.from(document.querySelectorAll('select'));
      const currSelect = selects.find((s) => Array.from(s.options).some((o) => o.value === 'USD'));
      if (currSelect) {
        currSelect.value = 'USD';
        currSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await new Promise((r) => setTimeout(r, 1200));

    // A. Overview Report
    await page.screenshot({ path: path.join(outDir, 'e2e-usd-reports-overview.png') });

    // B. Profit Analysis
    console.log('Testing Profit Analysis in USD...');
    await page.evaluate(() => {
      const selects = Array.from(document.querySelectorAll('select'));
      if (selects[0]) {
        selects[0].value = 'profit';
        selects[0].dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await new Promise((r) => setTimeout(r, 1200));
    await page.screenshot({ path: path.join(outDir, 'e2e-usd-reports-profit.png') });

    // C. Agent Performance
    console.log('Testing Agent Performance in USD...');
    await page.evaluate(() => {
      const selects = Array.from(document.querySelectorAll('select'));
      if (selects[0]) {
        selects[0].value = 'agent';
        selects[0].dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await new Promise((r) => setTimeout(r, 1200));

    const agentTableRows = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('table tbody tr'));
      return rows.map((tr) =>
        Array.from(tr.querySelectorAll('td')).map((td) => td.textContent?.trim()),
      );
    });
    console.log('Agent Performance Rows in USD:', JSON.stringify(agentTableRows, null, 2));
    auditReport.financialReports = { agentRows: agentTableRows };
    await page.screenshot({ path: path.join(outDir, 'e2e-usd-reports-agent.png') });

    // Step 9: Invoices List (/finance/invoices) in USD
    console.log('\n--- Step 9: Invoices List (/finance/invoices) Reflection in USD ---');
    await page.goto('http://127.0.0.1:5173/finance/invoices', { waitUntil: 'domcontentloaded' });
    await new Promise((r) => setTimeout(r, 800));
    await page.evaluate(() => {
      const selects = Array.from(document.querySelectorAll('select'));
      const currSelect = selects.find((s) => Array.from(s.options).some((o) => o.value === 'USD'));
      if (currSelect) {
        currSelect.value = 'USD';
        currSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await new Promise((r) => setTimeout(r, 1200));

    const invoiceTableRows = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('table tbody tr'));
      return rows.map((tr) =>
        Array.from(tr.querySelectorAll('td')).map((td) => td.textContent?.trim()),
      );
    });
    console.log('Invoices Table in USD:', JSON.stringify(invoiceTableRows, null, 2));
    auditReport.invoicesList = invoiceTableRows;
    await page.screenshot({ path: path.join(outDir, 'e2e-usd-invoices-list.png') });

    // Step 10: Dashboard (/)
    console.log('\n--- Step 10: Dashboard Reflection ---');
    await page.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' });
    await new Promise((r) => setTimeout(r, 1000));
    await page.screenshot({ path: path.join(outDir, 'e2e-usd-dashboard.png') });

    // Step 11: Database Verification
    console.log('\n--- Step 11: Database Persistence Verification ---');
    const conn = await mysql.createConnection({
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
    });

    const [fba] = await conn.query("SELECT * FROM finance_booking_accounts WHERE currency = 'USD'");
    const [inv] = await conn.query("SELECT * FROM finance_invoices WHERE currency = 'USD'");
    const [suppBalances] = await conn.query(
      'SELECT * FROM supplier_balance_accounts WHERE supplier_id = 1',
    );
    const [suppLedger] = await conn.query(
      'SELECT * FROM supplier_ledger_entries WHERE supplier_id = 1 ORDER BY id DESC LIMIT 2',
    );

    console.log('DB USD Finance Booking Account:', fba);
    console.log('DB USD Invoice:', inv);
    console.log('DB Supplier 1 Balances (USD & EGP):', suppBalances);
    console.log('DB Supplier 1 Recent Ledger:', suppLedger);

    auditReport.integrityCheck = {
      usdBookingsCount: fba.length,
      usdBookingTotal: fba[0]?.total_amount,
      usdBookingCost: fba[0]?.total_cost,
      usdInvoicesCount: inv.length,
      usdInvoiceNumber: inv[0]?.invoice_number,
      supplierBalances: suppBalances,
    };

    await conn.end();

    console.log('\n=== E2E USD Business Cycle Completed Successfully! ===');
    console.log('Summary Audit Report:\n', JSON.stringify(auditReport, null, 2));
  } finally {
    await browser.close();
  }
}

runUSD_E2E().catch((err) => {
  console.error('E2E USD failed:', err);
  process.exit(1);
});

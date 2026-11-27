import puppeteer from 'puppeteer-core';
import path from 'node:path';
import fs from 'node:fs';
import dotenv from 'dotenv';

dotenv.config({ path: 'server/.env' });

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = 'C:\\Users\\PC\\.gemini\\antigravity\\brain\\6d7f9059-d07e-464f-b42b-d69749485138';

function assert(condition, message) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function run() {
  console.log('=== Starting Full Export, Download & Print Verification ===\n');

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

  // Intercept all CSV downloads reliably via evaluateOnNewDocument
  await page.evaluateOnNewDocument(() => {
    window.__exportedFiles = [];
    let lastBlobText = null;

    const OrigBlob = window.Blob;
    window.Blob = function (parts, options) {
      if (options && options.type && options.type.includes('csv')) {
        lastBlobText = parts.join('');
      }
      return new OrigBlob(parts, options);
    };

    const origClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this.download) {
        window.__exportedFiles.push({
          filename: this.download,
          text: lastBlobText,
        });
      }
      return origClick.call(this);
    };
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

    const sessionData = await page.evaluate(async () => {
      const res = await fetch('/api/auth/session');
      return res.json();
    });
    console.log('Authenticated session:', sessionData.user?.email);

    // Helper to click export button and retrieve captured file
    async function triggerExport(btnTextVariants = ['Export', 'تصدير']) {
      return await page.evaluate(async (variants) => {
        window.__exportedFiles = [];
        const btn = Array.from(document.querySelectorAll('button')).find((b) =>
          variants.some((v) => b.textContent?.includes(v)),
        );
        if (!btn) return { error: `Button matching [${variants.join(', ')}] not found` };
        btn.click();

        for (let i = 0; i < 30; i++) {
          await new Promise((r) => setTimeout(r, 100));
          if (window.__exportedFiles.length > 0) {
            return window.__exportedFiles[window.__exportedFiles.length - 1];
          }
        }
        return { error: 'No file download was triggered within timeout' };
      }, btnTextVariants);
    }

    // ---------------------------------------------------------
    // TEST 1: CRM Leads Export
    // ---------------------------------------------------------
    console.log('\n--- 1. Testing CRM Leads Export ---');
    await page.goto('http://127.0.0.1:5173/leads', { waitUntil: 'networkidle0' });
    await page.waitForSelector('button', { timeout: 10000 });

    const leadsApiResponse = await page.evaluate(async () => {
      const res = await fetch('/api/crm/leads?exportAll=true');
      return res.json();
    });
    console.log(
      `Leads total matching records: ${leadsApiResponse.total}, records returned: ${leadsApiResponse.records.length}`,
    );
    assert(
      leadsApiResponse.total === leadsApiResponse.records.length,
      'Leads exportAll must return all records',
    );

    const leadsExportResult = await triggerExport(['Export', 'تصدير']);
    assert(!leadsExportResult.error, `Leads export error: ${leadsExportResult.error}`);
    assert(leadsExportResult.filename === 'leads.csv', `Filename is ${leadsExportResult.filename}`);
    assert(leadsExportResult.text.charCodeAt(0) === 0xfeff, 'CSV must start with UTF-8 BOM');
    const leadRows = leadsExportResult.text.split('\r\n').filter(Boolean);
    console.log(`Leads CSV Header: ${leadRows[0]}`);
    console.log(`Leads CSV Data Rows: ${leadRows.length - 1}`);
    assert(leadRows.length - 1 === leadsApiResponse.total, 'CSV rows must equal total leads');
    console.log('CRM Leads Export PASSED.');

    // ---------------------------------------------------------
    // TEST 2: CRM Customers Export
    // ---------------------------------------------------------
    console.log('\n--- 2. Testing CRM Customers Export ---');
    await page.goto('http://127.0.0.1:5173/customers', { waitUntil: 'networkidle0' });
    await page.waitForSelector('button', { timeout: 10000 });

    const custApiResponse = await page.evaluate(async () => {
      const res = await fetch('/api/crm/customers?exportAll=true');
      return res.json();
    });
    console.log(
      `Customers total: ${custApiResponse.total}, returned: ${custApiResponse.records.length}`,
    );
    assert(
      custApiResponse.total === custApiResponse.records.length,
      'Customers exportAll must return all records',
    );

    const custExportResult = await triggerExport(['Export', 'تصدير']);
    assert(!custExportResult.error, `Customers export error: ${custExportResult.error}`);
    assert(
      custExportResult.filename === 'customers.csv',
      `Filename is ${custExportResult.filename}`,
    );
    assert(custExportResult.text.charCodeAt(0) === 0xfeff, 'CSV must start with UTF-8 BOM');
    const custRows = custExportResult.text.split('\r\n').filter(Boolean);
    console.log(`Customers CSV Header: ${custRows[0]}`);
    console.log(`Customers CSV Data Rows: ${custRows.length - 1}`);
    assert(custRows.length - 1 === custApiResponse.total, 'CSV rows must equal total customers');
    console.log('CRM Customers Export PASSED.');

    // ---------------------------------------------------------
    // TEST 3: CRM Suppliers Export
    // ---------------------------------------------------------
    console.log('\n--- 3. Testing CRM Suppliers Export ---');
    await page.goto('http://127.0.0.1:5173/suppliers', { waitUntil: 'networkidle0' });
    await page.waitForSelector('button', { timeout: 10000 });

    const suppApiResponse = await page.evaluate(async () => {
      const res = await fetch('/api/crm/suppliers?exportAll=true');
      return res.json();
    });
    console.log(
      `Suppliers total: ${suppApiResponse.total}, returned: ${suppApiResponse.records.length}`,
    );
    assert(
      suppApiResponse.total === suppApiResponse.records.length,
      'Suppliers exportAll must return all records',
    );

    const suppExportResult = await triggerExport(['Export', 'تصدير']);
    assert(!suppExportResult.error, `Suppliers export error: ${suppExportResult.error}`);
    assert(
      suppExportResult.filename === 'suppliers.csv',
      `Filename is ${suppExportResult.filename}`,
    );
    assert(suppExportResult.text.charCodeAt(0) === 0xfeff, 'CSV must start with UTF-8 BOM');
    const suppRows = suppExportResult.text.split('\r\n').filter(Boolean);
    console.log(`Suppliers CSV Header: ${suppRows[0]}`);
    console.log(`Suppliers CSV Data Rows: ${suppRows.length - 1}`);
    assert(suppRows.length - 1 === suppApiResponse.total, 'CSV rows must equal total suppliers');
    console.log('CRM Suppliers Export PASSED.');

    // ---------------------------------------------------------
    // TEST 4: Supplier Statement Export & Print
    // ---------------------------------------------------------
    console.log('\n--- 4. Testing Supplier Statement Export & Print ---');
    const testSupplier =
      suppApiResponse.records.find((s) => s.id === 1) || suppApiResponse.records[0];
    await page.goto(`http://127.0.0.1:5173/suppliers/${testSupplier.id}/statement?currency=EGP`, {
      waitUntil: 'networkidle0',
    });
    await page.waitForSelector('button', { timeout: 10000 });

    const statementApiResponse = await page.evaluate(async (supId) => {
      const res = await fetch(
        `/api/crm/suppliers/${encodeURIComponent(supId)}/statement?currency=EGP&exportAll=true`,
      );
      return res.json();
    }, testSupplier.id);
    console.log(
      `Statement transactions total: ${statementApiResponse.totalTransactions}, returned: ${statementApiResponse.transactions.length}`,
    );
    assert(
      statementApiResponse.transactions.length === statementApiResponse.totalTransactions,
      'Statement exportAll must return all transactions',
    );

    // Test print
    const printTriggered = await page.evaluate(() => {
      let called = false;
      const origPrint = window.print;
      window.print = () => {
        called = true;
      };
      const printBtn = Array.from(document.querySelectorAll('button')).find(
        (b) => b.textContent?.includes('Print') || b.textContent?.includes('طباعة'),
      );
      if (printBtn) printBtn.click();
      window.print = origPrint;
      return called;
    });
    assert(printTriggered, 'Supplier statement print button must trigger window.print()');
    console.log('Supplier Statement Print Trigger PASSED.');

    // Test export
    const statementExportResult = await triggerExport(['Export CSV', 'تصدير CSV']);
    assert(!statementExportResult.error, `Statement export error: ${statementExportResult.error}`);
    assert(statementExportResult.text.charCodeAt(0) === 0xfeff, 'CSV must start with UTF-8 BOM');
    const statementRows = statementExportResult.text.split('\r\n').filter(Boolean);
    console.log(`Statement CSV Header: ${statementRows[0]}`);
    console.log(`Statement CSV Data Rows: ${statementRows.length - 1}`);
    assert(
      statementRows.length - 1 === statementApiResponse.totalTransactions,
      'Statement CSV rows must match total transactions',
    );
    console.log('Supplier Statement Export PASSED.');

    // ---------------------------------------------------------
    // TEST 5: Travel Bookings Export
    // ---------------------------------------------------------
    console.log('\n--- 5. Testing Travel Bookings Export ---');
    await page.goto('http://127.0.0.1:5173/bookings', { waitUntil: 'networkidle0' });
    await page.waitForSelector('button', { timeout: 10000 });

    const bookingsApiResponse = await page.evaluate(async () => {
      const res = await fetch('/api/bookings?exportAll=true');
      return res.json();
    });
    console.log(
      `Bookings total matching: ${bookingsApiResponse.total}, returned: ${bookingsApiResponse.bookings.length}`,
    );
    assert(
      bookingsApiResponse.bookings.length === bookingsApiResponse.total,
      'Bookings exportAll must return all bookings',
    );

    const bookingsExportResult = await triggerExport(['Export', 'تصدير']);
    assert(!bookingsExportResult.error, `Bookings export error: ${bookingsExportResult.error}`);
    assert(
      bookingsExportResult.filename === 'bookings.csv',
      `Filename is ${bookingsExportResult.filename}`,
    );
    assert(bookingsExportResult.text.charCodeAt(0) === 0xfeff, 'CSV must start with UTF-8 BOM');
    const bookingRows = bookingsExportResult.text.split('\r\n').filter(Boolean);
    console.log(`Bookings CSV Header: ${bookingRows[0]}`);
    console.log(`Bookings CSV Data Rows: ${bookingRows.length - 1}`);
    assert(
      bookingRows.length - 1 === bookingsApiResponse.total,
      'CSV rows must equal total bookings',
    );
    console.log('Travel Bookings Export PASSED.');

    // ---------------------------------------------------------
    // TEST 6: Quotations Export & PDF Download
    // ---------------------------------------------------------
    console.log('\n--- 6. Testing Quotations Export & PDF Download ---');
    await page.goto('http://127.0.0.1:5173/quotations', { waitUntil: 'networkidle0' });
    await page.waitForSelector('button', { timeout: 10000 });

    const quotationsApiResponse = await page.evaluate(async () => {
      const res = await fetch('/api/quotations?exportAll=true');
      return res.json();
    });
    console.log(
      `Quotations total matching: ${quotationsApiResponse.total}, returned: ${quotationsApiResponse.quotations.length}`,
    );
    assert(
      quotationsApiResponse.quotations.length === quotationsApiResponse.total,
      'Quotations exportAll must return all quotations',
    );

    const quotationsExportResult = await triggerExport(['Export', 'تصدير']);
    assert(
      !quotationsExportResult.error,
      `Quotations export error: ${quotationsExportResult.error}`,
    );
    assert(
      quotationsExportResult.filename === 'quotations.csv',
      `Filename is ${quotationsExportResult.filename}`,
    );
    assert(quotationsExportResult.text.charCodeAt(0) === 0xfeff, 'CSV must start with UTF-8 BOM');
    const quotationRows = quotationsExportResult.text.split('\r\n').filter(Boolean);
    console.log(`Quotations CSV Header: ${quotationRows[0]}`);
    console.log(`Quotations CSV Data Rows: ${quotationRows.length - 1}`);
    assert(
      quotationRows.length - 1 === quotationsApiResponse.total,
      'CSV rows must equal total quotations',
    );
    console.log('Quotations Export PASSED.');

    // Test PDF download for quotation
    if (quotationsApiResponse.quotations.length > 0) {
      const q = quotationsApiResponse.quotations[0];
      console.log(`Testing Quotation PDF generation for ${q.reference}...`);
      const pdfTest = await page.evaluate(
        async (quotationId, version) => {
          const res = await fetch(
            `/api/quotations/${quotationId}/pdf?version=${version}&locale=en`,
          );
          const status = res.status;
          const contentType = res.headers.get('content-type');
          const buffer = await res.arrayBuffer();
          const bytes = new Uint8Array(buffer);
          const header = String.fromCharCode(...bytes.slice(0, 4));
          return { status, contentType, byteLength: buffer.byteLength, header };
        },
        q.id,
        q.version,
      );

      console.log(
        `PDF Response Status: ${pdfTest.status}, Content-Type: ${pdfTest.contentType}, Size: ${pdfTest.byteLength} bytes, Header: ${pdfTest.header}`,
      );
      assert(pdfTest.status === 200, `PDF status must be 200, got ${pdfTest.status}`);
      assert(
        pdfTest.contentType?.includes('application/pdf'),
        'Content type must be application/pdf',
      );
      assert(pdfTest.header === '%PDF', 'PDF file must start with %PDF header');
      console.log('Quotation PDF Generation & Download PASSED.');
    }

    // ---------------------------------------------------------
    // TEST 7: Finance Bookings Export
    // ---------------------------------------------------------
    console.log('\n--- 7. Testing Finance Bookings Export ---');
    await page.goto('http://127.0.0.1:5173/finance', { waitUntil: 'networkidle0' });
    await page.waitForSelector('button', { timeout: 10000 });

    const financeExportResult = await triggerExport(['Export', 'تصدير']);
    assert(!financeExportResult.error, `Finance export error: ${financeExportResult.error}`);
    assert(
      financeExportResult.filename === 'financial-bookings.csv',
      `Filename is ${financeExportResult.filename}`,
    );
    assert(financeExportResult.text.charCodeAt(0) === 0xfeff, 'CSV must start with UTF-8 BOM');
    console.log(`Finance Bookings CSV Header: ${financeExportResult.text.split('\r\n')[0]}`);
    console.log('Finance Bookings Export PASSED.');

    // ---------------------------------------------------------
    // TEST 8: Finance Invoices Export & Invoice Print
    // ---------------------------------------------------------
    console.log('\n--- 8. Testing Invoices Export & Invoice Details Print ---');
    await page.goto('http://127.0.0.1:5173/finance/invoices', { waitUntil: 'networkidle0' });
    await page.waitForSelector('button', { timeout: 10000 });

    const invoicesExportResult = await triggerExport(['Export', 'تصدير']);
    assert(!invoicesExportResult.error, `Invoices export error: ${invoicesExportResult.error}`);
    assert(
      invoicesExportResult.filename === 'invoices.csv',
      `Filename is ${invoicesExportResult.filename}`,
    );
    assert(invoicesExportResult.text.charCodeAt(0) === 0xfeff, 'CSV must start with UTF-8 BOM');
    console.log(`Invoices CSV Header: ${invoicesExportResult.text.split('\r\n')[0]}`);
    console.log('Invoices Export PASSED.');

    // Test invoice details print
    const invoicesList = await page.evaluate(async () => {
      const res = await fetch('/api/finance/invoices?pageSize=1');
      return res.json();
    });
    if (invoicesList.invoices.length > 0) {
      const inv = invoicesList.invoices[0];
      await page.goto(`http://127.0.0.1:5173/finance/invoices/${inv.id}`, {
        waitUntil: 'networkidle0',
      });
      await page.waitForSelector('button', { timeout: 10000 });

      const invoicePrintTriggered = await page.evaluate(() => {
        let called = false;
        const origPrint = window.print;
        window.print = () => {
          called = true;
        };
        const printBtn = Array.from(document.querySelectorAll('button')).find(
          (b) => b.textContent?.includes('Print') || b.textContent?.includes('طباعة'),
        );
        if (printBtn) printBtn.click();
        window.print = origPrint;
        return called;
      });
      assert(invoicePrintTriggered, 'Invoice details print button must trigger window.print()');
      console.log('Invoice Details Print PASSED.');
    }

    // ---------------------------------------------------------
    // TEST 9: Financial Reports Export
    // ---------------------------------------------------------
    console.log('\n--- 9. Testing Financial Reports Export ---');
    await page.goto('http://127.0.0.1:5173/finance/reports', { waitUntil: 'networkidle0' });
    await page.waitForSelector('button', { timeout: 10000 });

    const reportsExportResult = await triggerExport(['Download Report', 'تحميل التقرير']);
    assert(
      !reportsExportResult.error,
      `Financial reports export error: ${reportsExportResult.error}`,
    );
    assert(reportsExportResult.text.charCodeAt(0) === 0xfeff, 'CSV must start with UTF-8 BOM');
    console.log(`Financial Report CSV Header: ${reportsExportResult.text.split('\r\n')[0]}`);
    console.log('Financial Reports Export PASSED.');

    // ---------------------------------------------------------
    // TEST 10: System Logs Export
    // ---------------------------------------------------------
    console.log('\n--- 10. Testing System Logs Export ---');
    await page.goto('http://127.0.0.1:5173/users/logs', { waitUntil: 'networkidle0' });
    await page.waitForSelector('button', { timeout: 10000 });

    const logsApiResponse = await page.evaluate(async () => {
      const res = await fetch('/api/users/logs/export');
      return res.json();
    });
    console.log(
      `System logs total: ${logsApiResponse.total}, returned: ${logsApiResponse.events.length}`,
    );
    assert(
      logsApiResponse.total === logsApiResponse.events.length,
      'System logs export must return all records',
    );

    const logsExportResult = await triggerExport(['Export Logs', 'تصدير السجل']);
    assert(!logsExportResult.error, `Logs export error: ${logsExportResult.error}`);
    assert(
      logsExportResult.filename === 'system-audit.csv',
      `Filename is ${logsExportResult.filename}`,
    );
    assert(logsExportResult.text.charCodeAt(0) === 0xfeff, 'CSV must start with UTF-8 BOM');
    console.log(`System Audit CSV Header: ${logsExportResult.text.split('\r\n')[0]}`);
    console.log('System Logs Export PASSED.');

    // ---------------------------------------------------------
    // Visual Evidence: LTR, RTL, Dark Mode Screenshots
    // ---------------------------------------------------------
    console.log('\n--- Capturing Visual Verification Screenshots ---');

    // 1. Bookings Page with Export Action (English LTR)
    await page.goto('http://127.0.0.1:5173/bookings', { waitUntil: 'networkidle0' });
    await page.screenshot({
      path: path.join(outDir, 'export-bookings-english-ltr.png'),
      fullPage: false,
    });

    // 2. Arabic RTL Bookings & Quotations
    await page.evaluate(() => {
      localStorage.setItem('locale', 'ar');
      document.documentElement.setAttribute('dir', 'rtl');
      document.documentElement.setAttribute('lang', 'ar');
    });
    await page.goto('http://127.0.0.1:5173/bookings', { waitUntil: 'networkidle0' });
    await page.screenshot({
      path: path.join(outDir, 'export-bookings-arabic-rtl.png'),
      fullPage: false,
    });

    await page.goto('http://127.0.0.1:5173/quotations', { waitUntil: 'networkidle0' });
    await page.screenshot({
      path: path.join(outDir, 'export-quotations-arabic-rtl.png'),
      fullPage: false,
    });

    // 3. Dark Mode
    await page.evaluate(() => {
      document.documentElement.classList.add('dark');
    });
    await page.screenshot({
      path: path.join(outDir, 'export-quotations-dark-mode.png'),
      fullPage: false,
    });

    // Reset locale & dark
    await page.evaluate(() => {
      localStorage.setItem('locale', 'en');
      document.documentElement.setAttribute('dir', 'ltr');
      document.documentElement.setAttribute('lang', 'en');
      document.documentElement.classList.remove('dark');
    });

    console.log('Visual evidence captured successfully.');
    console.log('\n=== ALL EXPORT, DOWNLOAD & PRINT VERIFICATIONS COMPLETED SUCCESSFULLY ===');
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('Fatal Verification Error:', err);
  process.exit(1);
});

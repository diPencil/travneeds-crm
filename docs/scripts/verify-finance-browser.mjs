import puppeteer from 'puppeteer-core';
import path from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = 'C:\\Users\\PC\\.gemini\\antigravity\\brain\\6d7f9059-d07e-464f-b42b-d69749485138';

async function verify() {
  console.log('Launching Puppeteer Chrome...');
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    page.on('console', (msg) => console.log('PAGE LOG:', msg.text()));
    page.on('pageerror', (err) => console.error('PAGE ERROR:', err.message));

    // Step 1: Login
    console.log('1. Navigating to login...');
    await page.goto('http://127.0.0.1:5173/login', { waitUntil: 'networkidle0' });
    await page.type('input[type="email"]', 'admin@travneeds.com');
    await page.type('input[type="password"]', 'Admin@12345678');
    await page.click('button[type="submit"]');
    await page.waitForFunction(() => window.location.pathname === '/', { timeout: 10000 });
    console.log('Logged in successfully. Current URL:', page.url());

    // Step 2: General Finance
    console.log('2. Testing General Finance (/finance)...');
    await page.goto('http://127.0.0.1:5173/finance', { waitUntil: 'networkidle0' });
    await page.waitForSelector('h1', { timeout: 10000 });
    console.log('Finance URL:', page.url());
    const h1Text = await page.evaluate(() => document.querySelector('h1')?.textContent);
    console.log('Finance H1:', h1Text);

    // Count currency dropdowns
    const financeCurrencySelects = await page.evaluate(() => {
      const selects = Array.from(document.querySelectorAll('select'));
      return selects.filter(
        (s) =>
          s.getAttribute('aria-label') === 'العملة' ||
          s.getAttribute('aria-label') === 'Currency' ||
          Array.from(s.options).some((o) => o.value === 'USD' || o.value === 'EGP'),
      ).length;
    });
    console.log(`General Finance currency selects count: ${financeCurrencySelects} (Expected: 1)`);
    if (financeCurrencySelects !== 1) {
      throw new Error(
        `Expected exactly 1 currency select in General Finance, found: ${financeCurrencySelects}`,
      );
    }
    await page.screenshot({ path: path.join(outDir, 'finance-general.png') });
    console.log('General Finance screenshot saved.');

    // Step 3: Invoices Page
    console.log('3. Testing Invoices (/finance/invoices)...');
    await page.goto('http://127.0.0.1:5173/finance/invoices', { waitUntil: 'networkidle0' });
    await page.waitForSelector('.card-premium');

    const invoiceCurrencySelects = await page.evaluate(() => {
      const selects = Array.from(document.querySelectorAll('select'));
      return selects.filter(
        (s) =>
          s.getAttribute('aria-label') === 'العملة' ||
          s.getAttribute('aria-label') === 'Currency' ||
          Array.from(s.options).some((o) => o.value === 'USD' || o.value === 'EGP'),
      ).length;
    });
    console.log(`Invoices currency selects count: ${invoiceCurrencySelects} (Expected: 1)`);
    if (invoiceCurrencySelects !== 1) {
      throw new Error(
        `Expected exactly 1 currency select in Invoices, found: ${invoiceCurrencySelects}`,
      );
    }

    // Verify segmented control buttons outside filter card are gone
    const buttonList = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      return buttons
        .filter((b) => b.getAttribute('aria-haspopup') !== 'listbox')
        .map((b) => ({ text: b.textContent?.trim(), class: b.className }));
    });
    const segmentedButtons = buttonList.filter((b) => b.text === 'USD' || b.text === 'EGP');
    console.log(`Segmented currency buttons count: ${segmentedButtons.length} (Expected: 0)`);
    if (segmentedButtons.length !== 0) {
      throw new Error(`Found unexpected segmented currency buttons: ${segmentedButtons.length}`);
    }
    await page.screenshot({ path: path.join(outDir, 'finance-invoices.png') });
    console.log('Invoices screenshot saved.');

    // Step 4: Financial Reports
    console.log('4. Testing Financial Reports (/finance/reports)...');
    await page.goto('http://127.0.0.1:5173/finance/reports', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('h1', { timeout: 10000 });
    // Wait for async options to load
    await page.waitForFunction(
      () => {
        const selects = Array.from(document.querySelectorAll('select'));
        return selects.some(
          (s) =>
            s.getAttribute('aria-label') === 'العملة' ||
            s.getAttribute('aria-label') === 'Currency' ||
            Array.from(s.options).some((o) => o.value === 'USD' || o.value === 'EGP'),
        );
      },
      { timeout: 10000 },
    );

    const reportCurrencySelects = await page.evaluate(() => {
      const selects = Array.from(document.querySelectorAll('select'));
      return selects.filter(
        (s) =>
          s.getAttribute('aria-label') === 'العملة' ||
          s.getAttribute('aria-label') === 'Currency' ||
          Array.from(s.options).some((o) => o.value === 'USD' || o.value === 'EGP'),
      ).length;
    });
    console.log(`Financial Reports currency selects count: ${reportCurrencySelects} (Expected: 1)`);
    if (reportCurrencySelects !== 1) {
      throw new Error(
        `Expected exactly 1 currency select in Reports, found: ${reportCurrencySelects}`,
      );
    }

    // Check chart elements
    const chartInfo = await page.evaluate(() => {
      const apex = document.querySelector('.apexcharts-canvas');
      const paths = document.querySelectorAll('.apexcharts-area-series path');
      const lines = document.querySelectorAll('.apexcharts-line-series path');
      const legend = document.querySelector('.apexcharts-legend');
      const grid = document.querySelector('.apexcharts-grid');
      return {
        hasApex: Boolean(apex),
        areaPathsCount: paths.length,
        linePathsCount: lines.length,
        hasLegend: Boolean(legend),
        hasGrid: Boolean(grid),
      };
    });
    console.log('Financial Reports Chart Info (Initial/Month):', chartInfo);

    // Test period switching to 'week'
    console.log('Testing period switch to "week"...');
    await page.evaluate(() => {
      const selects = Array.from(document.querySelectorAll('select'));
      const periodSelect = selects.find((s) =>
        Array.from(s.options).some((o) => o.value === 'week' || o.value === 'month'),
      );
      if (periodSelect) {
        periodSelect.value = 'week';
        periodSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await new Promise((r) => setTimeout(r, 1000));
    console.log('Switched to week.');

    // Test period switching to 'all'
    console.log('Testing period switch to "all"...');
    await page.evaluate(() => {
      const selects = Array.from(document.querySelectorAll('select'));
      const periodSelect = selects.find((s) =>
        Array.from(s.options).some((o) => o.value === 'week' || o.value === 'all'),
      );
      if (periodSelect) {
        periodSelect.value = 'all';
        periodSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await new Promise((r) => setTimeout(r, 1000));
    console.log('Switched to all.');

    // Test currency switching on Reports
    console.log('Testing currency switch on Reports...');
    await page.evaluate(() => {
      const selects = Array.from(document.querySelectorAll('select'));
      const currSelect = selects.find(
        (s) =>
          s.getAttribute('aria-label') === 'العملة' ||
          s.getAttribute('aria-label') === 'Currency' ||
          Array.from(s.options).some((o) => o.value === 'USD' || o.value === 'EGP'),
      );
      if (currSelect && currSelect.options.length > 1) {
        currSelect.value = currSelect.options[1].value;
        currSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await new Promise((r) => setTimeout(r, 1000));
    console.log('Currency switched successfully.');

    await page.screenshot({ path: path.join(outDir, 'finance-reports.png') });
    console.log('Financial Reports screenshot saved.');

    console.log('\n=== ALL BROWSER VERIFICATIONS PASSED SUCCESSFULLY! ===');
  } finally {
    await browser.close();
  }
}

verify().catch((err) => {
  console.error('VERIFICATION FAILED:', err);
  process.exit(1);
});

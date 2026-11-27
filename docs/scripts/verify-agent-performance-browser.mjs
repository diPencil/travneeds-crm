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
    await page.setViewport({ width: 1400, height: 900 });

    // Step 1: Login and ensure Arabic RTL locale
    console.log('1. Logging in as Admin...');
    await page.goto('http://127.0.0.1:5173/login', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('input[type="email"]', { timeout: 10000 });
    await page.evaluate(() => {
      localStorage.setItem('travneeds-locale', 'ar');
      document.documentElement.lang = 'ar';
      document.documentElement.dir = 'rtl';
    });
    await page.type('input[type="email"]', 'admin@travneeds.com');
    await page.type('input[type="password"]', 'Admin@12345678');
    await page.click('button[type="submit"]');
    await page.waitForFunction(() => window.location.pathname === '/', { timeout: 10000 });
    console.log('Logged in successfully.');

    // Step 2: Navigate to Financial Reports and switch to Arabic
    console.log('2. Navigating to Financial Reports (/finance/reports)...');
    await page.goto('http://127.0.0.1:5173/finance/reports', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('h1', { timeout: 10000 });
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const btn = btns.find((b) => b.textContent?.includes('العربية'));
      if (btn) btn.click();
    });
    await new Promise((r) => setTimeout(r, 600));

    // Step 3: Switch Report Dropdown to Agent Performance ('agent')
    console.log('3. Selecting Agent Performance report...');
    await page.waitForSelector('select', { timeout: 10000 });
    const selects = await page.$$('select');
    await selects[0].select('agent');
    await new Promise((r) => setTimeout(r, 800));

    // Step 4: Verify in EGP
    console.log('4. Selecting Currency: EGP...');
    const currencySelects = await page.$$('select');
    if (currencySelects[2]) {
      await currencySelects[2].select('EGP');
      await new Promise((r) => setTimeout(r, 1200));
    }

    // Inspect Table Headers
    const headers = await page.evaluate(() => {
      const ths = Array.from(document.querySelectorAll('table thead th')).map((el) =>
        el.textContent?.trim(),
      );
      return ths;
    });
    console.log('Table Headers in EGP:', headers);

    // Inspect Row Data
    const rowDataEgp = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('table tbody tr'));
      return rows.map((tr) => {
        const cells = Array.from(tr.querySelectorAll('td')).map((td) => td.textContent?.trim());
        return cells;
      });
    });
    console.log('Agent Performance Rows in EGP:', JSON.stringify(rowDataEgp, null, 2));

    await page.screenshot({ path: path.join(outDir, 'agent-performance-egp-rtl.png') });
    console.log('Saved screenshot: agent-performance-egp-rtl.png');

    // Test Sorting
    console.log('Testing column sorting...');
    const agentHeader = await page.$('table thead th:nth-child(2)');
    if (agentHeader) {
      await agentHeader.click();
      await new Promise((r) => setTimeout(r, 300));
    }

    // Step 5: Switch Currency to USD
    console.log('5. Switching Currency to USD...');
    const usdSelects = await page.$$('select');
    if (usdSelects[2]) {
      await usdSelects[2].select('USD');
      await new Promise((r) => setTimeout(r, 1200));
    }

    const rowDataUsd = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('table tbody tr'));
      return rows.map((tr) => {
        const cells = Array.from(tr.querySelectorAll('td')).map((td) => td.textContent?.trim());
        return cells;
      });
    });
    console.log('Agent Performance Rows in USD:', JSON.stringify(rowDataUsd, null, 2));

    await page.screenshot({ path: path.join(outDir, 'agent-performance-usd-rtl.png') });
    console.log('Saved screenshot: agent-performance-usd-rtl.png');

    // Step 6: Test LTR Mode (English)
    console.log('6. Testing English LTR mode...');
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const btn = btns.find((b) => b.textContent?.includes('English'));
      if (btn) btn.click();
    });
    await new Promise((r) => setTimeout(r, 600));

    const enSelects = await page.$$('select');
    if (enSelects[0]) {
      await enSelects[0].select('agent');
      await new Promise((r) => setTimeout(r, 800));
    }
    if (enSelects[2]) {
      await enSelects[2].select('EGP');
      await new Promise((r) => setTimeout(r, 1000));
    }

    const enHeaders = await page.evaluate(() => {
      const ths = Array.from(document.querySelectorAll('table thead th')).map((el) =>
        el.textContent?.trim(),
      );
      return ths;
    });
    console.log('Table Headers in English:', enHeaders);

    const enRowData = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('table tbody tr'));
      return rows.map((tr) =>
        Array.from(tr.querySelectorAll('td')).map((td) => td.textContent?.trim()),
      );
    });
    console.log('English Rows in EGP:', JSON.stringify(enRowData, null, 2));

    await page.screenshot({ path: path.join(outDir, 'agent-performance-egp-ltr.png') });
    console.log('Saved screenshot: agent-performance-egp-ltr.png');

    // Step 7: Test Dark Mode
    console.log('7. Testing Dark Mode...');
    await page.evaluate(() => {
      document.documentElement.classList.add('dark');
      localStorage.setItem('crm_theme', 'dark');
    });
    await new Promise((r) => setTimeout(r, 500));
    await page.screenshot({ path: path.join(outDir, 'agent-performance-egp-dark.png') });
    console.log('Saved screenshot: agent-performance-egp-dark.png');

    // Reset language and theme
    await page.evaluate(() => {
      localStorage.setItem('travneeds-locale', 'ar');
      document.documentElement.lang = 'ar';
      document.documentElement.dir = 'rtl';
      document.documentElement.classList.remove('dark');
      localStorage.setItem('crm_theme', 'light');
    });

    console.log('All verification steps completed successfully!');
  } finally {
    await browser.close();
  }
}

verify().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});

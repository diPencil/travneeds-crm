import puppeteer from 'puppeteer-core';
import path from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = 'C:\\Users\\PC\\.gemini\\antigravity\\brain\\6d7f9059-d07e-464f-b42b-d69749485138';

async function verify() {
  console.log('Launching Chrome via Puppeteer...');
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1366, height: 900 });
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.log('PAGE ERROR LOG:', msg.text());
    });

    // Step 1: Login
    console.log('1. Logging in as Admin...');
    await page.goto('http://127.0.0.1:5173/login', { waitUntil: 'networkidle0' });
    await page.type('input[type="email"]', 'admin@travneeds.com');
    await page.type('input[type="password"]', 'Admin@12345678');
    await page.click('button[type="submit"]');
    await page.waitForFunction(() => window.location.pathname === '/', { timeout: 10000 });
    console.log('Logged in successfully.');

    // Step 2: Navigate to Financial Reports
    console.log('2. Navigating to Financial Reports (/finance/reports)...');
    await page.goto('http://127.0.0.1:5173/finance/reports', { waitUntil: 'networkidle0' });
    await page.waitForSelector('h1', { timeout: 10000 });

    // Step 3: Switch Report Dropdown to Profit Analysis ('profit')
    console.log('3. Selecting Profit Analysis report...');
    await page.waitForSelector(
      'select[aria-label="التقارير"], select[aria-label="Financial Reports"]',
    );
    const reportSelect = await page.$(
      'select[aria-label="التقارير"], select[aria-label="Financial Reports"]',
    );
    await reportSelect.select('profit');
    await new Promise((r) => setTimeout(r, 800));

    // Step 4: Verify in EGP
    console.log('4. Selecting Currency: EGP...');
    const currencySelect = await page.$(
      'select[aria-label="العملة"], select[aria-label="Currency"]',
    );
    if (currencySelect) {
      await currencySelect.select('EGP');
      await new Promise((r) => setTimeout(r, 1200));
    }

    // Check headings - make sure no duplicate headings exist
    const headings = await page.evaluate(() => {
      const h2s = Array.from(document.querySelectorAll('h2, h3')).map((el) =>
        el.textContent?.trim(),
      );
      return h2s;
    });
    console.log('Headings found on page:', headings);

    // Check Service Category items and text
    const categoryDetails = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('.rounded-2xl.border'));
      return cards.map((c) => ({
        text: c.textContent?.replace(/\s+/g, ' ').trim(),
        hasProfitableBadge:
          c.textContent?.includes('مربح') || c.textContent?.includes('Profitable'),
        hasPendingBadge:
          c.textContent?.includes('تكلفة غير مسجلة') || c.textContent?.includes('Cost Pending'),
      }));
    });
    console.log('Category cards in EGP:', JSON.stringify(categoryDetails, null, 2));

    // Verify Donut Chart SVG is present
    const chartExists = await page.evaluate(() => {
      return !!document.querySelector('.apexcharts-canvas') || !!document.querySelector('svg');
    });
    console.log('Chart rendered in EGP:', chartExists);

    await page.screenshot({ path: path.join(outDir, 'profit-analysis-egp-rtl.png') });
    console.log('Saved screenshot: profit-analysis-egp-rtl.png');

    // Step 5: Switch Currency to USD
    console.log('5. Switching Currency to USD...');
    if (currencySelect) {
      await currencySelect.select('USD');
      await new Promise((r) => setTimeout(r, 1200));
    }

    const usdCategoryDetails = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('.rounded-2xl.border'));
      return cards.map((c) => ({
        text: c.textContent?.replace(/\s+/g, ' ').trim(),
        hasProfitableBadge:
          c.textContent?.includes('مربح') || c.textContent?.includes('Profitable'),
        hasPendingBadge:
          c.textContent?.includes('تكلفة غير مسجلة') || c.textContent?.includes('Cost Pending'),
      }));
    });
    console.log('Category cards in USD:', JSON.stringify(usdCategoryDetails, null, 2));

    const usdInfoState = await page.evaluate(() => {
      const alert = document.querySelector('[role="status"], .text-amber-600, .bg-amber-500\\/5');
      return alert ? alert.textContent?.replace(/\s+/g, ' ').trim() : null;
    });
    console.log('USD Info State alert:', usdInfoState);

    await page.screenshot({ path: path.join(outDir, 'profit-analysis-usd-rtl.png') });
    console.log('Saved screenshot: profit-analysis-usd-rtl.png');

    // Step 6: Test LTR Mode (English)
    console.log('6. Testing English LTR mode...');
    await page.evaluate(() => {
      localStorage.setItem('crm_lang', 'en');
      window.location.reload();
    });
    await page.waitForNavigation({ waitUntil: 'networkidle0' });
    await page.waitForSelector('h1', { timeout: 10000 });

    const reportSelectEn = await page.$(
      'select[aria-label="Financial Reports"], select[aria-label="التقارير"]',
    );
    if (reportSelectEn) {
      await reportSelectEn.select('profit');
      await new Promise((r) => setTimeout(r, 800));
    }

    const currencySelectEn = await page.$(
      'select[aria-label="Currency"], select[aria-label="العملة"]',
    );
    if (currencySelectEn) {
      await currencySelectEn.select('EGP');
      await new Promise((r) => setTimeout(r, 1000));
    }

    const enCategoryDetails = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('.rounded-2xl.border'));
      return cards.map((c) => c.textContent?.replace(/\s+/g, ' ').trim());
    });
    console.log('Category cards in English EGP:', enCategoryDetails);

    await page.screenshot({ path: path.join(outDir, 'profit-analysis-egp-ltr.png') });
    console.log('Saved screenshot: profit-analysis-egp-ltr.png');

    // Step 7: Test Dark Mode
    console.log('7. Testing Dark Mode...');
    await page.evaluate(() => {
      document.documentElement.classList.add('dark');
      localStorage.setItem('crm_theme', 'dark');
    });
    await new Promise((r) => setTimeout(r, 500));
    await page.screenshot({ path: path.join(outDir, 'profit-analysis-egp-dark.png') });
    console.log('Saved screenshot: profit-analysis-egp-dark.png');

    // Reset language to Arabic for standard state
    await page.evaluate(() => {
      localStorage.setItem('crm_lang', 'ar');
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

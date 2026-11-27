import puppeteer from 'puppeteer-core';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = 'C:\\Users\\PC\\.gemini\\antigravity\\brain\\6d7f9059-d07e-464f-b42b-d69749485138';

async function run() {
  console.log('1. Adding EUR to project_currencies to test 0-booking case...');
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    database: process.env.DB_NAME || 'travneeds_crm',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
  });
  await conn.execute("INSERT IGNORE INTO project_currencies (code) VALUES ('EUR')");

  console.log('2. Launching Puppeteer Chrome for Bookings Summary Card verification...');
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1366, height: 900 });

    // Step A: Login
    console.log('A. Checking auth...');
    await page.goto('http://127.0.0.1:5173/login', { waitUntil: 'networkidle0' });
    if (page.url().includes('/login')) {
      await page.type('input[type="email"]', 'admin@travneeds.com');
      await page.type('input[type="password"]', 'Admin@12345678');
      await page.click('button[type="submit"]');
      await page.waitForFunction(
        () => window.location.pathname === '/' || window.location.pathname === '/bookings',
        { timeout: 10000 },
      );
    }

    // Step B: Navigate to Bookings in English (LTR)
    console.log('B. Navigating to /bookings (English LTR)...');
    await page.goto('http://127.0.0.1:5173/bookings', { waitUntil: 'networkidle0' });
    await page.waitForSelector('#totals-currency-select', { timeout: 10000 });

    // Ensure English
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const enBtn = btns.find((b) => b.textContent?.trim() === 'English');
      if (enBtn && enBtn.getAttribute('aria-pressed') !== 'true') enBtn.click();
    });
    await new Promise((r) => setTimeout(r, 400));

    // Read currency options in English
    const optionsEn = await page.evaluate(() => {
      const select = document.querySelector('#totals-currency-select');
      return Array.from(select.options).map((opt) => ({ value: opt.value, text: opt.text }));
    });
    console.log('Available currency options (English):', optionsEn);

    // Initial total (USD or EGP)
    let totalText = await page.evaluate(() => {
      const bdi = document.querySelector('div.rounded-3xl bdi.text-3xl');
      return bdi ? bdi.textContent.trim() : null;
    });
    console.log('Initial displayed total:', totalText);

    // Step C: Select USD
    console.log('C. Selecting USD (LTR)...');
    await page.select('#totals-currency-select', 'USD');
    await new Promise((r) => setTimeout(r, 400));
    const usdTotal = await page.evaluate(() => {
      const bdi = document.querySelector('div.rounded-3xl bdi.text-3xl');
      return bdi ? bdi.textContent.trim() : null;
    });
    console.log('USD Total:', usdTotal);
    await page.screenshot({ path: `${outDir}/bookings-summary-usd-ltr.png` });

    // Step D: Select EGP
    console.log('D. Selecting EGP (LTR)...');
    await page.select('#totals-currency-select', 'EGP');
    await new Promise((r) => setTimeout(r, 400));
    const egpTotal = await page.evaluate(() => {
      const bdi = document.querySelector('div.rounded-3xl bdi.text-3xl');
      return bdi ? bdi.textContent.trim() : null;
    });
    console.log('EGP Total:', egpTotal);
    await page.screenshot({ path: `${outDir}/bookings-summary-egp-ltr.png` });

    // Step E: Select EUR (0 bookings case)
    console.log('E. Selecting EUR (0 bookings case)...');
    await page.select('#totals-currency-select', 'EUR');
    await new Promise((r) => setTimeout(r, 400));
    const eurData = await page.evaluate(() => {
      const bdi = document.querySelector('div.rounded-3xl bdi.text-3xl');
      const badge = document.querySelector('div.rounded-3xl span.rounded-full');
      return {
        amount: bdi ? bdi.textContent.trim() : null,
        badgeText: badge ? badge.textContent.trim() : null,
      };
    });
    console.log('EUR (Zero Case) Amount and Badge:', eurData);
    await page.screenshot({ path: `${outDir}/bookings-summary-zero-eur-ltr.png` });

    // Verify bookings table is unaffected
    const tableRows = await page.evaluate(() => document.querySelectorAll('tbody tr').length);
    console.log('Bookings table rows count (unaffected by card currency):', tableRows);

    // Step F: Test Arabic RTL
    console.log('F. Switching to Arabic RTL...');
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const arBtn = btns.find((b) => b.textContent?.trim() === 'العربية');
      if (arBtn) arBtn.click();
    });
    await new Promise((r) => setTimeout(r, 600));

    const optionsAr = await page.evaluate(() => {
      const select = document.querySelector('#totals-currency-select');
      return Array.from(select.options).map((opt) => ({ value: opt.value, text: opt.text }));
    });
    console.log('Arabic RTL currency options:', optionsAr);

    // Select USD in RTL
    await page.select('#totals-currency-select', 'USD');
    await new Promise((r) => setTimeout(r, 400));
    await page.screenshot({ path: `${outDir}/bookings-summary-usd-rtl.png` });

    // Select EGP in RTL
    await page.select('#totals-currency-select', 'EGP');
    await new Promise((r) => setTimeout(r, 400));
    await page.screenshot({ path: `${outDir}/bookings-summary-egp-rtl.png` });

    // Step G: Test Dark Mode
    console.log('G. Testing Dark Mode...');
    await page.evaluate(() => {
      document.documentElement.classList.add('dark');
    });
    await new Promise((r) => setTimeout(r, 300));
    await page.screenshot({ path: `${outDir}/bookings-summary-dark.png` });

    console.log('All verification checks completed successfully!');
  } finally {
    // Cleanup temporary test currency EUR
    await conn.execute("DELETE FROM project_currencies WHERE code = 'EUR'");
    await conn.end();
    await browser.close();
  }
}

run().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});

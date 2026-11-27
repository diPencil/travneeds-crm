import puppeteer from 'puppeteer-core';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();
dotenv.config({ path: '.env.local', override: true });

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = 'C:\\Users\\PC\\.gemini\\antigravity\\brain\\6d7f9059-d07e-464f-b42b-d69749485138';

async function run() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    database: process.env.DB_NAME || 'travneeds_crm',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
  });

  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  let createdBookingId = null;

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1366, height: 950 });

    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('response', async (res) => {
      if (res.status() >= 400 && !res.url().includes('favicon')) {
        const body = await res.text().catch(() => '');
        errors.push(`HTTP ${res.status()} ${res.url()} ${body}`);
      }
    });

    console.log('1. Logging in as admin...');
    await page.goto('http://127.0.0.1:5173/login', { waitUntil: 'networkidle0' });
    if (page.url().includes('/login')) {
      await page.type('input[type="email"]', 'admin@travneeds.com');
      await page.type('input[type="password"]', 'Admin@12345678');
      await page.click('button[type="submit"]');
      await page.waitForFunction(() => !window.location.pathname.includes('/login'), {
        timeout: 15000,
      });
    }

    console.log('2. Navigating to /bookings/new...');
    await page.goto('http://127.0.0.1:5173/bookings/new', { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 600));

    // Ensure English LTR
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const enBtn = btns.find((b) => b.textContent?.trim() === 'English');
      if (enBtn && enBtn.getAttribute('aria-pressed') !== 'true') enBtn.click();
    });
    await new Promise((r) => setTimeout(r, 400));

    await page.screenshot({ path: `${outDir}/new-booking-quotation-tab.png` });

    console.log('3. Switching to From Catalogue tab...');
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const catBtn = btns.find((b) => b.textContent?.includes('From Catalogue'));
      if (catBtn) catBtn.click();
    });
    await new Promise((r) => setTimeout(r, 800));

    // Open customer searchable dropdown & select first customer
    console.log('4. Selecting customer from searchable dropdown...');
    await page.evaluate(() => {
      const selects = Array.from(document.querySelectorAll('button[aria-haspopup="listbox"]'));
      if (selects[0]) selects[0].click();
    });
    await new Promise((r) => setTimeout(r, 400));
    await page.screenshot({ path: `${outDir}/new-booking-customer-dropdown.png` });

    await page.evaluate(() => {
      const opts = Array.from(document.querySelectorAll('[role="option"]'));
      const firstReal = opts.find((o) => !o.textContent?.includes('— Select customer —'));
      if (firstReal) firstReal.click();
    });
    await new Promise((r) => setTimeout(r, 300));

    // Open service searchable dropdown & select Deluxe Sea View Room (or first priced service)
    console.log('5. Selecting catalogue service from searchable dropdown...');
    await page.evaluate(() => {
      const selects = Array.from(document.querySelectorAll('button[aria-haspopup="listbox"]'));
      if (selects[1]) selects[1].click();
    });
    await new Promise((r) => setTimeout(r, 400));
    await page.screenshot({ path: `${outDir}/new-booking-service-dropdown.png` });

    const selectedServiceLabel = await page.evaluate(() => {
      const opts = Array.from(document.querySelectorAll('[role="option"]'));
      const priced =
        opts.find((o) => o.textContent?.includes('Deluxe Sea View Room')) ||
        opts.find(
          (o) =>
            !o.textContent?.includes('— Select service —') && !o.textContent?.includes('No price'),
        ) ||
        opts[1];
      if (priced) {
        const txt = priced.textContent?.trim();
        priced.click();
        return txt;
      }
      return null;
    });
    console.log('Selected service:', selectedServiceLabel);
    await new Promise((r) => setTimeout(r, 400));

    // Fill dates using React native value setter so locale doesn't mangle YYYY-MM-DD
    console.log('6. Filling travel dates and selecting agent...');
    await page.evaluate(() => {
      const inputs = Array.from(document.querySelectorAll('input[type="date"]'));
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      if (inputs[0]) {
        setter.call(inputs[0], '2026-12-10');
        inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
        inputs[0].dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (inputs[1]) {
        setter.call(inputs[1], '2026-12-15');
        inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
        inputs[1].dispatchEvent(new Event('change', { bubbles: true }));
      }
    });

    // Select agent (3rd listbox)
    await page.evaluate(() => {
      const selects = Array.from(document.querySelectorAll('button[aria-haspopup="listbox"]'));
      if (selects[2]) selects[2].click();
    });
    await new Promise((r) => setTimeout(r, 300));
    await page.evaluate(() => {
      const opts = Array.from(document.querySelectorAll('[role="option"]'));
      const firstAgent = opts.find((o) => !o.textContent?.includes('— Select agent —'));
      if (firstAgent) firstAgent.click();
    });
    await new Promise((r) => setTimeout(r, 400));

    await page.screenshot({ path: `${outDir}/new-booking-catalogue-filled.png`, fullPage: true });

    // Submit Create as Pending
    console.log('7. Submitting catalogue booking...');
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const submitBtn = btns.find((b) => b.textContent?.includes('Create as Pending'));
      if (submitBtn) submitBtn.click();
    });

    await page.waitForFunction(() => /\/bookings\/\d+$/.test(window.location.pathname), {
      timeout: 15000,
    });
    createdBookingId = page.url().split('/').pop();
    console.log('Created booking ID:', createdBookingId);

    await new Promise((r) => setTimeout(r, 600));
    await page.screenshot({ path: `${outDir}/new-booking-details.png` });

    // Refresh persistence check
    console.log('8. Verifying refresh persistence...');
    await page.reload({ waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 500));
    const detailsText = await page.evaluate(() => document.body.innerText);
    if (!detailsText.includes('Direct booking (Catalogue)')) {
      throw new Error('Expected "Direct booking (Catalogue)" on BookingDetailsPage after reload');
    }

    // Check RTL & Dark Mode on /bookings/new
    console.log('9. Verifying Arabic RTL and Dark Mode on /bookings/new...');
    await page.goto('http://127.0.0.1:5173/bookings/new', { waitUntil: 'networkidle0' });
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const arBtn = btns.find((b) => b.textContent?.trim() === 'العربية');
      if (arBtn) arBtn.click();
    });
    await new Promise((r) => setTimeout(r, 400));
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const catBtn = btns.find((b) => b.textContent?.includes('من الكتالوج'));
      if (catBtn) catBtn.click();
    });
    await new Promise((r) => setTimeout(r, 400));
    await page.screenshot({ path: `${outDir}/new-booking-catalogue-rtl.png`, fullPage: true });

    // Toggle dark mode
    await page.evaluate(() => {
      document.documentElement.classList.add('dark');
    });
    await new Promise((r) => setTimeout(r, 300));
    await page.screenshot({ path: `${outDir}/new-booking-catalogue-dark.png`, fullPage: true });

    // Switch back to English LTR cleanly
    await page.evaluate(() => {
      document.documentElement.classList.remove('dark');
      const btns = Array.from(document.querySelectorAll('button'));
      const enBtn = btns.find((b) => b.textContent?.trim() === 'English');
      if (enBtn) enBtn.click();
    });

    if (errors.length) {
      throw new Error(`Browser errors detected:\n${errors.join('\n')}`);
    }
    console.log('Browser E2E verification PASSED with 0 errors!');
  } finally {
    if (createdBookingId) {
      console.log(`Cleaning up test booking ${createdBookingId} from DB...`);
      const [rows] = await conn.execute('SELECT finance_id FROM travel_bookings WHERE id = ?', [
        createdBookingId,
      ]);
      const financeId = rows[0]?.finance_id;
      await conn.execute('DELETE FROM travel_bookings WHERE id = ?', [createdBookingId]);
      if (financeId) {
        await conn.execute('DELETE FROM finance_booking_suppliers WHERE booking_id = ?', [
          financeId,
        ]);
        await conn.execute('DELETE FROM finance_booking_accounts WHERE id = ?', [financeId]);
      }
      console.log('Test booking cleaned up.');
    }
    await conn.end();
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

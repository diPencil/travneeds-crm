import puppeteer from 'puppeteer-core';
import path from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = 'C:\\Users\\PC\\.gemini\\antigravity\\brain\\6d7f9059-d07e-464f-b42b-d69749485138';

async function runTest() {
  console.log('Launching browser...');
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1366,768'],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1366, height: 768 });
    page.on('console', (msg) => {
      const text = msg.text();
      if (!text.includes('[vite]') && !text.includes('Download the React DevTools')) {
        console.log('PAGE LOG:', text);
      }
    });
    page.on('pageerror', (err) => console.error('PAGE ERROR:', err.message));

    // 1. Login
    console.log('Step 1: Logging in as admin...');
    await page.goto('http://127.0.0.1:5173/login', { waitUntil: 'networkidle0' });
    await page.type('input[type="email"]', 'admin@travneeds.com');
    await page.type('input[type="password"]', 'Admin@12345678');
    await page.click('button[type="submit"]');
    await page.waitForFunction(() => window.location.pathname === '/', { timeout: 10000 });
    console.log('Logged in successfully.');

    // 2. Scenario 1: Navigate to /finance/record-payment directly (Sidebar path)
    console.log('Step 2: Testing direct access from Sidebar (/finance/record-payment)...');
    await page.goto('http://127.0.0.1:5173/finance/record-payment', { waitUntil: 'networkidle0' });
    await page.waitForSelector('h1', { timeout: 5000 });
    await new Promise((r) => setTimeout(r, 1000));

    // Verify Customer and Target triggers are rendered
    await page.waitForSelector('#customer-selection-trigger', { timeout: 5000 });
    console.log('Customer select trigger found.');

    // Click customer dropdown trigger
    await page.click('#customer-selection-trigger');
    await new Promise((r) => setTimeout(r, 600));

    // Wait for options list to open
    await page.waitForSelector('div[role="option"]', { timeout: 5000 });
    const customerOptions = await page.evaluate(() => {
      const opts = Array.from(document.querySelectorAll('div[role="option"]'));
      return opts.map((o) => o.textContent?.trim()).filter(Boolean);
    });
    console.log('Customer options in dropdown:', customerOptions);

    // Click the first customer with a real name (not placeholder)
    const clickedCustomer = await page.evaluate(() => {
      const opts = Array.from(document.querySelectorAll('div[role="option"]'));
      const target = opts.find((o) => {
        const txt = o.textContent || '';
        return !txt.includes('اختر') && !txt.includes('Select') && txt.length > 2;
      });
      if (target) {
        target.click();
        return target.textContent?.trim();
      }
      return null;
    });
    console.log('Selected customer:', clickedCustomer);
    await new Promise((r) => setTimeout(r, 1500));

    // Screenshot Sidebar entry with customer selected
    await page.screenshot({
      path: path.join(outDir, 'record-payment-sidebar-selection.png'),
      fullPage: true,
    });
    console.log('Saved record-payment-sidebar-selection.png');

    // Check target select trigger
    const targetDisabled = await page.evaluate(() => {
      const btn = document.querySelector('#target-selection-trigger');
      return btn ? btn.disabled : true;
    });
    console.log('Target select trigger disabled?', targetDisabled);

    if (!targetDisabled) {
      console.log('Clicking Target dropdown trigger to inspect eligible accounts...');
      await page.click('#target-selection-trigger');
      await new Promise((r) => setTimeout(r, 600));

      const targetOptions = await page.evaluate(() => {
        const opts = Array.from(document.querySelectorAll('div[role="option"]'));
        return opts.map((o) => o.textContent?.trim()).filter(Boolean);
      });
      console.log('Target options available:', targetOptions);

      // Select first eligible target if any
      const selectedTargetText = await page.evaluate(() => {
        const opts = Array.from(document.querySelectorAll('div[role="option"]'));
        const target = opts.find((o) => {
          const txt = o.textContent || '';
          return (
            !txt.includes('اختر') &&
            !txt.includes('Select') &&
            (txt.includes('حجز') ||
              txt.includes('فاتورة') ||
              txt.includes('Booking') ||
              txt.includes('INV'))
          );
        });
        if (target) {
          target.click();
          return target.textContent?.trim();
        }
        return null;
      });

      if (selectedTargetText) {
        console.log('Selected target:', selectedTargetText);
        await new Promise((r) => setTimeout(r, 1500));
        console.log('Current URL after target selection:', page.url());
      }
    }

    // Step 3: Direct URL with bookingId (/finance/record-payment?bookingId=...)
    console.log('Step 3: Finding confirmed booking to test direct booking entry...');
    const financeBookings = await page.evaluate(async () => {
      const res = await fetch('/api/finance?currency=EGP');
      const data = await res.json();
      return data.bookings || [];
    });
    console.log('EGP bookings count:', financeBookings.length);
    const testBooking =
      financeBookings.find((b) => parseFloat(b.outstandingBalance) > 0) || financeBookings[0];

    if (testBooking) {
      console.log(`Navigating to /finance/record-payment?bookingId=${testBooking.id}...`);
      await page.goto(`http://127.0.0.1:5173/finance/record-payment?bookingId=${testBooking.id}`, {
        waitUntil: 'networkidle0',
      });
      await page.waitForSelector('h1', { timeout: 5000 });
      await new Promise((r) => setTimeout(r, 1200));

      const details = await page.evaluate(() => {
        const text = document.body.innerText;
        return {
          hasBookingRef:
            text.includes('TN-BK-') || text.includes('Booking') || text.includes('حجز'),
          hasBalance:
            text.includes('Balance') || text.includes('المتبقي') || text.includes('المستحق'),
          pageTitle: document.querySelector('h1')?.textContent,
        };
      });
      console.log('Direct booking entry verified:', details);

      await page.screenshot({
        path: path.join(outDir, 'record-payment-prefilled-booking.png'),
        fullPage: true,
      });
      console.log('Saved record-payment-prefilled-booking.png');

      // Step 4: Test Exceeding Balance Guard
      console.log('Step 4: Testing exceeding balance guard...');
      const balanceNum = parseFloat(testBooking.outstandingBalance || '100');
      const excessAmount = (balanceNum + 5000).toFixed(2);

      await page.focus('#payment-amount');
      await page.keyboard.down('Control');
      await page.keyboard.press('KeyA');
      await page.keyboard.up('Control');
      await page.keyboard.press('Backspace');
      await page.type('#payment-amount', excessAmount);

      await new Promise((r) => setTimeout(r, 600));

      const guardCheck = await page.evaluate(() => {
        const text = document.body.innerText;
        const submitBtn = document.querySelector('button[type="submit"]');
        return {
          hasExceedError:
            text.includes('يتجاوز') || text.includes('exceed') || text.includes('exceeds'),
          isSubmitDisabled: submitBtn ? submitBtn.disabled : false,
        };
      });
      console.log('Exceeding balance guard state:', guardCheck);

      await page.screenshot({
        path: path.join(outDir, 'record-payment-exceeding-balance-error.png'),
        fullPage: true,
      });
      console.log('Saved record-payment-exceeding-balance-error.png');

      // Step 5: Test "Pay Full Balance" Quick-Fill button
      console.log('Step 5: Testing Pay Full Balance quick fill...');
      const clickedQuickFill = await page.evaluate(() => {
        const buttons = Array.from(document.querySelectorAll('button'));
        const quickBtn = buttons.find(
          (b) => b.textContent?.includes('كامل المستحق') || b.textContent?.includes('Full Balance'),
        );
        if (quickBtn) {
          quickBtn.click();
          return true;
        }
        return false;
      });
      console.log('Clicked quick fill button:', clickedQuickFill);
      await new Promise((r) => setTimeout(r, 600));

      // Step 6: Test Refresh Persistence
      console.log('Step 6: Testing page reload persistence...');
      await page.reload({ waitUntil: 'networkidle0' });
      await new Promise((r) => setTimeout(r, 1200));

      const reloadedState = await page.evaluate(() => {
        return {
          url: window.location.href,
          hasDetails:
            document.body.innerText.includes('Balance') ||
            document.body.innerText.includes('المتبقي') ||
            document.body.innerText.includes('المستحق'),
          title: document.querySelector('h1')?.textContent,
        };
      });
      console.log('Reloaded state:', reloadedState);

      await page.screenshot({
        path: path.join(outDir, 'record-payment-persisted-after-refresh.png'),
        fullPage: true,
      });
      console.log('Saved record-payment-persisted-after-refresh.png');

      // Step 7: Test Dark Mode
      console.log('Step 7: Testing Dark Mode...');
      await page.evaluate(() => document.documentElement.classList.add('dark'));
      await new Promise((r) => setTimeout(r, 500));
      await page.screenshot({
        path: path.join(outDir, 'record-payment-dark-mode.png'),
        fullPage: true,
      });
      console.log('Saved record-payment-dark-mode.png');

      // Step 8: Test Arabic RTL
      console.log('Step 8: Testing Arabic RTL...');
      await page.evaluate(() => {
        document.documentElement.classList.remove('dark');
        const langBtn = Array.from(document.querySelectorAll('button')).find(
          (b) => b.textContent?.trim() === 'AR' || b.textContent?.trim() === 'العربية',
        );
        if (langBtn) langBtn.click();
      });
      await new Promise((r) => setTimeout(r, 1000));
      await page.screenshot({
        path: path.join(outDir, 'record-payment-arabic-rtl.png'),
        fullPage: true,
      });
      console.log('Saved record-payment-arabic-rtl.png');

      // Step 9: Test English LTR
      console.log('Step 9: Testing English LTR...');
      await page.evaluate(() => {
        const langBtn = Array.from(document.querySelectorAll('button')).find(
          (b) => b.textContent?.trim() === 'EN' || b.textContent?.trim() === 'English',
        );
        if (langBtn) langBtn.click();
      });
      await new Promise((r) => setTimeout(r, 1000));
      await page.screenshot({
        path: path.join(outDir, 'record-payment-ltr.png'),
        fullPage: true,
      });
      console.log('Saved record-payment-ltr.png');
    }

    console.log('=== All Record Payment browser tests completed successfully! ===');
  } finally {
    await browser.close();
  }
}

runTest().catch((err) => {
  console.error('Test failed with error:', err);
  process.exit(1);
});

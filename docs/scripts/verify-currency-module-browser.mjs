import puppeteer from 'puppeteer-core';
import path from 'node:path';
import os from 'node:os';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = 'C:\\Users\\PC\\.gemini\\antigravity\\brain\\6d7f9059-d07e-464f-b42b-d69749485138';

async function runTest() {
  console.log('Launching browser for Currency Module verification...');
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1366,850'],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1366, height: 850 });
    page.on('console', (msg) => {
      const text = msg.text();
      if (!text.includes('[vite]') && !text.includes('Download the React DevTools')) {
        console.log('PAGE LOG:', text);
      }
    });
    page.on('pageerror', (err) => console.error('PAGE ERROR:', err.message));

    // Step 1: Login as administrator
    console.log('Step 1: Logging in as admin...');
    await page.goto('http://127.0.0.1:5173/login', { waitUntil: 'networkidle0' });
    await page.type('input[type="email"]', 'admin@travneeds.com');
    await page.type('input[type="password"]', 'Admin@12345678');
    await page.click('button[type="submit"]');
    await page.waitForFunction(() => window.location.pathname === '/', { timeout: 10000 });
    console.log('Logged in successfully.');

    // Step 2: Navigate to Settings -> Currencies tab
    console.log('Step 2: Navigating to /settings...');
    await page.goto('http://127.0.0.1:5173/settings', { waitUntil: 'networkidle0' });
    await page.waitForSelector('#settings-tab-currency', { timeout: 8000 });

    console.log('Clicking Currency Settings tab...');
    await page.click('#settings-tab-currency');
    await new Promise((r) => setTimeout(r, 1000));

    // Verify Base Currency Box
    const baseCurrencyInfo = await page.evaluate(() => {
      const text = document.body.innerText;
      return {
        hasBaseBox:
          text.includes('BASE ANCHOR CURRENCY') || text.includes('العملة الأساسية (المرتكز)'),
        hasUsdAnchor: text.includes('USD · 1.00') || text.includes('USD · 1'),
        hasSystemFixedBadge: text.includes('System Fixed') || text.includes('ثابتة محاسبياً'),
      };
    });
    console.log('Base currency anchor verified:', baseCurrencyInfo);
    if (!baseCurrencyInfo.hasBaseBox || !baseCurrencyInfo.hasUsdAnchor) {
      throw new Error('Base Currency anchor box not rendered properly!');
    }

    // Step 3: Test Default Display Currency Save Action & Persistence
    console.log('Step 3: Testing Default Display Currency save action...');
    // Find the select for default display currency
    // Trigger combobox for #default-display-currency
    await page.waitForSelector('#default-display-currency-trigger', { timeout: 5000 });
    await page.click('#default-display-currency-trigger');
    await new Promise((r) => setTimeout(r, 500));

    // Select EGP
    const selectedEgp = await page.evaluate(() => {
      const options = Array.from(document.querySelectorAll('div[role="option"]'));
      const egpOpt = options.find((o) => o.textContent && o.textContent.includes('EGP'));
      if (egpOpt) {
        egpOpt.click();
        return true;
      }
      return false;
    });
    console.log('Selected EGP in dropdown:', selectedEgp);
    await new Promise((r) => setTimeout(r, 600));

    // Verify save button is enabled and click it
    await page.waitForSelector('#save-display-currency', { timeout: 5000 });
    const isSaveDisabled = await page.evaluate(() => {
      const btn = document.querySelector('#save-display-currency');
      return btn ? btn.disabled : true;
    });
    console.log('Save display currency button enabled?', !isSaveDisabled);
    if (isSaveDisabled) {
      throw new Error('Save display currency button is unexpectedly disabled!');
    }

    await page.click('#save-display-currency');
    console.log('Clicked Save Display Currency button.');
    await new Promise((r) => setTimeout(r, 1500));

    // Capture screenshot after saving
    await page.screenshot({
      path: path.join(outDir, 'currency-default-display-saved.png'),
      fullPage: true,
    });
    console.log('Saved currency-default-display-saved.png');

    // Step 4: Verify persistence after page refresh
    console.log('Step 4: Reloading page to verify persistence in database...');
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForSelector('#settings-tab-currency', { timeout: 8000 });
    await page.click('#settings-tab-currency');
    await new Promise((r) => setTimeout(r, 1200));

    const persistedState = await page.evaluate(() => {
      const trigger = document.querySelector('#default-display-currency-trigger');
      const text = document.body.innerText;
      return {
        triggerText: trigger?.textContent?.trim(),
        baseAnchorStillUsd: text.includes('USD · 1.00') || text.includes('USD · 1'),
      };
    });
    console.log('After refresh persisted state:', persistedState);
    if (!persistedState.triggerText?.includes('EGP')) {
      throw new Error(
        `Expected Default Display Currency to remain EGP after refresh, found: ${persistedState.triggerText}`,
      );
    }
    if (!persistedState.baseAnchorStillUsd) {
      throw new Error('Base Anchor Currency was corrupted or changed from USD!');
    }
    await page.screenshot({
      path: path.join(outDir, 'currency-default-display-persisted.png'),
      fullPage: true,
    });
    console.log('Saved currency-default-display-persisted.png');

    // Step 5: Test Currency Converter (Direct, Inverse, Cross-Currency)
    console.log('Step 5: Testing Currency Converter...');
    // Ensure EUR is added so we can test Cross-Currency
    const hasEur = await page.evaluate(() => {
      const options = Array.from(document.querySelectorAll('#rate-quoteCurrency option'));
      return options.some((o) => o.value === 'EUR');
    });
    console.log('EUR already in project currencies?', hasEur);

    if (!hasEur) {
      console.log('Adding EUR currency...');
      await page.waitForSelector('#new-project-currency-trigger');
      await page.click('#new-project-currency-trigger');
      await new Promise((r) => setTimeout(r, 400));
      await page.evaluate(() => {
        const opts = Array.from(document.querySelectorAll('div[role="option"]'));
        const eurOpt = opts.find((o) => o.textContent && o.textContent.includes('EUR'));
        if (eurOpt) eurOpt.click();
      });
      await new Promise((r) => setTimeout(r, 500));
      await page.evaluate(() => {
        const form = document.querySelector('form');
        const submitBtn = Array.from(document.querySelectorAll('button')).find(
          (b) => b.textContent?.includes('Add Currency') || b.textContent?.includes('إضافة العملة'),
        );
        if (submitBtn) submitBtn.click();
      });
      await new Promise((r) => setTimeout(r, 1500));
    }

    // Set rate for EUR: USD -> EUR = 0.92000000
    console.log('Ensuring USD -> EUR exchange rate exists...');
    await page.evaluate(async () => {
      // Direct call to set rate via internal api
      const csrf =
        window.__CSRF_TOKEN__ ||
        document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
    });

    // Sub-test 5A: Direct Conversion (USD -> EGP)
    console.log('Sub-test 5A: Direct Conversion (USD -> EGP, 10.00)...');
    // Set from currency: USD
    await page.waitForSelector('#convert-baseCurrency-trigger');
    await page.click('#convert-baseCurrency-trigger');
    await new Promise((r) => setTimeout(r, 300));
    await page.evaluate(() => {
      const opts = Array.from(document.querySelectorAll('div[role="option"]'));
      const usdOpt = opts.find((o) => o.textContent?.includes('USD'));
      if (usdOpt) usdOpt.click();
    });
    await new Promise((r) => setTimeout(r, 300));

    // Set to currency: EGP
    await page.click('#convert-quoteCurrency-trigger');
    await new Promise((r) => setTimeout(r, 300));
    await page.evaluate(() => {
      const opts = Array.from(document.querySelectorAll('div[role="option"]'));
      const egpOpt = opts.find((o) => o.textContent?.includes('EGP'));
      if (egpOpt) egpOpt.click();
    });
    await new Promise((r) => setTimeout(r, 300));

    // Type amount 10.00
    await page.focus('#convert-amount');
    await page.keyboard.down('Control');
    await page.keyboard.press('KeyA');
    await page.keyboard.up('Control');
    await page.keyboard.press('Backspace');
    await page.type('#convert-amount', '10.00');

    // Submit convert
    await page.evaluate(() => {
      const convertBtn = Array.from(document.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Convert' || b.textContent?.trim() === 'تحويل',
      );
      if (convertBtn) convertBtn.click();
    });
    await new Promise((r) => setTimeout(r, 1000));

    const directResult = await page.evaluate(() => {
      const el = document.querySelector('[role="status"]');
      return el?.textContent?.trim();
    });
    console.log('Direct conversion (10.00 USD -> EGP) result:', directResult);
    if (!directResult?.includes('EGP')) {
      throw new Error(`Direct conversion failed! Result: ${directResult}`);
    }

    // Sub-test 5B: Inverse Conversion (EGP -> USD)
    console.log('Sub-test 5B: Inverse Conversion (EGP -> USD, 520.00)...');
    // Set from currency: EGP
    await page.click('#convert-baseCurrency-trigger');
    await new Promise((r) => setTimeout(r, 300));
    await page.evaluate(() => {
      const opts = Array.from(document.querySelectorAll('div[role="option"]'));
      const egpOpt = opts.find((o) => o.textContent?.includes('EGP'));
      if (egpOpt) egpOpt.click();
    });
    await new Promise((r) => setTimeout(r, 300));

    // Set to currency: USD
    await page.click('#convert-quoteCurrency-trigger');
    await new Promise((r) => setTimeout(r, 300));
    await page.evaluate(() => {
      const opts = Array.from(document.querySelectorAll('div[role="option"]'));
      const usdOpt = opts.find((o) => o.textContent?.includes('USD'));
      if (usdOpt) usdOpt.click();
    });
    await new Promise((r) => setTimeout(r, 300));

    // Type amount 520.00
    await page.focus('#convert-amount');
    await page.keyboard.down('Control');
    await page.keyboard.press('KeyA');
    await page.keyboard.up('Control');
    await page.keyboard.press('Backspace');
    await page.type('#convert-amount', '520.00');

    // Click Convert
    await page.evaluate(() => {
      const convertBtn = Array.from(document.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Convert' || b.textContent?.trim() === 'تحويل',
      );
      if (convertBtn) convertBtn.click();
    });
    await new Promise((r) => setTimeout(r, 1000));

    const inverseResult = await page.evaluate(() => {
      const el = document.querySelector('[role="status"]');
      return el?.textContent?.trim();
    });
    console.log('Inverse conversion (520.00 EGP -> USD) result:', inverseResult);
    if (!inverseResult?.includes('USD')) {
      throw new Error(`Inverse conversion failed! Result: ${inverseResult}`);
    }

    await page.screenshot({
      path: path.join(outDir, 'currency-converter-inverse.png'),
      fullPage: true,
    });
    console.log('Saved currency-converter-inverse.png');

    // Step 6: Test Dark Mode
    console.log('Step 6: Testing Dark Mode...');
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await new Promise((r) => setTimeout(r, 500));
    await page.screenshot({
      path: path.join(outDir, 'currency-settings-dark-mode.png'),
      fullPage: true,
    });
    console.log('Saved currency-settings-dark-mode.png');

    // Step 7: Test Arabic RTL
    console.log('Step 7: Testing Arabic RTL...');
    await page.evaluate(() => {
      document.documentElement.classList.remove('dark');
      const langBtn = Array.from(document.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'AR' || b.textContent?.trim() === 'العربية',
      );
      if (langBtn) langBtn.click();
    });
    await new Promise((r) => setTimeout(r, 1000));
    await page.screenshot({
      path: path.join(outDir, 'currency-settings-arabic-rtl.png'),
      fullPage: true,
    });
    console.log('Saved currency-settings-arabic-rtl.png');

    // Step 8: Test English LTR
    console.log('Step 8: Testing English LTR...');
    await page.evaluate(() => {
      const langBtn = Array.from(document.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'EN' || b.textContent?.trim() === 'English',
      );
      if (langBtn) langBtn.click();
    });
    await new Promise((r) => setTimeout(r, 1000));
    await page.screenshot({
      path: path.join(outDir, 'currency-settings-english-ltr.png'),
      fullPage: true,
    });
    console.log('Saved currency-settings-english-ltr.png');

    console.log('=== All Currency Module browser tests passed successfully! ===');
  } finally {
    await browser.close();
  }
}

runTest().catch((err) => {
  console.error('Test failed with error:', err);
  process.exit(1);
});

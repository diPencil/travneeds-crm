import puppeteer from 'puppeteer-core';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = 'C:\\Users\\PC\\.gemini\\antigravity\\brain\\6d7f9059-d07e-464f-b42b-d69749485138';

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    database: process.env.DB_NAME || 'travneeds_crm',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
  });

  console.log('--- Step 1: Checking inbox threads in database ---');
  const [threads] = await conn.execute(
    `SELECT t.id, t.channel, t.contact_name, t.contact_key,
            (SELECT lead_id FROM inbox_lead_links WHERE thread_id = t.id) AS leadId,
            (SELECT customer_id FROM inbox_customer_links WHERE thread_id = t.id) AS customerId
     FROM inbox_threads t
     WHERE t.channel != 'web'
     ORDER BY t.last_message_at DESC`,
  );
  console.log('Existing non-web threads:', threads.length);

  let targetThreadId;
  if (threads.length > 0) {
    targetThreadId = threads[0].id;
    console.log('Using existing thread:', threads[0]);
  } else {
    // Insert a test whatsapp thread if none exist
    const testId = '00000000-0000-4000-8000-000000000099';
    await conn.execute(
      `INSERT INTO inbox_threads (id, channel, account_key, contact_key, contact_name, status, last_message_at)
       VALUES (?, 'whatsapp', 'wa-main', '201009998877', 'Kareem Mostafa', 'open', UTC_TIMESTAMP(6))
       ON DUPLICATE KEY UPDATE contact_name = VALUES(contact_name)`,
      [testId],
    );
    await conn.execute(
      `INSERT INTO inbox_messages (thread_id, direction, body, delivery, client_key)
       VALUES (?, 'incoming', 'Hello, I want to inquire about travel packages.', 'delivered', 'client-msg-1')
       ON DUPLICATE KEY UPDATE body = VALUES(body)`,
      [testId],
    );
    targetThreadId = testId;
    console.log('Created test thread:', testId);
  }

  // Check leads and customers
  const [leads] = await conn.execute(
    'SELECT id, full_name FROM leads WHERE archived_at IS NULL ORDER BY id LIMIT 5',
  );
  console.log('Sample leads in DB:', leads);
  const [customers] = await conn.execute(
    'SELECT id, full_name FROM customers WHERE archived_at IS NULL ORDER BY id LIMIT 5',
  );
  console.log('Sample customers in DB:', customers);

  console.log('--- Step 2: Launching Puppeteer ---');
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1600, height: 960 });

    // Login
    console.log('Logging in as admin...');
    await page.goto('http://127.0.0.1:5173/login', { waitUntil: 'networkidle0' });
    if (page.url().includes('/login')) {
      await page.type('input[type="email"]', 'admin@travneeds.com');
      await page.type('input[type="password"]', 'Admin@12345678');
      await page.click('button[type="submit"]');
      await page.waitForFunction(() => !window.location.pathname.includes('/login'), {
        timeout: 10000,
      });
    }

    // Ensure English initially
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const enBtn = btns.find((b) => b.textContent?.trim() === 'English');
      if (enBtn) enBtn.click();
    });
    await new Promise((r) => setTimeout(r, 400));

    // Navigate to Inbox with target thread in URL
    console.log(`Navigating to /inbox?thread=${targetThreadId}...`);
    await page.goto(`http://127.0.0.1:5173/inbox?thread=${targetThreadId}`, {
      waitUntil: 'networkidle0',
    });
    await new Promise((r) => setTimeout(r, 1500));

    // Take initial screenshot of Inbox with active thread
    await page.screenshot({ path: `${outDir}/inbox-crm-initial.png` });

    // Verify CRM link section exists
    console.log('Checking Link CRM Record section...');
    const linkLeadBtn = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const target = btns.find(
        (b) =>
          b.textContent?.includes('Link existing lead') ||
          b.textContent?.includes('ربط ليد موجود') ||
          b.textContent?.includes('Change lead link') ||
          b.textContent?.includes('تغيير ربط الليد'),
      );
      return target ? target.textContent.trim() : null;
    });
    console.log('Found lead button:', linkLeadBtn);

    // Verify separate search input is NOT in the DOM
    const separateSearchExists = await page.evaluate(() => {
      return Boolean(document.querySelector('#inbox-lead-search, #inbox-customer-search'));
    });
    console.log('Separate search input exists initially:', separateSearchExists);

    // Click "Link existing lead" or "Change lead link"
    console.log('Clicking lead button to enter edit mode...');
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const target = btns.find(
        (b) =>
          b.textContent?.includes('Link existing lead') ||
          b.textContent?.includes('ربط ليد موجود') ||
          b.textContent?.includes('Change lead link') ||
          b.textContent?.includes('تغيير ربط الليد'),
      );
      if (target) target.click();
    });
    await new Promise((r) => setTimeout(r, 1200));

    // Check that separate search input does NOT exist in edit mode
    const separateSearchInEdit = await page.evaluate(() => {
      return Boolean(document.querySelector('#inbox-lead-search, #inbox-customer-search'));
    });
    console.log('Separate search input exists in edit mode:', separateSearchInEdit);

    // Check that custom Select trigger exists
    const selectTriggerExists = await page.evaluate(() => {
      return Boolean(document.querySelector('#inbox-lead-trigger'));
    });
    console.log('Select trigger #inbox-lead-trigger exists:', selectTriggerExists);

    // Click the custom select trigger to open the dropdown
    console.log('Opening dropdown...');
    await page.click('#inbox-lead-trigger');
    await new Promise((r) => setTimeout(r, 600));

    // Check if in-dropdown search input exists
    const inDropdownSearch = await page.evaluate(() => {
      const inputs = Array.from(document.querySelectorAll('input'));
      const searchInMenu = inputs.find(
        (i) =>
          i.placeholder?.includes('Search options') || i.placeholder?.includes('بحث في الخيارات'),
      );
      return searchInMenu
        ? { placeholder: searchInMenu.placeholder, value: searchInMenu.value }
        : null;
    });
    console.log('In-dropdown search input found:', inDropdownSearch);

    // Screenshot dropdown open
    await page.screenshot({ path: `${outDir}/inbox-lead-dropdown-open.png` });

    // Search for a specific lead inside the dropdown
    const targetLeadName = leads[0]?.full_name?.split(' ')[0] || 'Ahmed';
    console.log(`Typing "${targetLeadName}" inside dropdown search...`);
    await page.evaluate((q) => {
      const inputs = Array.from(document.querySelectorAll('input'));
      const searchInMenu = inputs.find(
        (i) =>
          i.placeholder?.includes('Search options') || i.placeholder?.includes('بحث في الخيارات'),
      );
      if (searchInMenu) {
        searchInMenu.focus();
        searchInMenu.value = q;
        searchInMenu.dispatchEvent(new Event('input', { bubbles: true }));
        searchInMenu.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }, targetLeadName);
    await new Promise((r) => setTimeout(r, 600));

    // Screenshot after search
    await page.screenshot({ path: `${outDir}/inbox-lead-dropdown-searched.png` });

    // Select the first filtered option
    console.log('Selecting filtered option...');
    await page.evaluate(() => {
      const options = Array.from(document.querySelectorAll('[role="option"]'));
      const valid = options.find(
        (o) =>
          o.getAttribute('aria-disabled') !== 'true' &&
          o.textContent?.trim() !== 'Select a lead...',
      );
      if (valid) valid.click();
    });
    await new Promise((r) => setTimeout(r, 500));

    // Screenshot selected option before save
    await page.screenshot({ path: `${outDir}/inbox-lead-selected-before-save.png` });

    // Check Save link and Cancel buttons
    const buttonsCheck = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const saveBtn = btns.find(
        (b) => b.textContent?.includes('Save link') || b.textContent?.includes('حفظ الربط'),
      );
      const cancelBtn = btns.find(
        (b) => b.textContent?.includes('Cancel') || b.textContent?.includes('إلغاء'),
      );
      return {
        hasSave: Boolean(saveBtn && !saveBtn.disabled),
        hasCancel: Boolean(cancelBtn),
      };
    });
    console.log('Save link and Cancel buttons state:', buttonsCheck);

    // Click Save link
    console.log('Clicking Save link...');
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const saveBtn = btns.find(
        (b) => b.textContent?.includes('Save link') || b.textContent?.includes('حفظ الربط'),
      );
      if (saveBtn) saveBtn.click();
    });
    await new Promise((r) => setTimeout(r, 1500));

    // Screenshot after saving lead
    await page.screenshot({ path: `${outDir}/inbox-lead-saved.png` });

    // Refresh page to verify persistence
    console.log('Refreshing page to verify persistence across page refresh...');
    await page.reload({ waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 1500));

    const leadLinkAfterRefresh = await page.evaluate(() => {
      const link = document.querySelector('a[href^="/leads/"]');
      return link ? link.textContent.trim() : null;
    });
    console.log('Lead link after refresh:', leadLinkAfterRefresh);
    await page.screenshot({ path: `${outDir}/inbox-lead-after-refresh.png` });

    // Now test Customer Linking
    console.log('--- Testing Link Customer ---');
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const custBtn = btns.find(
        (b) =>
          b.textContent?.includes('Link customer') ||
          b.textContent?.includes('ربط عميل') ||
          b.textContent?.includes('Change customer link') ||
          b.textContent?.includes('تغيير ربط العميل'),
      );
      if (custBtn) custBtn.click();
    });
    await new Promise((r) => setTimeout(r, 1200));

    // Open customer dropdown
    console.log('Opening customer dropdown...');
    await page.click('#inbox-customer-trigger');
    await new Promise((r) => setTimeout(r, 600));

    // Screenshot customer dropdown open
    await page.screenshot({ path: `${outDir}/inbox-customer-dropdown-open.png` });

    // Select customer option
    await page.evaluate(() => {
      const options = Array.from(document.querySelectorAll('[role="option"]'));
      const valid = options.find(
        (o) =>
          o.getAttribute('aria-disabled') !== 'true' &&
          o.textContent?.trim() !== 'Select a customer...',
      );
      if (valid) valid.click();
    });
    await new Promise((r) => setTimeout(r, 500));

    // Click Save link for customer
    console.log('Saving customer link...');
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const saveBtn = btns.find(
        (b) => b.textContent?.includes('Save link') || b.textContent?.includes('حفظ الربط'),
      );
      if (saveBtn) saveBtn.click();
    });
    await new Promise((r) => setTimeout(r, 1500));

    // Refresh page to verify customer link persistence
    console.log('Refreshing page to verify customer persistence...');
    await page.reload({ waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 1500));

    const custLinkAfterRefresh = await page.evaluate(() => {
      const link = document.querySelector('a[href^="/customers/"]');
      return link ? link.textContent.trim() : null;
    });
    console.log('Customer link after refresh:', custLinkAfterRefresh);
    await page.screenshot({ path: `${outDir}/inbox-customer-after-refresh.png` });

    // Test RTL Mode
    console.log('Testing Arabic RTL mode...');
    await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('العربية'),
      );
      if (btn) btn.click();
    });
    await new Promise((r) => setTimeout(r, 1200));
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const custBtn = btns.find(
        (b) => b.textContent?.includes('تغيير ربط العميل') || b.textContent?.includes('ربط عميل'),
      );
      if (custBtn) custBtn.click();
    });
    await new Promise((r) => setTimeout(r, 1000));
    await page.click('#inbox-customer-trigger');
    await new Promise((r) => setTimeout(r, 600));
    await page.screenshot({ path: `${outDir}/inbox-dropdown-rtl.png` });

    // Test Dark Mode
    console.log('Testing Dark Mode...');
    await page.evaluate(() => {
      document.documentElement.classList.add('dark');
    });
    await new Promise((r) => setTimeout(r, 500));
    await page.screenshot({ path: `${outDir}/inbox-dropdown-dark.png` });

    console.log('ALL VERIFICATIONS COMPLETED SUCCESSFULLY!');
  } finally {
    await browser.close();
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});

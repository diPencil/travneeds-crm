import puppeteer from 'puppeteer';

const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });

await page.goto('http://localhost:5173/login', { waitUntil: 'networkidle0' });
if (page.url().includes('/login')) {
  await page.type('#email', 'admin@travneeds.com');
  await page.type('#password', 'Admin123456!');
  await page.click('button[type="submit"]');
  await page.waitForNavigation({ waitUntil: 'networkidle0' });
}

await page.goto('http://localhost:5173/bookings', { waitUntil: 'networkidle0' });
await page.screenshot({
  path: 'C:/Users/PC/.gemini/antigravity/brain/6d7f9059-d07e-464f-b42b-d69749485138/bookings-before.png',
  fullPage: false,
});
await browser.close();
console.log('Bookings screenshot saved successfully');

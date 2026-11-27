import puppeteer from 'puppeteer-core';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = 'C:\\Users\\PC\\.gemini\\antigravity\\brain\\6d7f9059-d07e-464f-b42b-d69749485138';

function assert(condition, message) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

// Convert rgb(r, g, b) to hex #RRGGBB
function rgbToHex(rgbStr) {
  if (!rgbStr) return '';
  if (rgbStr.startsWith('#')) return rgbStr.toUpperCase();
  const match = rgbStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (!match) return rgbStr;
  const hex = (x) => parseInt(x, 10).toString(16).padStart(2, '0').toUpperCase();
  return `#${hex(match[1])}${hex(match[2])}${hex(match[3])}`;
}

async function run() {
  console.log('=== Verifying Dashboard Lead Sources Chart Colors ===\n');

  const expectedColors = {
    Website: '#2563EB',
    'Cold Call': '#F59E0B',
    'Facebook Messenger': '#06B6D4',
    Instagram: '#EC4899',
    WhatsApp: '#16A34A',
  };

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

  try {
    // 1. Login
    console.log('1. Logging in as Administrator...');
    await page.goto('http://127.0.0.1:5173/login', { waitUntil: 'networkidle0' });
    await page.type('input[type="email"]', 'admin@travneeds.com');
    await page.type('input[type="password"]', 'Admin@12345678');
    await page.click('button[type="submit"]');
    await page.waitForFunction(() => window.location.pathname === '/', { timeout: 15000 });
    console.log('Logged in successfully.\n');

    // 2. Wait for dashboard charts to render
    await page.waitForSelector('.apexcharts-donut-slice, .apexcharts-pie-area', { timeout: 15000 });
    console.log('Dashboard donut chart rendered.');

    // 3. Inspect legend bullet colors
    console.log('3. Inspecting legend bullet colors...');
    const legendItems = await page.evaluate(() => {
      // Find the card with lead sources
      const items = Array.from(document.querySelectorAll('li.flex.items-center.gap-2'));
      return items.map((li) => {
        const dot = li.querySelector('span[aria-hidden="true"]');
        const text = li.querySelector('span.min-w-0')?.textContent?.trim() || '';
        const count = li.querySelector('bdi')?.textContent?.trim() || '';
        const bg = dot ? window.getComputedStyle(dot).backgroundColor : '';
        return { text, count, bg };
      });
    });

    console.log('Legend items found:', legendItems);

    for (const item of legendItems) {
      const hex = rgbToHex(item.bg);
      console.log(`Source: "${item.text}", Count: ${item.count}, Color: ${item.bg} -> ${hex}`);
      if (expectedColors[item.text]) {
        assert(
          hex === expectedColors[item.text],
          `Color mismatch for ${item.text}: expected ${expectedColors[item.text]}, got ${hex}`,
        );
      }
    }

    // 4. Inspect chart slices colors in SVG
    console.log('\n4. Inspecting ApexCharts donut slices fill colors...');
    const sliceColors = await page.evaluate(() => {
      const slices = Array.from(
        document.querySelectorAll('.apexcharts-donut-slice, .apexcharts-pie-area'),
      );
      return slices.map((s) => s.getAttribute('fill'));
    });
    console.log('SVG Slices fills:', sliceColors);
    for (const color of sliceColors) {
      const hex = rgbToHex(color);
      const matched = Object.values(expectedColors).includes(hex);
      console.log(`Slice fill: ${color} -> ${hex} -> Expected match: ${matched}`);
      assert(matched, `Unexpected slice color: ${hex}`);
    }

    // 5. Test hover / tooltip on a slice
    console.log('\n5. Hovering on a slice to verify tooltip...');
    await page.hover('.apexcharts-pie-area');
    await new Promise((r) => setTimeout(r, 500));
    const tooltipInfo = await page.evaluate(() => {
      const tt = document.querySelector('.apexcharts-tooltip');
      if (!tt) return null;
      const marker = tt.querySelector('.apexcharts-tooltip-marker');
      const markerBg = marker ? window.getComputedStyle(marker).backgroundColor : '';
      const text = tt.textContent || '';
      return { text, markerBg };
    });
    console.log('Tooltip info:', tooltipInfo);

    // 6. Capture Light Mode Screenshot
    console.log('\n6. Capturing Light Mode Screenshot...');
    await page.screenshot({ path: path.join(outDir, 'dashboard-lead-sources-light-mode.png') });

    // 7. Test Dark Mode
    console.log('7. Switching to Dark Mode...');
    await page.evaluate(() => {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    });
    await new Promise((r) => setTimeout(r, 600));

    // Verify legend bullets in dark mode
    const darkLegendItems = await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll('li.flex.items-center.gap-2'));
      return items.map((li) => {
        const dot = li.querySelector('span[aria-hidden="true"]');
        const text = li.querySelector('span.min-w-0')?.textContent?.trim() || '';
        const bg = dot ? window.getComputedStyle(dot).backgroundColor : '';
        return { text, bg };
      });
    });

    for (const item of darkLegendItems) {
      const hex = rgbToHex(item.bg);
      if (expectedColors[item.text]) {
        assert(
          hex === expectedColors[item.text],
          `Dark Mode color mismatch for ${item.text}: expected ${expectedColors[item.text]}, got ${hex}`,
        );
      }
    }
    console.log('Dark Mode legend colors verified.');

    // Capture Dark Mode Screenshot
    console.log('Capturing Dark Mode Screenshot...');
    await page.screenshot({ path: path.join(outDir, 'dashboard-lead-sources-dark-mode.png') });

    // Reset theme
    await page.evaluate(() => {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    });

    console.log('\n=== ALL LEAD SOURCES COLOR AUDITS PASSED SUCCESSFULLY ===');
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('Lead sources verification failed:', err);
  process.exit(1);
});

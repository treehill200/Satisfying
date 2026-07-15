import { chromium } from 'playwright-core';

const exec = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const base = 'http://localhost:4173';

const browser = await chromium.launch({ executablePath: exec, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });

const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
});

// 1. Homepage
await page.goto(base + '/#/', { waitUntil: 'networkidle' });
const h1 = await page.textContent('h1');
console.log('homepage h1:', JSON.stringify(h1?.slice(0, 60)));

// 2. Library shows 100 cards
await page.goto(base + '/#/library', { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
const cards = await page.locator('.toy-card').count();
console.log('library cards:', cards);

// 3. Diagnostics: load & verify all 100 modules in the real browser
await page.goto(base + '/#/diagnostics', { waitUntil: 'networkidle' });
await page.click('text=Load & verify all 100 toy modules');
await page.waitForFunction(
  () => document.body.textContent.includes('all 100 modules loaded') || document.body.textContent.includes('failed'),
  { timeout: 120000 }
);
const diag = await page.textContent('body');
console.log('module check:', diag.includes('all 100 modules loaded') ? 'ALL 100 OK' : 'FAILURES FOUND');

// 4. Open a sample of toys end-to-end (canvas mounts, loop runs, reset works)
const sample = ['bubble-wrap', 'ripple-pond', 'marble-run', 'mech-keyboard', 'zen-garden', 'satisfaction-machine', 'gradient-sort', 'fruit-slice'];
for (const id of sample) {
  await page.goto(base + `/#/toy/${id}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('canvas.toy-canvas', { timeout: 15000 });
  await page.waitForTimeout(500);
  // interact: drag across the canvas
  const box = await page.locator('canvas.toy-canvas').boundingBox();
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  await page.click('button[aria-label="Reset toy"]');
  await page.waitForTimeout(200);
  console.log(`toy ${id}: OK`);
}

const relevant = errors.filter((e) => !e.includes('favicon'));
console.log('console/page errors:', relevant.length);
for (const e of relevant.slice(0, 12)) console.log('  ', e);

await browser.close();
process.exit(relevant.length > 0 ? 1 : 0);

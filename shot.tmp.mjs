import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const base = 'http://localhost:4173';
const dir = process.env.SHOT_DIR;
await page.goto(base + '/#/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
await page.screenshot({ path: dir + '/home.png' });
await page.goto(base + '/#/library', { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.screenshot({ path: dir + '/library.png' });
await page.goto(base + '/#/toy/bubble-wrap', { waitUntil: 'networkidle' });
await page.waitForTimeout(900);
const box = await page.locator('canvas.toy-canvas').boundingBox();
for (let i = 0; i < 12; i++) {
  await page.mouse.click(box.x + 80 + (i % 4) * 44, box.y + 120 + Math.floor(i / 4) * 40);
}
await page.waitForTimeout(300);
await page.screenshot({ path: dir + '/toy-bubblewrap.png' });
await page.goto(base + '/#/toy/galaxy-maker', { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
const b2 = await page.locator('canvas.toy-canvas').boundingBox();
await page.mouse.move(b2.x + b2.width * 0.3, b2.y + b2.height * 0.35);
await page.mouse.down();
await page.mouse.move(b2.x + b2.width * 0.75, b2.y + b2.height * 0.6, { steps: 30 });
await page.mouse.up();
await page.waitForTimeout(2000);
await page.screenshot({ path: dir + '/toy-galaxy.png' });
await browser.close();

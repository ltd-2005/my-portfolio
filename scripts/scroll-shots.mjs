// Screenshots down the page at a given width: node scripts/scroll-shots.mjs <url> <outPrefix> <w> <h>
import { chromium } from 'playwright';
const [url, out, w = 1440, h = 900] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('pageerror', (e) => console.log('pageerror:', e.message));
await p.goto(url); await p.waitForTimeout(8000);
const H = await p.evaluate(() => document.documentElement.scrollHeight);
let i = 0;
for (let y = 0; y < H; y += +h * 0.9) {
  await p.evaluate((y) => document.querySelector('.more__scroll').scrollTop = y, y);
  await p.waitForTimeout(1800);
  await p.screenshot({ path: `${out}-${String(i++).padStart(2, '0')}.png` });
}
const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
console.log('pages', i, 'height', H, 'h-overflow', over);
await b.close();

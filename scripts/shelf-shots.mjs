// Screenshots of the shelf, a browse step and an opened case:
// node scripts/shelf-shots.mjs <url> <outPrefix> [w] [h]
import { chromium } from 'playwright';
const [url, out, w = 1440, h = 900] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
await p.addInitScript(() => { Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }); Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 }); });
p.on('pageerror', (e) => console.log('pageerror:', e.message));
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text()); });
await p.goto(url); await p.waitForTimeout(12000);
await p.screenshot({ path: `${out}-0-shelf.png` });
await p.mouse.move(700, 450); await p.mouse.wheel(0, 120); await p.waitForTimeout(7000);
await p.screenshot({ path: `${out}-1-next.png` });
await p.keyboard.press('Enter'); await p.waitForTimeout(900);
await p.screenshot({ path: `${out}-2-fly.png` });
await p.waitForTimeout(4000);
await p.screenshot({ path: `${out}-3-page.png` });
await p.evaluate(() => { const b = document.querySelector('.sleeve__body'); b.scrollTop = innerHeight * 0.9; });
await p.waitForTimeout(3500);
await p.screenshot({ path: `${out}-4-shots.png` });
await p.keyboard.press('Escape'); await p.waitForTimeout(6000);
await p.screenshot({ path: `${out}-5-back.png` });
await p.click('[data-more-open]'); await p.waitForTimeout(3000);
await p.screenshot({ path: `${out}-6-more.png` });
await p.evaluate(() => { const s = document.querySelector('.more__scroll'); s.scrollTop += document.querySelector('#work').getBoundingClientRect().top - s.getBoundingClientRect().top - 60; }); await p.waitForTimeout(2500);
await p.screenshot({ path: `${out}-7-work.png` });
const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
console.log('h-overflow', over);
await b.close();

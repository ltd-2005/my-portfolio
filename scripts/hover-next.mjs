// Hover scribble on a side case, then the next case peeking at the end of a project page:
// node scripts/hover-next.mjs <url> <outPrefix> [w] [h]
import { chromium } from 'playwright';
const [url, out, w = 1440, h = 900] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
await p.addInitScript(() => { Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }); Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 }); });
p.on('pageerror', (e) => console.log('pageerror:', e.message));
await p.goto(url); await p.waitForTimeout(12000);
// hover the case to the left of the front one
const pt = await p.evaluate(() => { const A = window.__shelf.anchors((window.__shelf.index + 11) % 12); const r = document.querySelector('.hero__canvas').getBoundingClientRect(); return { x: A.rect.cx + r.left, y: A.rect.cy + r.top }; });
await p.mouse.move(pt.x - 40, pt.y); await p.mouse.move(pt.x, pt.y, { steps: 4 }); await p.waitForTimeout(2500);
await p.screenshot({ path: `${out}-hover.png` });
await p.mouse.move(20, 450, { steps: 3 }); await p.waitForTimeout(400);
await p.keyboard.press('Enter'); await p.waitForTimeout(6000);
await p.evaluate(() => { const b = document.querySelector('.sleeve__body'); b.scrollTop = b.scrollHeight; });
await p.waitForTimeout(2500);
await p.screenshot({ path: `${out}-end.png` });
const c = await p.$('.pj__nx'); const bb = await c.boundingBox();
await p.mouse.move(bb.x + bb.width * 0.8, bb.y + bb.height * 0.8, { steps: 3 }); await p.waitForTimeout(1500);
await p.screenshot({ path: `${out}-endhover.png` });
console.log('h-overflow', await p.evaluate(() => document.documentElement.scrollWidth > innerWidth));
await b.close();

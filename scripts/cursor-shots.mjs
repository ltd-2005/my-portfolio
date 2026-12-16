// Cursor check: the dot over empty space, the pill over a button and over a case.
// node scripts/cursor-shots.mjs <url> <outPrefix>
import { chromium } from 'playwright';
const [url, out] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.addInitScript(() => { Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }); });
p.on('pageerror', (e) => console.log('pageerror:', e.message));
await p.goto(url); await p.waitForTimeout(11000);
await p.mouse.move(300, 120, { steps: 3 }); await p.waitForTimeout(500);
await p.screenshot({ path: `${out}-dot.png`, clip: { x: 200, y: 60, width: 200, height: 120 } });
const bb = await (await p.$('[data-shelf-open]')).boundingBox();
await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2, { steps: 3 }); await p.waitForTimeout(600);
console.log('button pill', await p.evaluate(() => document.querySelector('.cursor').className));
await p.screenshot({ path: `${out}-btn.png`, clip: { x: bb.x - 60, y: bb.y - 40, width: bb.width + 120, height: bb.height + 80 } });
const pt = await p.evaluate(() => { const A = window.__shelf.anchors((window.__shelf.index + 11) % 12); const r = document.querySelector('.hero__canvas').getBoundingClientRect(); return { x: A.rect.cx + r.left, y: A.rect.cy + r.top }; });
await p.mouse.move(pt.x, pt.y, { steps: 4 }); await p.waitForTimeout(900);
console.log('case pill', await p.evaluate(() => document.querySelector('.cursor').className));
await p.screenshot({ path: `${out}-case.png` });
await b.close();

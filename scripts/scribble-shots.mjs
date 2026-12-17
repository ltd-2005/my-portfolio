// Hover scribble on the open front case, then on a closed neighbour brought to the front (it opens under the scribble):
// npx vite --port 5173, then node scripts/scribble-shots.mjs <light|dark> <w> <h> <outPrefix> [phone]
import { chromium } from 'playwright';
const [theme, w, h, out, phone] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: !!phone });
await p.addInitScript((t) => { localStorage.setItem('theme', t); }, theme);
p.on('pageerror', (e) => console.log('pageerror:', e.message));
await p.goto('http://localhost:5173/?quality=0&static=0'); await p.waitForTimeout(14000);
const at = (d) => p.evaluate((d) => { const s = window.__shelf, A = s.anchors((s.index + d + 12) % 12); const r = document.querySelector('.hero__canvas').getBoundingClientRect(); return { x: A.rect.cx + r.left, y: A.rect.cy + r.top }; }, d);
const c = await at(0);
await p.mouse.move(c.x - 30, c.y); await p.mouse.move(c.x, c.y, { steps: 4 }); await p.waitForTimeout(1800);
await p.screenshot({ path: `${out}-open.png` });
// hover the right neighbour (closed), then bring it to the front: it opens under the scribble
const r = await at(1);
await p.mouse.move(r.x, r.y, { steps: 4 }); await p.waitForTimeout(1500);
await p.screenshot({ path: `${out}-closed.png` });
await p.keyboard.press('ArrowRight');
for (let i = 0; i < 6; i++) { await p.waitForTimeout(300); await p.screenshot({ path: `${out}-f${i}.png` }); }
await b.close();

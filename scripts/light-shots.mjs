import { chromium } from 'playwright';
const [url, out, w = 1440, h = 900, theme, hover] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
await p.addInitScript((t) => localStorage.setItem('theme', t), theme);
p.on('pageerror', (e) => console.log('pageerror:', e.message));
await p.goto(url); await p.waitForTimeout(12000);
await p.screenshot({ path: `${out}.png` });
if (hover) { await p.mouse.move(w/2, h*0.45); await p.waitForTimeout(2500); await p.screenshot({ path: `${out}-hover.png` }); }
await b.close();

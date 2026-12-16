import { chromium } from 'playwright';
const url = process.argv[2], out = process.argv[3], w = +(process.argv[4]||1440), h = +(process.argv[5]||900);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: w, height: h } });
p.on('console', m => { if (m.type()==='error') console.log('console:', m.text()); });
p.on('pageerror', e => console.log('pageerror:', e.message));
await p.addInitScript(() => { Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>8}); Object.defineProperty(navigator,'deviceMemory',{get:()=>8}); });
await p.goto(url); await p.waitForTimeout(+(process.argv[6]||9000));
if (process.argv[7]) { await p.evaluate(process.argv[7]); await p.waitForTimeout(+(process.argv[8]||4000)); }
await p.screenshot({ path: out }); await b.close();

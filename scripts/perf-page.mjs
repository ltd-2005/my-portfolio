// One-page smoothness probe: load, then a real wheel run down the whole page (mouse notches through
// the Daybook glide) and a run of section jumps. CPU throttled 4x, software GL (relative numbers only).
// node scripts/perf-page.mjs <url> [desktop|phone]
import { chromium } from 'playwright';
const [url, kind = 'desktop'] = process.argv.slice(2), phone = kind === 'phone';
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: phone, hasTouch: phone, serviceWorkers: 'block' });
const p = await ctx.newPage(); const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
await p.addInitScript(() => {
  window.__lt = [];
  new PerformanceObserver((l) => l.getEntries().forEach((e) => __lt.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true });
  window.__fr = []; let last = performance.now();
  const loop = (n) => { __fr.push(n - last); last = n; requestAnimationFrame(loop); }; requestAnimationFrame(loop);
});
await (await ctx.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: 4 });
await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(9000);
const stat = () => p.evaluate(() => { const f = __fr.slice(2); const r = { frames: f.length, slow: f.filter((d) => d > 33).length, over50: f.filter((d) => d > 50).length, worst: Math.round(Math.max(0, ...f)), avg: +(f.reduce((a, d) => a + d, 0) / (f.length || 1)).toFixed(1), longTasks: __lt.length, blocked: __lt.reduce((a, [, d]) => a + Math.max(0, d - 50), 0) }; __fr.length = 0; __lt.length = 0; return r; });
const load = await stat();
await p.mouse.move(700, 450);
const h = await p.evaluate(() => document.scrollingElement.scrollHeight - innerHeight);
let steps = 0;
while ((await p.evaluate(() => document.scrollingElement.scrollTop)) < h - 4 && steps < 400) { await p.mouse.wheel(0, 120); await p.waitForTimeout(45); steps++; }
await p.waitForTimeout(600);
const wheel = await stat();
const jumps = [];
for (const id of ['contact', 'about', 'shelf', 'contact', 'about']) { await p.click(`.nav__links a[href="#${id}"]`).catch(() => {}); await p.waitForTimeout(1200); }
const jump = await stat();
const landed = await p.evaluate(() => location.hash);
console.log(JSON.stringify({ kind, pageHeight: h, wheelSteps: steps, load, wheel, jump, landed, errors }));
await b.close();

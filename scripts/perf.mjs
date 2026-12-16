// Smoothness probe: load (time to 3D ready, long tasks, blocked time), shelf browsing frames,
// and panel scroll frames with real wheel input. CPU throttled 4x, software GL (relative numbers only).
// node scripts/perf.mjs <url> [desktop|phone]
import { chromium } from 'playwright';
const [url, kind = 'desktop'] = process.argv.slice(2), phone = kind === 'phone';
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: phone, hasTouch: phone, serviceWorkers: 'block' });
const p = await ctx.newPage(); const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
await p.addInitScript(() => {
  window.__lt = []; window.__t0 = performance.now();
  new PerformanceObserver((l) => l.getEntries().forEach((e) => __lt.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true });
  const t = setInterval(() => { if (window.__shelf && !window.__ready) { window.__ready = Math.round(performance.now()); clearInterval(t); } }, 20);
});
await (await ctx.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: 4 });
await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(14000);
const load = await p.evaluate(() => ({ ready3d: window.__ready, longTasks: __lt.length, longest: Math.max(0, ...__lt.map((x) => x[1])),
  blocked: __lt.reduce((a, [, d]) => a + Math.max(0, d - 50), 0) }));
const frames = (fn) => p.evaluate(async (fn) => {
  const all = []; let last = performance.now(), on = true;
  const loop = (now) => { all.push(now - last); last = now; if (on) requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  const lt0 = __lt.length;
  await new Function(`return (async () => { ${fn} })()`)();
  on = false; const f = all.slice(2), lts = __lt.slice(lt0);
  return { frames: f.length, slow: f.filter((d) => d > 50).length, worst: Math.round(Math.max(...f)), avg: +(f.reduce((a, d) => a + d, 0) / f.length).toFixed(1), longTasks: lts.length, longest: Math.max(0, ...lts.map((x) => x[1])) };
}, fn);
const shelf = await frames(`for (let k = 0; k < 6; k++) { window.__shelf.next(); await new Promise((r) => setTimeout(r, 700)); }`);
let panel = null;
if (!phone) {
  await p.click('[data-more-open]'); await p.waitForTimeout(2500);
  await p.mouse.move(700, 450);
  const run = p.evaluate(async () => { const all = []; let last = performance.now(), on = true; const lt0 = __lt.length;
    const loop = (now) => { all.push(now - last); last = now; if (on) requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    await new Promise((r) => setTimeout(r, 9000)); on = false; const f = all.slice(2), lts = __lt.slice(lt0);
    return { frames: f.length, slow: f.filter((d) => d > 50).length, worst: Math.round(Math.max(...f)), avg: +(f.reduce((a, d) => a + d, 0) / f.length).toFixed(1), longTasks: lts.length, longest: Math.max(0, ...lts.map((x) => x[1])) }; });
  for (let k = 0; k < 160; k++) { await p.mouse.wheel(0, 120); await p.waitForTimeout(40); }
  panel = await run;
}
console.log(JSON.stringify({ kind, load, shelf, panel, errors }));
await b.close();

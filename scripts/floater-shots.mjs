// Checks the floating objects: a screenshot of each one mid-screen, and whether any of them touches
// text or a picture as it drifts through the screen.
// node scripts/floater-shots.mjs <url> <out dir> [width] [height] [light|dark] [reduce]
import { chromium } from 'playwright';
const [url, out, W = 1440, H = 900, theme = 'light', motion] = process.argv.slice(2), phone = +W < 700;
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +W, height: +H }, isMobile: phone, hasTouch: phone, reducedMotion: motion === 'reduce' ? 'reduce' : 'no-preference' });
const errors = []; p.on('pageerror', (e) => errors.push(e.message));
await p.addInitScript((t) => localStorage.setItem('theme', t), theme);
await p.goto(`${url}${url.includes('?') ? '&' : '?'}quality=1&fps=0`);
await p.waitForFunction(() => window.__floaters, null, { timeout: 60000 }); await p.waitForTimeout(700);
const n = await p.evaluate(() => __floaters.list.length), hits = [];
for (let i = 0; i < n; i++) {
  const f = await p.evaluate((k) => { const o = __floaters.list[k]; return o.ok && { kind: o.kind, y: o.docY, d: o.d }; }, i);
  if (!f) { console.log(i, 'no room'); continue; }
  for (const at of [0.85, 0.15, 0.5]) {
    await p.evaluate(([y, a]) => scrollTo(0, y - innerHeight * a), [f.y, at]); await p.waitForTimeout(at === 0.5 ? 1500 : 250);
    const hit = await p.evaluate((k) => {
      const o = __floaters.list[k], c = o.el.getBoundingClientRect(), x = c.x + c.width / 2, y = c.y + c.height / 2, r = o.d / 2, bad = new Set();
      const test = (q, name) => { if (!q.width || !q.height) return; const dx = Math.max(q.left - x, x - q.right, 0), dy = Math.max(q.top - y, y - q.bottom, 0); if (dx * dx + dy * dy < r * r) bad.add(name); };
      const w = document.createTreeWalker(document.getElementById('page'), NodeFilter.SHOW_TEXT), g = document.createRange();
      for (let t = w.nextNode(); t; t = w.nextNode()) if (t.data.trim() && !t.parentElement.closest('.sr')) { g.selectNodeContents(t); for (const q of g.getClientRects()) test(q, t.data.trim().slice(0, 20)); }
      document.querySelectorAll('.gal__frame, .ip, .fly, .steps, .cardzone').forEach((e) => test(e.getBoundingClientRect(), e.className));
      return [...bad].slice(0, 6);
    }, i);
    if (hit.length) hits.push([i, f.kind, at, hit.join('|')].join(' '));
  }
  await p.screenshot({ path: `${out}-${i}.jpg`, type: 'jpeg', quality: 88 });
  console.log(i, f.kind, Math.round(f.y), Math.round(f.d));
}
console.log('touching:', hits.length ? hits : 'none', 'errors:', errors);
await b.close();

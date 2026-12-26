// Does any case on the shelf ever stand over the shelf's text and buttons? Walks through window sizes,
// slides the shelf through whole steps with every case lifted as if hovered, and measures the overlap.
// LIVE=1 measures every frame of real browsing (arrow keys and a hard drag) instead.
// node scripts/shelf-clear.mjs <url> [outDir]   SIZES=1366x768,390x844 to pick sizes, THEME=dark
import { chromium } from 'playwright';
const [url, out] = process.argv.slice(2);
const SIZES = (process.env.SIZES || '2560x1300,1920x950,1536x730,1440x900,1366x768,1366x650,1280x720,1280x600,1097x521,1024x768,1024x600,960x475,911x433,800x600,768x1024,683x325,640x360,600x900,480x800,430x932,390x844,390x664,375x667,360x640,320x568')
  .split(',').map((s) => s.split('x').map(Number));
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
if (process.env.THEME) await p.addInitScript((t) => localStorage.setItem('theme', t), process.env.THEME);
p.on('pageerror', (e) => console.log('pageerror:', e.message));
await p.goto(`${url}?quality=0&static=0&fps=0&floaters=0`);
await p.waitForFunction(() => window.__shelf && window.__shelf.debug.st.intro === 1, null, { timeout: 90000 });
await p.waitForTimeout(4000);
const live = !!process.env.LIVE;
if (!live) await p.evaluate(() => window.__shelf.pause());
let bad = 0;
for (const [w, h] of SIZES) {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(400);
  if (live) {
    await p.evaluate(() => { window.__frames = 0; window.__go = true; });
    const moves = (async () => {
      for (let i = 0; i < 3; i++) { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(250); }
      await p.waitForTimeout(1200);
      for (const dir of [1, -1]) {
        await p.mouse.move(w / 2, 170); await p.mouse.down();
        await p.mouse.move(w / 2 + dir * w * 0.4, 175, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(1200);
      }
      await p.evaluate(() => { window.__go = false; });
    })();
    moves.catch(() => {});
  }
  const r = await p.evaluate(async (live) => {
    scrollTo(0, 0);
    const S = window.__shelf, { st, camera, cases } = S.debug, theme = document.documentElement.dataset.theme;
    const cv = document.querySelector('.hero__canvas').getBoundingClientRect(), v = camera.position.clone();
    const box = (el) => { const g = document.createRange(); g.selectNodeContents(el); const q = g.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom }; };
    const own = (el) => { const q = el.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom }; };
    const $ = (s) => document.querySelector(s);
    const text = { note: box($('.hero__note')), spec: own($('.spec')), prev: own($('[data-shelf-prev]')), next: own($('[data-shelf-next]')) };
    // the outline of a case as drawn: the projected corners of every part's bounding box, as a convex hull
    const hull = (k) => {
      const pts = [];
      k.group.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry.boundingBox || o.geometry.computeBoundingBox();
        const { min, max } = o.geometry.boundingBox;
        for (let c = 0; c < 8; c++) {
          v.set(c & 1 ? max.x : min.x, c & 2 ? max.y : min.y, c & 4 ? max.z : min.z).applyMatrix4(o.matrixWorld).project(camera);
          pts.push([(v.x * 0.5 + 0.5) * cv.width + cv.left, (-v.y * 0.5 + 0.5) * cv.height + cv.top]);
        }
      });
      pts.sort((a, z) => a[0] - z[0] || a[1] - z[1]);
      const half = (list) => { const o = []; for (const q of list) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (q[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (q[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(q); } o.pop(); return o; };
      return [...half(pts), ...half(pts.slice().reverse())];
    };
    // how deep a rectangle and a convex outline overlap, in px (0 = apart)
    const depth = (poly, q) => {
      const rect = [[q.l, q.t], [q.r, q.t], [q.r, q.b], [q.l, q.b]]; let least = Infinity;
      const axes = [[1, 0], [0, 1], ...poly.map((a, i) => { const z = poly[(i + 1) % poly.length], dx = z[0] - a[0], dy = z[1] - a[1], n = Math.hypot(dx, dy) || 1; return [-dy / n, dx / n]; })];
      for (const [x, y] of axes) {
        const A = poly.map((a) => a[0] * x + a[1] * y), B = rect.map((a) => a[0] * x + a[1] * y);
        least = Math.min(least, Math.min(Math.max(...A), Math.max(...B)) - Math.max(Math.min(...A), Math.min(...B)));
      }
      return Math.max(0, least);
    };
    const f0 = st.f, keep = cases.map((k) => ({ ...k.st })), hits = {}; let top = Infinity, centre = 0;
    for (let s = 0; live ? window.__go : s <= 10; s++) {
      if (live) { await new Promise((ok) => requestAnimationFrame(ok)); window.__frames++; } else {
        st.f = Math.round(f0) + s / 10;
        cases.forEach((k) => { k.st.hov = 1; });
        S.setTheme(theme);
      }
      for (const k of cases) {
        if (!k.group.visible) continue;
        const o = hull(k);
        for (const [name, q] of Object.entries(text)) { const d = depth(o, q); if (d > (hits[name] || 0.5)) hits[name] = Math.round(d); }
        if (s === 0 && Math.abs(k.group.position.x) < 0.01) { const y = o.map((a) => a[1]); top = Math.min(...y); centre = (Math.max(...y) - top); }
      }
    }
    if (!live) { st.f = f0; cases.forEach((k, i) => Object.assign(k.st, keep[i])); S.setTheme(theme); }
    // and the text against itself, the big WORKS and the window's edges
    const cross = (a, z) => Math.min(a.r, z.r) - Math.max(a.l, z.l) > 1 && Math.min(a.b, z.b) - Math.max(a.t, z.t) > 1;
    // the letters themselves: the line box reaches well above and below them
    const ink = (el) => {
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), g = document.createRange(), c = document.createElement('canvas').getContext('2d');
      const cs = getComputedStyle(el); c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const o = { l: Infinity, r: -Infinity, t: Infinity, b: -Infinity };
      while (w.nextNode()) {
        if (!w.currentNode.data.trim()) continue;
        g.selectNodeContents(w.currentNode); const q = g.getBoundingClientRect(), m = c.measureText(w.currentNode.data), base = q.top + m.fontBoundingBoxAscent;
        o.l = Math.min(o.l, q.left); o.r = Math.max(o.r, q.right); o.t = Math.min(o.t, base - m.actualBoundingBoxAscent); o.b = Math.max(o.b, base + m.actualBoundingBoxDescent);
      }
      return o;
    };
    const T = Object.entries({ ...text, note: ink($('.hero__note')) }), clash = [], works = ink($('.hero__front'));
    T.forEach(([n, q], i) => {
      if (cross(q, works)) clash.push(`${n}/WORKS`);
      if (q.r > innerWidth || q.l < 0) clash.push(`${n}/edge`);
      T.slice(i + 1).forEach(([m, z]) => { if (cross(q, z)) clash.push(`${n}/${m}`); });
    });
    return { hits, clash, two: text.spec.l > text.next.r, caseTop: Math.round(top), caseH: Math.round(centre), frames: live ? window.__frames : undefined };
  }, live);
  const ok = !Object.keys(r.hits).length && !r.clash.length; if (!ok) bad++;
  console.log(`${w}x${h}`.padEnd(10), ok ? 'clear ' : 'COVERS', JSON.stringify(r));
  if (out) await p.screenshot({ path: `${out}/${w}x${h}.png` });
}
console.log(bad ? `${bad} of ${SIZES.length} sizes have an overlap` : `all ${SIZES.length} sizes clear`);
await b.close();
process.exit(bad ? 1 : 0);

// Page effects shared by the panel and the project page: grain, rich text with emphasis,
// marquees with photo pills, kinetic type, cursor parallax and halftone.
import gsap from 'gsap';
import { loadNow } from './lazy.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- grain: a small baked noise tile, laid over the background at low strength ----------
export function grain() {
  // eased: the speckle is now a light dusting, softer still on the paper theme where dark specks read stronger
  const tile = (a0, a1) => {
    const S = 180, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), id = g.createImageData(S, S);
    for (let q = 0; q < id.data.length; q += 4) { const v = Math.random() * 255; id.data[q] = id.data[q + 1] = id.data[q + 2] = v; id.data[q + 3] = a0 + Math.random() * a1; }
    g.putImageData(id, 0, 0);
    return `url(${c.toDataURL('image/png')})`;
  };
  const r = document.documentElement.style;
  r.setProperty('--grain-d', tile(8, 8));
  r.setProperty('--grain-l', tile(5, 6));
}

// ---------- static: a retro film-grain / TV-static layer over the whole site ----------
// Baked once into a small tile, then jumped around with a stepped CSS transform (about 12 fps),
// so it costs the compositor, not the main thread. Scanlines are a fixed gradient; a soft roll
// bar drifts down on strong devices only. Reduced motion keeps a still grain. ?static=0 turns it off.
let staticEl = null;
export function staticOverlay(level = 2) {
  const q = new URLSearchParams(location.search).get('static');
  if (q === '0') return;
  const S = 160, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), id = g.createImageData(S, S);
  for (let i = 0; i < id.data.length; i += 4) {
    const r = Math.random(), v = r < 0.5 ? 0 : 255; // dark and light specks, so it reads on both themes
    id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
    id.data[i + 3] = Math.random() < 0.55 ? 0 : 40 + Math.random() * 150;
  }
  g.putImageData(id, 0, 0);
  const el = document.createElement('div');
  el.className = 'static';
  el.setAttribute('aria-hidden', 'true');
  el.dataset.level = String(level);
  if (reduce || level === 0) el.classList.add('is-still');
  el.innerHTML = '<div class="static__grain"></div><div class="static__lines"></div>' + (level >= 2 && !reduce ? '<div class="static__roll"></div>' : '');
  el.style.setProperty('--static', `url(${c.toDataURL('image/png')})`);
  if (q && +q > 0) el.style.setProperty('--static-k', String(Math.min(3, +q)));
  document.body.appendChild(el);
  staticEl = el;
}
// a short, stronger crackle for big moments (a case opening, the project swipe)
export function staticBurst() {
  if (!staticEl || reduce) return;
  staticEl.classList.remove('is-burst'); void staticEl.offsetWidth; staticEl.classList.add('is-burst');
  clearTimeout(staticBurst.t); staticBurst.t = setTimeout(() => staticEl.classList.remove('is-burst'), 560);
}

// ---------- rich text: *bold* and _accent_ marks, split into words and (optionally) characters.
// Emphasis classes sit on every piece from the first frame, so coloured words never lag behind.
export function richText(el, text, { chars = false, cls = 'c' } = {}) {
  el.setAttribute('aria-label', text.replace(/[*_]/g, ''));
  const out = [];
  let html = '', bold = false, acc = false;
  const tokens = text.split(/(\*|_|\s+)/).filter((t) => t !== '');
  let word = '';
  const flush = () => { if (word) { html += `<span class="w" aria-hidden="true">${word}</span>`; word = ''; } };
  for (const t of tokens) {
    if (t === '*') { bold = !bold; continue; }
    if (t === '_') { acc = !acc; continue; }
    if (/^\s+$/.test(t)) { flush(); html += ' '; continue; }
    const em = `${bold ? ' em-b' : ''}${acc ? ' em-a' : ''}`;
    word += chars ? [...t].map((ch) => `<span class="${cls}${em}">${esc(ch)}</span>`).join('') : `<span class="${em.trim()}">${esc(t)}</span>`;
  }
  flush();
  el.innerHTML = html;
  if (chars) out.push(...el.querySelectorAll('.' + cls));
  return out;
}

// ---------- pixel reveal: a picture appears as a few big blocks and sharpens in four quick steps.
// `host` holds the img (position: relative); a canvas covers it while the steps play, then goes.
export function pixelIn(host, img, steps = [5, 10, 22, 48], ms = 75) {
  const run = ++host._px || (host._px = 1);
  host.querySelectorAll(':scope > canvas.px').forEach((c) => c.remove());
  const cv = document.createElement('canvas'); cv.className = 'px'; host.appendChild(cv);
  host.classList.add('px-on');
  const go = () => {
    if (host._px !== run) return;
    const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const ctx = cv.getContext('2d'), tmp = document.createElement('canvas'), tc = tmp.getContext('2d');
    // cover-fit the picture to the pill, then block it down
    const ir = img.naturalWidth / img.naturalHeight, hr = w / h;
    const sw = ir > hr ? img.naturalHeight * hr : img.naturalWidth, sh = ir > hr ? img.naturalHeight : img.naturalWidth / hr;
    const sx = (img.naturalWidth - sw) / 2, sy = (img.naturalHeight - sh) / 2;
    const draw = (n) => {
      if (host._px !== run) return;
      tmp.width = n; tmp.height = Math.max(1, Math.round(n / hr));
      tc.drawImage(img, sx, sy, sw, sh, 0, 0, tmp.width, tmp.height);
      ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(tmp, 0, 0, cv.width, cv.height);
    };
    steps.forEach((n, k) => setTimeout(() => draw(n), k * ms));
    setTimeout(() => { if (host._px !== run) return; cv.remove(); host.classList.remove('px-on'); }, steps.length * ms);
  };
  loadNow(img).then(() => (img.decode ? img.decode().catch(() => {}) : null)).then(go);
}

// ---------- inline shots: screenshots set between the words of a few paragraphs, each at its own
// ratio. Seeded, so every visit puts the same picture between the same two words. Each paragraph
// gets at least one, the rest go by word count, and within a paragraph they are spread over equal
// stretches of text (never before the first word, never two side by side).
export function sprinkle(paras, shots, seed = 11) {
  let a = seed >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pool = shots.slice();
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const words = paras.map((el) => [...el.querySelectorAll(':scope > .w')]);
  const cap = words.map((w) => Math.max(1, Math.floor((w.length - 1) / 4)));
  const count = paras.map(() => 1);
  const total = words.reduce((s, w) => s + w.length, 0);
  let left = pool.length - paras.length;
  while (left > 0) {
    // the paragraph furthest below its fair share (by word count) and not yet full takes the next one
    let best = -1, gap = -Infinity;
    words.forEach((w, i) => { const g = (w.length / total) * pool.length - count[i]; if (count[i] < cap[i] && g > gap) { gap = g; best = i; } });
    if (best < 0) break;
    count[best]++; left--;
  }
  let n = 0;
  paras.forEach((el, p) => {
    const w = words[p], k = count[p], span = (w.length - 1) / k;
    if (el.hasAttribute('data-plain')) { n += k; return; } // counted in the split, but left without pictures
    for (let j = 0; j < k && n < pool.length; j++, n++) {
      const at = 1 + Math.floor(span * j + span * (0.2 + rnd() * 0.6));
      const s = pool[n];
      const wrap = document.createElement('span');
      wrap.className = 'ip px-on';
      wrap.setAttribute('aria-hidden', 'true');
      wrap.style.cssText = `--ar:${s.rw}/${s.rh};--k:${rnd().toFixed(2)}`;
      wrap.innerHTML = `<img data-src="${esc(s.src)}" alt="" width="${s.rw}" height="${s.rh}" decoding="async">`;
      el.insertBefore(wrap, w[Math.min(at, w.length - 1)]);
      el.insertBefore(document.createTextNode(' '), w[Math.min(at, w.length - 1)]);
    }
  });
}

// ---------- marquee: words mixed with photo pills. Hover eases a word up to bold and warm; its
// neighbours slide aside to keep their distance. Width never changes in layout (the painted copy
// is an overlay whose weight animates, and the shift is a transform), so the loop never jumps.
export function createMarquee(el, items, { speed = 0.045, dir = -1, velocity = () => 0 } = {}) {
  const one = items.map((it) => it.src
    ? `<span class="mq__pill"><img data-src="${esc(it.src)}" alt="" decoding="async"></span>`
    : `<span class="mq__word"><span class="mq__r">${esc(it.text)}</span><span class="mq__b" aria-hidden="true">${esc(it.text)}</span></span>`).join('<span class="mq__sep" aria-hidden="true">✳</span>');
  el.innerHTML = `<div class="mq__track">${one}<span class="mq__sep" aria-hidden="true">✳</span>${one}<span class="mq__sep" aria-hidden="true">✳</span></div>`;
  const track = el.firstElementChild;
  const kids = [...track.children];
  let x = 0, boost = 0, alive = true, seen = false, half = 0;
  // measure once (and again on resize or when a pill's photo arrives), never inside the frame
  const measure = () => { half = track.scrollWidth / 2; };
  measure(); addEventListener('resize', measure);
  track.querySelectorAll('img').forEach((im) => im.addEventListener('load', measure, { once: true }));
  // idle while off screen (or while its panel is closed)
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !half) measure(); }).observe(el);
  const tick = (t, dt) => {
    if (!alive) return;
    if (!el.isConnected) { alive = false; gsap.ticker.remove(tick); return; }
    if (!seen || !half) return;
    boost += (Math.min(Math.abs(velocity()), 40) * 0.08 - boost) * 0.08;
    if (!reduce) x += dir * (speed + boost * 0.02) * dt;
    if (-x >= half) x += half; if (x > 0) x -= half;
    track.style.transform = `translate3d(${x}px,0,0)`;
  };
  gsap.ticker.add(tick);
  // the bold width is read from a throwaway probe (the overlay itself is mid-transition), once per
  // word, and forgotten when the size or fonts change
  const boldW = new WeakMap();
  const forget = () => kids.forEach((k) => boldW.delete(k));
  addEventListener('resize', forget); document.fonts?.addEventListener?.('loadingdone', forget);
  const bold = (k) => {
    let w = boldW.get(k);
    if (w == null) {
      const p = document.createElement('span');
      p.className = 'mq__probe'; p.textContent = k.querySelector('.mq__r').textContent;
      k.append(p); w = p.offsetWidth; p.remove(); boldW.set(k, w);
    }
    return w;
  };
  if (fine) kids.forEach((k, i) => {
    if (!k.classList.contains('mq__word')) return;
    k.addEventListener('mouseenter', () => {
      const r = k.querySelector('.mq__r').offsetWidth, b = bold(k);
      const push = Math.max(0, (b - r) / 2) + 14;
      k.classList.add('is-on');
      kids.forEach((o, j) => { if (j !== i) o.style.transform = `translateX(${j < i ? -push : push}px)`; });
    });
    k.addEventListener('mouseleave', () => { k.classList.remove('is-on'); kids.forEach((o) => { o.style.transform = ''; }); });
  });
  return { destroy() { alive = false; gsap.ticker.remove(tick); } };
}

// ---------- kinetic type: each letter swells in weight and width as the mouse comes near,
// and settles back when it leaves. Reacts to the mouse only, never to scroll.
export function kinetic(el) {
  if (!fine || reduce) return;
  const text = el.textContent;
  el.setAttribute('aria-label', text);
  el.innerHTML = [...text].map((ch) => (ch === ' ' ? ' ' : `<span class="kt" aria-hidden="true">${esc(ch)}</span>`)).join('');
  const cs = [...el.querySelectorAll('.kt')];
  const vals = cs.map(() => ({ w: 0 }));
  let mx = -1e4, my = -1e4, raf = 0;
  const draw = () => {
    raf = 0; let moving = false;
    const rs = cs.map((c) => c.getBoundingClientRect());
    cs.forEach((c, i) => {
      const r = rs[i], d = Math.hypot(r.left + r.width / 2 - mx, r.top + r.height / 2 - my);
      const target = Math.max(0, 1 - d / 130), v = vals[i];
      v.w += (target - v.w) * 0.2; if (Math.abs(target - v.w) > 0.003) moving = true;
      c.style.fontVariationSettings = `'wght' ${(400 + v.w * 300).toFixed(0)}, 'wdth' ${(100 - v.w * 22).toFixed(1)}`;
    });
    if (moving) raf = requestAnimationFrame(draw);
  };
  let seen = false; // letters off screen neither measure nor redraw themselves
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(el);
  addEventListener('pointermove', (e) => { if (!seen) return; mx = e.clientX; my = e.clientY; if (!raf) raf = requestAnimationFrame(draw); }, { passive: true });
  document.addEventListener('pointerleave', () => { mx = my = -1e4; if (!raf) raf = requestAnimationFrame(draw); });
}

// ---------- cursor parallax: [data-depth] elements drift a few pixels against the pointer ----------
export function mouseParallax(root) {
  if (!fine || reduce) return;
  const qt = new WeakMap();   // elements can come and go (the project page re-renders), so look them up live
  const get = (el) => { let o = qt.get(el); if (!o) { o = { x: gsap.quickTo(el, 'x', { duration: 0.9, ease: 'power3.out' }), y: gsap.quickTo(el, 'y', { duration: 0.9, ease: 'power3.out' }) }; qt.set(el, o); } return o; };
  // once per frame, and only what is on screen: a mouse can report several moves a frame
  const near = new WeakMap(), io = new IntersectionObserver((es) => es.forEach((e) => near.set(e.target, e.isIntersecting)), { rootMargin: '100px' });
  let mx = 0, my = 0, raf = 0;
  const move = () => {
    raf = 0; const nx = mx / innerWidth - 0.5, ny = my / innerHeight - 0.5;
    root.querySelectorAll('[data-depth]').forEach((el) => {
      if (!near.has(el)) { near.set(el, true); io.observe(el); }
      if (!near.get(el)) return;
      const d = +el.dataset.depth, o = get(el); o.x(-nx * d); o.y(-ny * d);
    });
  };
  root.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; raf ||= requestAnimationFrame(move); }, { passive: true });
}

// ---------- fps: a small frames-per-second reading in the bottom-right corner ----------
// One rAF loop keeps an exponential average of frame times (so one slow frame doesn't spike it)
// and writes the text only twice a second. Blends by difference, so it reads on both themes.
// Pauses while the tab is hidden; ?fps=0 turns it off.
export function fpsCounter() {
  if (new URLSearchParams(location.search).get('fps') === '0') return;
  const el = document.createElement('div');
  el.className = 'fps';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<span class="fps__n">--</span> FPS';
  document.body.append(el);
  const n = el.firstChild;
  let last = 0, avg = 1000 / 60, shown = '', next = 0, raf = 0;
  const tick = (t) => {
    if (last) { const dt = Math.min(t - last, 1000); avg += (dt - avg) * 0.08; }
    last = t;
    if (t >= next) {
      next = t + 500;
      const v = String(Math.round(1000 / avg));
      if (v !== shown) { shown = v; n.textContent = v; }
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) { last = 0; raf = requestAnimationFrame(tick); }
  });
}

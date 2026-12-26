// Annotations: pencil scribbles round a hovered case, plus leader lines on the focused case from points on the
// case (number, sticker, disc, spine) to labels. Lines follow the case every frame; they draw in
// once the shelf settles and pull back when it moves.
import gsap from 'gsap';

const NS = 'http://www.w3.org/2000/svg';
const GLYPHS = '!<>-_\\/[]{}—=+*^?#01';

export function scrambleTo(el, text, delay = 0) {
  const len = text.length; let f = 0;
  clearInterval(el._scr);
  el.textContent = '';
  setTimeout(() => {
    clearInterval(el._scr);
    el._scr = setInterval(() => {
      f++;
      el.textContent = [...text].map((ch, i) => (ch === ' ' || i < f / 1.5 ? ch : i < f ? GLYPHS[(Math.random() * GLYPHS.length) | 0] : '')).join('');
      if (f / 1.5 >= len) { clearInterval(el._scr); el.textContent = text; }
    }, 26);
  }, delay);
}

// a loose, hand-drawn loop around a box: a bit more than one turn, wobbly radius, drifting centre
export function scribblePath(cx, cy, rx, ry, seed = 1, turns0 = 1.12) {
  const rnd = (k) => { const x = Math.sin(seed * 91.7 + k * 12.9898) * 43758.5453; return x - Math.floor(x); };
  const turns = turns0 + rnd(1) * 0.12, steps = Math.round(56 * turns0), start = -2.3 + rnd(2) * 0.6;
  const pts = [];
  for (let s = 0; s <= steps; s++) {
    const t = s / steps, a = start + t * turns * Math.PI * 2;
    const wob = 1 + 0.035 * Math.sin(a * 3 + seed) + 0.02 * Math.sin(a * 7 + seed * 2) + (t - 0.5) * 0.07;
    pts.push([cx + Math.cos(a) * rx * wob + t * rx * 0.04, cy + Math.sin(a) * ry * wob - t * ry * 0.03]);
  }
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let k = 1; k < pts.length - 1; k++) {
    const mx = (pts[k][0] + pts[k + 1][0]) / 2, my = (pts[k][1] + pts[k + 1][1]) / 2;
    d += ` Q${pts[k][0].toFixed(1)} ${pts[k][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  return d;
}

// a pencil line that hugs a polygon (the case's outline on screen): it runs round the outline a bit
// more than once, standing off by a few pixels that wander, with the corners slightly rounded
export function contourPath(poly, pad = 10, seed = 1, turns = 1.25) {
  const rnd = (k) => { const x = Math.sin(seed * 91.7 + k * 12.9898) * 43758.5453; return x - Math.floor(x); };
  const n = poly.length; if (n < 3) return '';
  let cx = 0, cy = 0; poly.forEach(([x, y]) => { cx += x; cy += y; }); cx /= n; cy /= n;
  // push each vertex out from the centre by pad, then round corners (two Chaikin passes)
  let pts = poly.map(([x, y]) => { const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1; return [x + dx / l * pad, y + dy / l * pad]; });
  for (let it = 0; it < 2; it++) { const q = []; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; q.push([a[0] * 0.8 + b[0] * 0.2, a[1] * 0.8 + b[1] * 0.2], [a[0] * 0.2 + b[0] * 0.8, a[1] * 0.2 + b[1] * 0.8]); }); pts = q; }
  const seg = []; let per = 0;
  pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); seg.push([a, b, l]); per += l; });
  const at = (u) => { let d = (((u % 1) + 1) % 1) * per; for (const [a, b, l] of seg) { if (d <= l) { const t = d / (l || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; } d -= l; } return seg[0][0]; };
  const steps = Math.round(90 * turns), start = rnd(1);
  const out = [];
  for (let k = 0; k <= steps; k++) {
    const t = k / steps, u = start + t * turns, [x, y] = at(u);
    const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1;
    const off = pad * (0.35 * Math.sin(u * 17 + seed) + 0.25 * Math.sin(u * 41 + seed * 2) + (t - 0.5) * 0.9);
    out.push([x + dx / l * off, y + dy / l * off]);
  }
  let d = `M${out[0][0].toFixed(1)} ${out[0][1].toFixed(1)}`;
  for (let k = 1; k < out.length - 1; k++) {
    const mx = (out[k][0] + out[k + 1][0]) / 2, my = (out[k][1] + out[k + 1][1]) / 2;
    d += ` Q${out[k][0].toFixed(1)} ${out[k][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  return d;
}

// pencil loop that traces any convex outline (the case with its lid at any swing): straight edges, sharp
// corners, a slight hand wobble, a little past one full turn. Everything here is a smooth function of
// the outline, so as the lid swings and corners come and go the line glides with it and never jumps:
// the start sits where a fixed ray from the area centroid meets the outline, and the wobble runs on
// distance travelled, not on point or corner counts.
export function outlinePath(poly, pad = 8, seed = 1, turns = 1.12) {
  const rnd = (k) => { const x = Math.sin(seed * 91.7 + k * 12.9898) * 43758.5453; return x - Math.floor(x); };
  const n = poly.length; if (n < 3) return '';
  // signed area and area centroid (continuous as vertices appear, unlike the vertex average)
  let A = 0, cx = 0, cy = 0;
  for (let i = 0; i < n; i++) { const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % n], c = x0 * y1 - x1 * y0; A += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c; }
  if (Math.abs(A) < 1e-6) return '';
  cx /= 3 * A; cy /= 3 * A; const sg = A > 0 ? 1 : -1;
  // offset each edge outward by pad, then meet neighbouring edges so the corners stay sharp
  const lines = poly.map((a, i) => { const b = poly[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const nx = sg * dy / l, ny = -sg * dx / l; return [[a[0] + nx * pad, a[1] + ny * pad], [dx, dy], [nx, ny]]; });
  const pts = lines.map((L, i) => { const P = lines[(i + n - 1) % n], [p, r] = P, [q, s2] = L;
    const den = r[0] * s2[1] - r[1] * s2[0];
    if (Math.abs(den) < 1e-6 * Math.hypot(...r) * Math.hypot(...s2) + 1e-9) return q;
    const t = ((q[0] - p[0]) * s2[1] - (q[1] - p[1]) * s2[0]) / den; return [p[0] + r[0] * t, p[1] + r[1] * t]; });
  const edges = []; let per = 0;
  pts.forEach((a, i) => { const b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); edges.push({ a, b, l, s: per, nx: lines[i][2][0], ny: lines[i][2][1] }); per += l; });
  if (per < 1) return '';
  // start: where a ray from the centroid, at an angle picked by the seed, crosses the outline
  const ang = rnd(1) * Math.PI * 2, rx = Math.cos(ang), ry = Math.sin(ang);
  let s0 = 0;
  for (const e of edges) {
    const ex = e.b[0] - e.a[0], ey = e.b[1] - e.a[1], den = rx * ey - ry * ex; if (Math.abs(den) < 1e-9) continue;
    const t = ((e.a[0] - cx) * ry - (e.a[1] - cy) * rx) / den, u = ((e.a[0] - cx) * ey - (e.a[1] - cy) * ex) / den;
    if (t >= 0 && t <= 1 && u > 0) { s0 = e.s + t * e.l; break; }
  }
  const total = per * turns, step = 14, out = [];
  const emit = (e, d, g) => { const t = e.l ? d / e.l : 0, k = g / step;
    const off = pad * (0.18 * Math.sin(k * 0.37 + seed) + 0.1 * Math.sin(k * 1.3 + seed * 2) + (g / total - 0.5) * 0.7);
    out.push([e.a[0] + (e.b[0] - e.a[0]) * t + e.nx * off, e.a[1] + (e.b[1] - e.a[1]) * t + e.ny * off]); };
  // walk the outline from s0: evenly spaced points along each edge, plus both ends of every edge
  let ei = edges.findIndex((e) => s0 >= e.s && s0 <= e.s + e.l); if (ei < 0) ei = 0;
  let d = s0 - edges[ei].s, g = 0;
  while (g < total) {
    const e = edges[ei % n], left = Math.min(e.l - d, total - g);
    emit(e, d, g);
    const m = Math.max(1, Math.round(left / step));
    for (let j = 1; j <= m; j++) emit(e, d + left * j / m, g + left * j / m);
    g += left; d = 0; ei++;
  }
  return 'M' + out.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L');
}

export function createCallouts({ root, shelf, items, tiers, avoidEl, specEl }) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'callouts__svg'); svg.setAttribute('aria-hidden', 'true');
  root.appendChild(svg);
  // pencil scribbles only while the mouse is on a case: a thin light line and a thick warm one that
  // hug the case's outline, follow it as it moves, and "boil" like stop-motion pencil (three takes, ~8 a second)
  const mkLoop = (cls) => { const el = document.createElementNS(NS, 'path'); el.setAttribute('class', cls); el.setAttribute('pathLength', '1'); svg.appendChild(el); return el; };
  const loop = mkLoop('callouts__loop'), loop2 = mkLoop('callouts__loop callouts__loop--b');
  let boilT = null, boilK = 0, hovI = -1, hovOn = false;
  function drawHover() {
    if (hovI < 0) return;
    const A = shelf.anchors(hovI); const shape = A?.outline || A?.front; if (!shape) return;
    const k = boilK % 3, j = (n) => Math.sin(hovI * 5.3 + k * 2.1 + n) * 1.4;
    const shift = (dx, dy) => shape.map(([x, y]) => [x + dx, y + dy]);
    loop.setAttribute('d', outlinePath(shift(j(1), j(2)), 6, hovI * 2.3 + 5 + k * 0.37, 1.14));
    loop2.setAttribute('d', outlinePath(shift(j(3), j(4)), 12, hovI * 3.1 + 11 + k * 0.53, 1.06));
  }
  function hover(i) {
    if (i === hovI && hovOn) return;
    if (hovOn) { gsap.to([loop, loop2], { strokeDashoffset: -1, duration: 0.4, ease: 'power2.in', overwrite: true }); hovOn = false; }
    clearInterval(boilT); boilT = null;
    if (i < 0) { gsap.delayedCall(0.42, () => { if (!hovOn) hovI = -1; }); return; }
    hovI = i; hovOn = true; drawHover();
    gsap.fromTo(loop, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.7, ease: 'power2.out', overwrite: true });
    gsap.fromTo(loop2, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.6, ease: 'power2.out', delay: 0.15, overwrite: true });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) boilT = setInterval(() => { boilK++; }, 125);
  }

  const SPECS = [
    { key: 'sticker', side: 1, place: (r) => [r.r + 0.2 * r.w, r.t - r.h * 0.04], text: (c) => ['Live site ↗', (c.url || '').replace(/^https?:\/\//, '').replace(/\/$/, '')] },
    { key: 'disc', side: 1, place: (r) => [r.r + 0.26 * r.w, r.b - r.h * 0.3], text: (c) => ['Disc', `${c.shots.length} screenshots inside`] },
    { key: 'spine', side: -1, place: (r) => [r.l - 0.34 * r.w, r.b + r.h * 0.04], text: (c) => ['Spine', c.kind] },
  ];
  const calls = SPECS.map((s) => {
    const path = document.createElementNS(NS, 'path'); path.setAttribute('class', 'callouts__line'); path.setAttribute('pathLength', '1'); svg.appendChild(path);
    const dot = document.createElementNS(NS, 'circle'); dot.setAttribute('r', '3.5'); dot.setAttribute('class', 'callouts__dot'); svg.appendChild(dot);
    const ring = document.createElementNS(NS, 'circle'); ring.setAttribute('r', '9'); ring.setAttribute('class', 'callouts__ring'); svg.appendChild(ring);
    const label = document.createElement('div'); label.className = 'callouts__label';
    label.innerHTML = '<b></b><span></span>';
    root.appendChild(label);
    return { ...s, path, dot, ring, label, a: { draw: 0, dot: 0 } };
  });

  let shown = -1, showing = false, mobile = false, token = 0;
  const geom = { w: 0, h: 0, avoid: null, sp: null };
  // sizes on the page, read once when the labels go up (and again after a resize): layout() runs on every
  // drawn frame, and reading them there made the browser redo its layout three times a frame
  function measure() {
    const rr = root.getBoundingClientRect(), fr = avoidEl?.getBoundingClientRect(), sr = specEl?.getBoundingClientRect();
    const W = root.clientWidth, H = root.clientHeight;
    geom.avoid = fr ? { r: fr.right - rr.left, t: fr.top - rr.top } : null;
    geom.sp = sr && fr && sr.left > fr.right ? { l: sr.left - rr.left, r: sr.right - rr.left, t: sr.top - rr.top } : null;
    calls.forEach((c) => { c.lw = c.label.offsetWidth || 150; c.lh = c.label.offsetHeight; });
    if (W !== geom.w || H !== geom.h) { geom.w = W; geom.h = H; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); }
  }

  function active() { return calls.filter((c) => !mobile || c.key === 'disc'); }

  function layout() {
    if (shown < 0) return;
    const A = shelf.anchors(shown); if (!A) return;
    const r = A.rect, { w: W, h: Hh, avoid, sp } = geom;
    for (const c of calls) {
      if (mobile && c.key !== 'disc') { c.label.style.visibility = 'hidden'; c.path.style.visibility = c.dot.style.visibility = c.ring.style.visibility = 'hidden'; continue; }
      c.label.style.visibility = c.path.style.visibility = c.dot.style.visibility = c.ring.style.visibility = '';
      const p = A[c.key];
      let [lx, ly] = c.place(r);
      if (mobile) { lx = W - 14 - (c.lw || 160); ly = r.t - 22; }
      const lw = c.lw;
      if (c.side < 0 && !mobile) lx -= lw;
      lx = Math.max(14, Math.min(W - 14 - lw, lx));
      // keep clear of the spec sheet and controls in the corner
      if (!mobile && avoid && lx < avoid.r + 20 && ly > avoid.t - 12) lx = avoid.r + 28;
      // the spec sheet may stand on its own beside the controls: lift a label that would land on it
      if (!mobile && sp && lx < sp.r + 20 && lx + lw > sp.l - 20 && ly > sp.t - 12) ly = sp.t - 18;
      ly = Math.max(70, Math.min(Hh - 24, ly));
      c.label.style.transform = `translate3d(${lx.toFixed(1)}px, ${(ly - c.lh - 6).toFixed(1)}px, 0)`;
      // leader: from the anchor to the near end of the underline, then under the label
      const nearX = p.x < lx ? lx : lx + lw, farX = p.x < lx ? lx + lw : lx;
      c.path.setAttribute('d', `M${p.x.toFixed(1)} ${p.y.toFixed(1)} L${nearX.toFixed(1)} ${ly.toFixed(1)} L${farX.toFixed(1)} ${ly.toFixed(1)}`);
      c.dot.setAttribute('cx', p.x.toFixed(1)); c.dot.setAttribute('cy', p.y.toFixed(1));
      c.ring.setAttribute('cx', p.x.toFixed(1)); c.ring.setAttribute('cy', p.y.toFixed(1));
    }
  }
  shelf.onFrame(() => { if (showing) layout(); if (hovI >= 0) drawHover(); });

  function show(i) {
    token++;
    mobile = root.clientWidth < 760;
    shown = i; showing = true;
    const c = items[i];
    calls.forEach((k) => {
      const [a, b] = k.text(c, i, items.length);
      k.label.querySelector('b').textContent = a;
      k.label.querySelector('span').textContent = b;
    });
    measure();
    layout();
    const tl = gsap.timeline();
    active().forEach((k, n) => {
      const at = 0.15 + n * 0.12;
      tl.fromTo(k.dot, { scale: 0, transformOrigin: 'center', transformBox: 'fill-box' }, { scale: 1, duration: 0.4, ease: 'back.out(3)' }, at)
        .fromTo(k.ring, { scale: 0.2, opacity: 0.9, transformOrigin: 'center', transformBox: 'fill-box' }, { scale: 1.8, opacity: 0, duration: 0.9, ease: 'expo.out' }, at)
        .fromTo(k.path, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.7, ease: 'power3.inOut' }, at + 0.05)
        .fromTo(k.label, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 }, at + 0.35)
        .add(() => { const [a, b] = k.text(c, i, items.length); scrambleTo(k.label.querySelector('b'), a); scrambleTo(k.label.querySelector('span'), b, 80); }, at + 0.35);
    });
  }

  function hide(fast = false) {
    if (!showing) return;
    const d = fast ? 0.18 : 0.35;
    calls.forEach((k) => {
      gsap.to(k.path, { strokeDashoffset: 1, duration: d, ease: 'power2.in' });
      gsap.to(k.dot, { scale: 0, duration: d * 0.8 });
      gsap.to(k.label, { autoAlpha: 0, duration: d * 0.7 });
    });
    const my = ++token;
    gsap.delayedCall(d + 0.2, () => { if (my === token) showing = false; });
  }

  calls.forEach((k) => gsap.set(k.label, { autoAlpha: 0 }));
  gsap.set([loop, loop2, ...calls.map((k) => k.path)], { strokeDasharray: 1, strokeDashoffset: 1 });
  return { show, hide, layout, hover };
}

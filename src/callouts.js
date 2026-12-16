// Annotations around the focused case: a hand-drawn loop, plus leader lines from points on the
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

export function createCallouts({ root, shelf, items, tiers, avoidEl }) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'callouts__svg'); svg.setAttribute('aria-hidden', 'true');
  root.appendChild(svg);
  // two pencil loops around the front case: a thin light one and a thick warm one.
  // Both "boil" like stop-motion pencil: the line is redrawn from one of three takes about 8 times a second.
  const mkLoop = (cls) => { const el = document.createElementNS(NS, 'path'); el.setAttribute('class', cls); el.setAttribute('pathLength', '1'); svg.appendChild(el); return el; };
  const loop = mkLoop('callouts__loop'), loop2 = mkLoop('callouts__loop callouts__loop--b');
  // a third, quicker pencil loop for whichever case is under the mouse: about two loose turns
  const hloop = mkLoop('callouts__loop callouts__loop--h');
  let loopBox = null, boilT = null, boilK = 0, hovI = -1, hovOn = false;
  function drawHover() {
    if (hovI < 0) return;
    const A = shelf.anchors(hovI); if (!A) return;
    const r = A.rect, k = boilK % 3, j = (n) => Math.sin(hovI * 5.3 + k * 2.1 + n) * 1.8;
    hloop.setAttribute('d', scribblePath(r.cx + j(1), r.cy + j(2), r.w * 0.6, r.h * 0.57, hovI * 2.3 + 5 + k * 0.37, 1.9));
  }
  function drawLoops() {
    if (!loopBox) return;
    const { cx, cy, w, h, seed } = loopBox, k = boilK % 3, j = (n) => Math.sin(seed * 7.1 + k * 2.3 + n) * 2.2;
    loop.setAttribute('d', scribblePath(cx + j(1), cy + j(2), w * 0.64, h * 0.6, seed + k * 0.41));
    loop2.setAttribute('d', scribblePath(cx + w * 0.015 + j(3), cy - h * 0.01 + j(4), w * 0.7, h * 0.655, seed * 3.7 + 11 + k * 0.53));
  }
  function boil(on) {
    clearInterval(boilT); boilT = null;
    if (on && !matchMedia('(prefers-reduced-motion: reduce)').matches) boilT = setInterval(() => { boilK++; drawLoops(); }, 125);
  }
  // hover: the loop scribbles itself around the case, boils while the mouse stays, and is wiped off after
  let hovBoil = null;
  function hover(i) {
    if (i === shown && showing) i = -1; // the front case already has its loops
    if (i === hovI) return;
    if (hovOn) { gsap.to(hloop, { strokeDashoffset: -1, duration: 0.45, ease: 'power2.in', overwrite: true }); hovOn = false; }
    clearInterval(hovBoil);
    if (i < 0) { gsap.delayedCall(0.46, () => { if (!hovOn) hovI = -1; }); return; }
    hovI = i; hovOn = true; drawHover();
    gsap.fromTo(hloop, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.75, ease: 'power2.out', overwrite: true });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) hovBoil = setInterval(() => { if (!boilT) boilK++; }, 125);
  }

  const SPECS = [
    { key: 'num', side: -1, place: (r) => [r.l - 0.3 * r.w, r.t + r.h * 0.34], text: (c, i, n) => [`Nº ${String(i + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`, tiers[c.tier]] },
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
  const geom = { w: 0, h: 0 };

  function active() { return calls.filter((c) => !mobile || c.key === 'num' || c.key === 'disc'); }

  function layout() {
    if (shown < 0) return;
    const A = shelf.anchors(shown); if (!A) return;
    const r = A.rect, W = root.clientWidth, Hh = root.clientHeight;
    const fr = avoidEl?.getBoundingClientRect(), rr = root.getBoundingClientRect();
    const avoid = fr ? { r: fr.right - rr.left, t: fr.top - rr.top } : null;
    if (W !== geom.w || Hh !== geom.h) { geom.w = W; geom.h = Hh; svg.setAttribute('viewBox', `0 0 ${W} ${Hh}`); }
    for (const c of calls) {
      if (mobile && c.key !== 'num' && c.key !== 'disc') { c.label.style.visibility = 'hidden'; c.path.style.visibility = c.dot.style.visibility = c.ring.style.visibility = 'hidden'; continue; }
      c.label.style.visibility = c.path.style.visibility = c.dot.style.visibility = c.ring.style.visibility = '';
      const p = A[c.key];
      let [lx, ly] = c.place(r);
      if (mobile) { lx = c.key === 'num' ? 14 : W - 14 - (c.lw || 160); ly = r.t - 22; }
      const lw = c.lw || (c.lw = c.label.offsetWidth || 150);
      if (c.side < 0 && !mobile) lx -= lw;
      lx = Math.max(14, Math.min(W - 14 - lw, lx));
      // keep clear of the spec sheet and controls in the corner
      if (!mobile && avoid && lx < avoid.r + 20 && ly > avoid.t - 12) lx = avoid.r + 28;
      ly = Math.max(70, Math.min(Hh - 24, ly));
      c.label.style.transform = `translate3d(${lx.toFixed(1)}px, ${(ly - c.label.offsetHeight - 6).toFixed(1)}px, 0)`;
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
    if (i === hovI) hover(-1);
    mobile = root.clientWidth < 760;
    shown = i; showing = true;
    const c = items[i];
    calls.forEach((k) => { k.lw = 0; });
    calls.forEach((k) => {
      const [a, b] = k.text(c, i, items.length);
      k.label.querySelector('b').textContent = a;
      k.label.querySelector('span').textContent = b;
    });
    layout();
    const A = shelf.anchors(i);
    if (A) {
      const r = A.rect;
      loopBox = { cx: r.cx + r.w * 0.02, cy: r.cy, w: r.w, h: r.h, seed: i + 1 };
      drawLoops(); boil(true);
    }
    const tl = gsap.timeline();
    tl.fromTo(loop, { strokeDashoffset: 1, opacity: 1 }, { strokeDashoffset: 0, duration: 1.1, ease: 'power2.inOut' }, 0)
      .fromTo(loop2, { strokeDashoffset: 1, opacity: 1 }, { strokeDashoffset: 0, duration: 0.95, ease: 'power2.inOut' }, 0.3);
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
    gsap.to([loop, loop2], { strokeDashoffset: -1, duration: d + 0.15, ease: 'power2.in', stagger: 0.06 });
    gsap.delayedCall(d + 0.3, () => { if (!showing) boil(false); });
    calls.forEach((k) => {
      gsap.to(k.path, { strokeDashoffset: 1, duration: d, ease: 'power2.in' });
      gsap.to(k.dot, { scale: 0, duration: d * 0.8 });
      gsap.to(k.label, { autoAlpha: 0, duration: d * 0.7 });
    });
    const my = ++token;
    gsap.delayedCall(d + 0.2, () => { if (my === token) showing = false; });
  }

  calls.forEach((k) => gsap.set(k.label, { autoAlpha: 0 }));
  gsap.set([loop, loop2, hloop, ...calls.map((k) => k.path)], { strokeDasharray: 1, strokeDashoffset: 1 });
  return { show, hide, layout, hover };
}

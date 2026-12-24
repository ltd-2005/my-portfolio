// Floating objects beside the sections and paragraphs: empty CD cases, discs, a speaker, USB sticks,
// cassettes, headphones (models in floater-models.js). Each pops in as the page scrolls to it, then
// bobs and turns a little.
//
// They never sit on text or pictures: place() looks for free paper near the spot each one asks for,
// makes it smaller if the gap is tight, and leaves it out when there is no room.
//
// What keeps scrolling smooth:
//  - one fixed canvas and one renderer; geometry is built once per kind and materials are shared
//  - positions are measured when the layout changes, never per frame; a frame reads a cached scroll offset
//  - objects off screen are not drawn, and with none on screen the draw loop stops until the next scroll
//  - nothing is drawn under an open project or in a hidden tab
//  - models are built and shaders compiled one at a time in idle moments, before they are needed
//  - sustained long frames lower the pixel ratio, as on the shelf
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { buildModel, createMaterials } from './floater-models.js';

// sel: the section; at: how far down it (0 to 1); x: where across the page (0 to 1); size: diameter in
// px on a desktop; depth: how much faster (over 1) or slower than the page it moves; pose: resting turn
const PLACES = [
  { kind: 'disc',       sel: '.statement',  at: 0.06, x: 0.86, size: 230, tone: 'cream',  depth: 1.06, pose: [-0.35, -0.5, 0.1] },
  { kind: 'speaker',    sel: '.statement',  at: 0.86, x: 0.8,  size: 270, tone: 'orange', depth: 0.95, pose: [0.16, -0.5, 0.08] },
  { kind: 'usb',        sel: '.about',      at: 0.2,  x: 0.6,  size: 180, tone: 'blue',   depth: 1.05, pose: [0.15, 0.5, -0.6] },
  { kind: 'open',       sel: '.about',      at: 0.62, x: 0.16, size: 300, tone: 'black',  depth: 0.96, pose: [0.3, 0.32, 0.1] },
  { kind: 'cassette',   sel: '#work',       at: 0.07, x: 0.78, size: 230, tone: 'sage',   depth: 1.05, pose: [-0.2, -0.45, 0.16] },
  { kind: 'disc',       sel: '#work',       at: 0.36, x: 0.15, size: 150, tone: 'blue',   depth: 0.96, pose: [0.3, 0.6, 0] },
  { kind: 'usb',        sel: '#work',       at: 0.55, x: 0.8,  size: 150, tone: 'orange', depth: 1.05, pose: [0.15, -0.5, 0.5] },
  { kind: 'headphones', sel: '#gallery',    at: 0.03, x: 0.72, size: 230, tone: 'cream',  depth: 1.05, pose: [0.2, 0.55, 0.12] },
  { kind: 'shut',       sel: '#gallery',    at: 0.33, x: 0.16, size: 230, tone: 'blue',   depth: 0.95, pose: [0.2, 0.45, -0.18] },
  { kind: 'speaker',    sel: '#gallery',    at: 0.64, x: 0.62, size: 230, tone: 'sage',   depth: 1.05, pose: [0.16, 0.5, -0.08] },
  { kind: 'disc',       sel: '#gallery',    at: 0.88, x: 0.12, size: 220, tone: 'orange', depth: 0.95, pose: [-0.3, 0.55, 0] },
  { kind: 'open',       sel: '.principles', at: 0.2,  x: 0.76, size: 300, tone: 'orange', depth: 1.05, pose: [0.28, 0.3, -0.08] },
  { kind: 'cassette',   sel: '.principles', at: 0.7,  x: 0.86, size: 190, tone: 'blue',   depth: 0.95, pose: [0.25, -0.5, -0.15] },
  { kind: 'headphones', sel: '#contact',    at: 0.12, x: 0.84, size: 230, tone: 'orange', depth: 1.04, pose: [0.2, -0.5, -0.12] },
  { kind: 'usb',        sel: '#contact',    at: 0.9,  x: 0.62, size: 170, tone: 'black',  depth: 0.96, pose: [0.15, 0.45, -0.9] },
];
// full-screen scroll scenes keep their stage to themselves
const KEEP_OUT = '#shelf, .fly, .steps, .cardzone, .mq';
const BOB = 9, FOV = 30;
const nextIdle = () => new Promise((r) => ('requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 400 }) : setTimeout(r, 60)));

export async function createFloaters({ tier, theme = 'light', paused = () => false, reduce = false }) {
  const page = document.getElementById('page');
  const canvas = document.createElement('canvas');
  canvas.className = 'floaters'; canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 10, 6000);
  // the shelf's light: a warm key behind and to the left, a cool rim from the right, a soft fill in front
  const key = new THREE.DirectionalLight(0xffd9ae, 2.6); key.position.set(-4, 5, -2.5);
  const rim = new THREE.DirectionalLight(0x9fb6f0, 1.3); rim.position.set(4, 1.5, -2);
  const fill = new THREE.DirectionalLight(0xfff1e0, 1.7); fill.position.set(-2.5, 3, 7);
  scene.add(key, rim, fill);
  const mats = createMaterials();

  const list = PLACES.map((p, i) => {
    const group = new THREE.Group(); group.visible = false; scene.add(group);
    return { ...p, group, x0: p.x, appear: 0, shown: false, ok: false, px: 0, docY: 0, d: 0, seed: i * 2.4, rate: 0.42 + (i % 5) * 0.05 };
  });

  // ---------- placing ----------
  let vw = 0, vh = 0, pageEnd = Infinity, dpr = Math.min(tier.dpr, 1.5);
  // boxes nothing may float over, in page coordinates
  function obstacles() {
    const out = [], sy = scrollY, add = (r, px = 0, py = 0) => { if (r.width > 1 && r.height > 1) out.push([r.left - px, r.top + sy - py, r.right + px, r.bottom + sy + py]); };
    document.querySelectorAll(KEEP_OUT).forEach((el) => add(el.getBoundingClientRect(), vw));
    // gallery cards: untransformed boxes (they rise in on scroll), with room to open up on hover
    page.querySelectorAll('.gal__item').forEach((el) => {
      let x = 0, y = 0; for (let e = el; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
      out.push([x - el.offsetWidth * 0.06, y - 24, x + el.offsetWidth * 1.06, y + el.offsetHeight]);
    });
    const range = document.createRange(), seen = new Set();
    const walk = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement;
      if (!n.data.trim() || el.closest(`${KEEP_OUT}, .gal__item, .sr`)) continue;
      // letters that slide up from behind a mask: the mask's box is where they end up
      const box = el.closest('.m, .w, .wr__name');
      if (box) { if (!seen.has(box)) { seen.add(box); add(box.getBoundingClientRect(), box.classList.contains('wr__name') ? 80 : 0); } continue; }
      range.selectNodeContents(n); for (const r of range.getClientRects()) add(r);
    }
    page.querySelectorAll('.ip').forEach((el) => add(el.getBoundingClientRect()));
    return out;
  }
  function place() {
    pageEnd = document.documentElement.scrollHeight - vh - 60; // the last ones can't rise any higher than this
    const obs = obstacles(), small = Math.min(1, Math.max(0.5, vw / 1440)), m = vw < 700 ? 10 : 24, sy = scrollY;
    for (const p of list) {
      const el = page.querySelector(p.sel), was = p.ok; p.ok = false;
      if (!el || el.closest('.cardzone')) continue;
      const b = el.getBoundingClientRect(), top = b.top + sy, wantY = top + b.height * p.at, wantX = p.x0 * vw;
      const reach = Math.min(vh * 0.6, b.height * 0.5), near = obs.filter((o) => o[3] > wantY - reach - 300 && o[1] < wantY + reach + 300);
      p.drift = 1 + (p.depth - 1) * (vw < 700 ? 0.5 : 1);
      const slack = Math.abs(p.drift - 1) * vh * 0.5 + BOB; // how far drifting and bobbing can carry it
      search: for (const k of [1, 0.82, 0.66, 0.52]) {
        const r = (p.size * small * k) / 2, spots = [];
        if (r < 30) break;
        for (let y = Math.max(top - r * 0.5, wantY - reach); y <= Math.min(top + b.height + r * 0.5, wantY + reach, pageEnd + 60 + vh - r - slack - 6); y += 24)
          for (let x = m + r; x <= vw - m - r; x += 24) spots.push([Math.abs(y - wantY) + Math.abs(x - wantX) * 0.7, x, y]);
        spots.sort((a, c) => a[0] - c[0]);
        for (const [, x, y] of spots) {
          if (near.some((o) => { const dx = Math.max(o[0] - x, x - o[2], 0), dy = Math.max(o[1] - y - slack, y - slack - o[3], 0); return dx * dx + dy * dy < (r + 6) ** 2; })) continue;
          Object.assign(p, { ok: true, d: r * 2, tx: x, ty: y });
          if (!was || !p.shown) { p.px = x; p.docY = y; }
          obs.push([x - r, y - r, x + r, y + r]);
          break search;
        }
      }
    }
    wake();
  }
  let timer = 0;
  const later = () => { clearTimeout(timer); timer = setTimeout(place, 250); };
  function resize() {
    vw = document.documentElement.clientWidth; vh = innerHeight;
    renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false);
    canvas.style.width = `${vw}px`; canvas.style.height = `${vh}px`;
    camera.aspect = vw / vh; camera.position.z = vh / 2 / Math.tan((FOV * Math.PI) / 360); camera.updateProjectionMatrix();
    wake();
  }

  // ---------- drawing ----------
  let raf = 0, last = 0, avg = 16, long = 0, scroll = scrollY, lastScroll = scroll, lean = 0, live = 0, drawn = false, ready = false;
  function frame(now) {
    raf = 0;
    if (!ready || document.hidden || paused()) return;
    const gap = last ? now - last : 16, dt = Math.min(gap / 1000, 0.05), t = now / 1000; last = now;
    lean += (Math.max(-1, Math.min(1, (scroll - lastScroll) / 90)) - lean) * Math.min(1, dt * 7); lastScroll = scroll;
    const ease = reduce ? 1 : Math.min(1, dt * 6), f = reduce ? 0 : 1;
    live = 0;
    for (const p of list) {
      const y = (p.docY - scroll - vh / 2) * (p.drift || 1);
      const on = p.ok && p.model && Math.abs(y) < vh / 2 + p.d / 2 + BOB;
      p.group.visible = on;
      if (!on) continue;
      live++;
      if (!p.shown && (y < vh * 0.44 || scroll > pageEnd)) { p.shown = true; if (reduce) p.appear = 1; else gsap.to(p, { appear: 1, duration: 1.3, ease: 'back.out(1.35)' }); }
      p.px += (p.tx - p.px) * ease; p.docY += (p.ty - p.docY) * ease;
      const a = p.appear;
      p.group.position.set(p.px - vw / 2, -y + Math.sin(t * p.rate * 2 + p.seed) * BOB * f, 0);
      p.group.scale.setScalar(Math.max(1e-4, (p.d / 2 / p.model.radius) * a));
      p.group.rotation.set(p.pose[0] + (Math.sin(t * p.rate + p.seed) * 0.14 + lean * 0.35) * f, p.pose[1] + Math.sin(t * p.rate * 0.8 + p.seed * 1.7) * 0.32 * f + (1 - a) * 2.2, p.pose[2] + Math.cos(t * p.rate * 0.7 + p.seed) * 0.08 * f);
    }
    if (!live) { if (drawn) { renderer.clear(); drawn = false; } last = 0; return; } // all gone: wipe once and rest
    renderer.render(scene, camera); drawn = true;
    avg += (Math.min(gap, 100) - avg) * 0.06;
    long = avg > 36 ? long + 1 : 0;
    if (long > 60 && dpr > 0.75) { dpr = Math.max(0.75, dpr * 0.8); long = 0; avg = 16; resize(); }
    if (!reduce) raf ||= requestAnimationFrame(frame);
  }
  function wake() { if (!raf && ready) raf = requestAnimationFrame(frame); }
  function setTheme(t) {
    const d = t === 'dark';
    scene.environmentIntensity = d ? 0.5 : 0.75; fill.intensity = d ? 1.3 : 1.7; mats.discK.value = d ? 0.85 : 1; wake();
  }

  // ---------- setting up, a piece at a time ----------
  await nextIdle();
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
  setTheme(theme); resize();
  const models = {};
  for (const kind of new Set(list.map((p) => p.kind))) {
    await nextIdle();
    const model = (models[kind] = buildModel(kind));
    const mine = list.filter((p) => p.kind === kind);
    mine.forEach((p) => model.parts.forEach(({ slot, geo }) => { const o = new THREE.Mesh(geo, mats.get(slot, p.tone)); if (slot === 'glass') o.renderOrder = 2; p.group.add(o); }));
    await nextIdle();
    await renderer.compileAsync(mine[0].group, camera, scene);
    mine.forEach((p) => { p.model = model; });
  }
  await nextIdle();
  // one speck-sized draw uploads every geometry now, not in the middle of a scroll
  list.forEach((p) => { p.group.visible = true; p.group.scale.setScalar(1e-4); });
  renderer.render(scene, camera); renderer.clear();
  list.forEach((p) => { p.group.visible = false; });
  ready = true; place();
  addEventListener('scroll', () => { scroll = scrollY; wake(); }, { passive: true });
  addEventListener('resize', () => { resize(); later(); });
  document.addEventListener('visibilitychange', () => { last = 0; wake(); });
  new ResizeObserver(later).observe(page);

  return { wake, setTheme, list, models, renderer, get live() { return live; } };
}

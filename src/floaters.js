// Floating objects beside the sections and paragraphs: empty CD cases, discs, a speaker, USB sticks,
// cassettes, headphones (models in floater-models.js). Each pops in as the page scrolls to it, then
// bobs and turns a little.
//
// They never sit on text or pictures: place() looks for free paper near the spot each one asks for,
// makes it smaller if the gap is tight, and leaves it out when there is no room.
//
// What keeps scrolling smooth:
//  - every object has its own small canvas set in the page, so the browser scrolls it with the text and
//    scrolling never waits for a 3D frame. (One screen-sized canvas for all of them was tried first
//    and doubled the frame time of a scroll.)
//  - one hidden renderer draws them in turn at their own size and copies the result across; geometry is
//    built once per kind and materials are shared
//  - at most one object is redrawn per frame, taking turns, less often if frames run long;
//    and hardly at all while the page is moving on a machine that is already struggling;
//    with none on screen the loop stops until the next scroll
//  - positions are measured when the layout changes, never per frame; a frame reads a cached scroll offset
//  - nothing is drawn under an open project or in a hidden tab
//  - models are built and shaders compiled one at a time in idle moments, before they are needed
import * as THREE from 'three';
import gsap from 'gsap';
import { buildModel, createMaterials, studio } from './floater-models.js';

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
];
// full-screen scroll scenes keep their stage to themselves
const KEEP_OUT = '#shelf, .fly, .steps, .cardzone, .mq';
const BOB = 9, FOV = 26, PAD = 1.08; // PAD: air around an object in its canvas, for the pop's overshoot
const nextIdle = () => new Promise((r) => ('requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 400 }) : setTimeout(r, 60)));
// Building a model takes a noticeable bite out of a frame, so it waits for a pause in the scrolling and
// typing (but never more than a second and a half, or a steady scroller would never see the objects).
let busyAt = -1e4;
['wheel', 'touchmove', 'keydown', 'pointerdown', 'scroll'].forEach((k) => addEventListener(k, () => { busyAt = performance.now(); }, { passive: true, capture: true }));
async function quiet() {
  const from = performance.now();
  while (performance.now() - busyAt < 350 && performance.now() - from < 1500) await new Promise((r) => setTimeout(r, 60));
  await nextIdle();
}

export async function createFloaters({ tier, baked, theme = 'light', paused = () => false, reduce = false }) {
  const page = document.getElementById('page');
  const layer = document.createElement('div');
  layer.className = 'floaters'; layer.setAttribute('aria-hidden', 'true');
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  // nearest first, so parts hidden behind others are never shaded (see cds.js)
  renderer.setOpaqueSort((a, b) => a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 20);
  camera.position.z = PAD / Math.sin((FOV * Math.PI) / 360); // a model of radius 1 just fits
  // the shelf's light: a warm key behind and to the left, a cool rim from the right, and a soft raking
  // light from the upper left in front, which also casts the shadows parts throw on each other
  const key = new THREE.DirectionalLight(0xffd9ae, 2.6); key.position.set(-4, 5, -2.5);
  const rim = new THREE.DirectionalLight(0x9fb6f0, 1.5); rim.position.set(4, 1.5, -2);
  const fill = new THREE.DirectionalLight(0xfff1e0, 2); fill.position.set(-3.4, 4.6, 5);
  scene.add(key, rim, fill);
  const fine = tier.level >= 2;
  if (fine) {
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    fill.castShadow = true; fill.shadow.mapSize.set(768, 768); fill.shadow.radius = 3; fill.shadow.bias = -0.0008; fill.shadow.normalBias = 0.008;
    Object.assign(fill.shadow.camera, { left: -1.05, right: 1.05, top: 1.05, bottom: -1.05, near: 5.5, far: 9.5 }); // every object is drawn at radius 1
  }
  const surf = (await baked)?.surf || null;
  const mats = createMaterials(surf, fine ? 1024 : 512);

  const list = PLACES.map((p, i) => {
    const group = new THREE.Group(); group.visible = false; scene.add(group);
    const el = document.createElement('canvas'); layer.append(el);
    return { ...p, i, group, el, ctx: el.getContext('2d'), appear: 0, shown: false, ok: false, on: false, d: 0, age: 0, seed: i * 2.4, rate: 0.42 + (i % 5) * 0.05 };
  });

  // ---------- placing ----------
  // they are small, so they can afford more pixels than the shelf: at least 1.5 per CSS pixel, up to 2
  const sharp = fine ? Math.min(2, Math.max(1.5, devicePixelRatio || 1)) : tier.dpr;
  let vw = 0, vh = 0, dpr = sharp;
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
    const obs = obstacles(), small = Math.min(1, Math.max(0.5, vw / 1440)), m = vw < 700 ? 10 : 24, sy = scrollY;
    for (const p of list) {
      const el = page.querySelector(p.sel), b0 = p.d; p.ok = false;
      if (!el) continue;
      const b = el.getBoundingClientRect(), top = b.top + sy, wantY = top + b.height * p.at, wantX = p.x * vw;
      const reach = Math.min(vh * 0.6, b.height * 0.5), near = obs.filter((o) => o[3] > wantY - reach - 300 && o[1] < wantY + reach + 300);
      p.drift = 1 + (p.depth - 1) * (vw < 700 ? 0.5 : 1);
      const slack = Math.abs(p.drift - 1) * vh * 0.5 + BOB; // how far drifting and bobbing can carry it
      search: for (const k of [1, 0.82, 0.66, 0.52]) {
        const r = (p.size * small * k) / 2, spots = [];
        if (r < 30) break;
        for (let y = Math.max(top - r * 0.5, wantY - reach); y <= Math.min(top + b.height + r * 0.5, wantY + reach); y += 24)
          for (let x = m + r; x <= vw - m - r; x += 24) spots.push([Math.abs(y - wantY) + Math.abs(x - wantX) * 0.7, x, y]);
        spots.sort((a, c) => a[0] - c[0]);
        for (const [, x, y] of spots) {
          if (near.some((o) => { const dx = Math.max(o[0] - x, x - o[2], 0), dy = Math.max(o[1] - y - slack, y - slack - o[3], 0); return dx * dx + dy * dy < (r + 6) ** 2; })) continue;
          Object.assign(p, { ok: true, d: r * 2, docX: x, docY: y });
          obs.push([x - r, y - r, x + r, y + r]);
          break search;
        }
      }
      if (p.ok) {
        const w = p.d * PAD; // the canvas is a little larger than the object
        Object.assign(p.el.style, { left: `${p.docX - w / 2}px`, top: `${p.docY - w / 2}px`, width: `${w}px`, height: `${w}px` });
        if (p.d !== b0) p.stale = true;
      }
    }
    wake();
  }
  let timer = 0;
  const later = () => { clearTimeout(timer); timer = setTimeout(place, 250); };
  // the renderer is one square, big enough for the largest object on the page
  let side = 0;
  function resize() {
    vw = document.documentElement.clientWidth; vh = innerHeight;
    side = Math.ceil(Math.max(...PLACES.map((p) => p.size)) * PAD * dpr);
    renderer.setPixelRatio(1); renderer.setSize(side, side, false);
    list.forEach((p) => { p.stale = true; });
  }

  // ---------- drawing ----------
  let raf = 0, last = 0, avg = 16, cost = 16, drew = false, long = 0, every = 2, scroll = scrollY, lastScroll = scroll, lean = 0, live = 0, ready = false;
  function draw(p, t) {
    const n = Math.min(side, Math.round(p.d * PAD * dpr)), f = reduce ? 0 : 1, a = p.appear;
    if (p.el.width !== n) p.el.width = p.el.height = n; else p.ctx.clearRect(0, 0, n, n);
    p.group.visible = true;
    p.group.scale.setScalar(Math.max(1e-4, a / p.model.radius));
    p.group.rotation.set(p.pose[0] + (Math.sin(t * p.rate + p.seed) * 0.14 + lean * 0.35) * f, p.pose[1] + Math.sin(t * p.rate * 0.8 + p.seed * 1.7) * 0.32 * f + (1 - a) * 2.2, p.pose[2] + Math.cos(t * p.rate * 0.7 + p.seed) * 0.08 * f);
    renderer.setViewport(0, 0, n, n); renderer.setScissor(0, 0, n, n); renderer.setScissorTest(true);
    renderer.render(scene, camera);
    p.ctx.drawImage(renderer.domElement, 0, side - n, n, n, 0, 0, n, n); // GL counts up from the bottom left
    p.group.visible = false; p.stale = false; p.age = 0;
  }
  function frame(now) {
    raf = 0;
    if (!ready || document.hidden || paused()) { last = 0; return; }
    const gap = last ? now - last : 16, dt = Math.min(gap / 1000, 0.05), t = now / 1000; last = now;
    if (drew) { cost += (Math.min(gap, 100) - cost) * 0.25; drew = false; } // how long a frame with a redraw in it takes
    lean += (Math.max(-1, Math.min(1, (scroll - lastScroll) / 90)) - lean) * Math.min(1, dt * 7); const before = lastScroll; lastScroll = scroll;
    live = 0; let next = null; // the one object to redraw: whichever has waited longest
    for (const p of list) {
      const y = p.docY - scroll - vh / 2, on = !!(p.ok && p.model) && Math.abs(y) < vh / 2 + p.d; // y: distance below the middle of the screen
      if (on !== p.on) { p.on = on; p.el.style.visibility = on ? 'visible' : 'hidden'; }
      if (!on) continue;
      live++;
      if (!p.shown && y < vh * 0.44) { p.shown = p.stale = true; if (reduce) p.appear = 1; else gsap.to(p, { appear: 1, duration: 1.3, ease: 'back.out(1.35)' }); }
      p.el.style.transform = `translate3d(0,${(y * (p.drift - 1) + (reduce ? 0 : Math.sin(t * p.rate * 2 + p.seed) * BOB)).toFixed(2)}px,0)`;
      if (p.shown && (!next || p.age + (p.appear < 1 ? 6 : 0) > next.age)) next = p; // one popping in goes first
      p.age++;
    }
    if (!live) { last = 0; return; }
    if (reduce) list.forEach((p) => { if (p.on && p.shown && p.stale) draw(p, t); });
    else if (next) {
      // while the page is moving, and redraws have been costing this machine frames, the turning can
      // wait: scrolling comes first
      const wait = Math.abs(scroll - before) > 1 && cost > 22 ? 24 : every;
      if (next.stale || next.age >= wait || (next.appear < 1 && next.age >= every)) { draw(next, t); drew = true; }
    }
    // sustained long frames: redraw less often first, then at a lower resolution
    avg += (Math.min(gap, 100) - avg) * 0.06;
    long = avg > 28 ? long + 1 : 0;
    if (long > 40) { long = 0; avg = 16; if (every < 4) every++; else if (dpr > 0.75) { dpr = Math.max(0.75, dpr * 0.8); resize(); } }
    if (!reduce) raf ||= requestAnimationFrame(frame);
  }
  function wake() { if (!raf && ready) raf = requestAnimationFrame(frame); }
  function setTheme(t) {
    const d = t === 'dark';
    scene.environmentIntensity = d ? 0.62 : 0.95; fill.intensity = d ? 2 : 2.7; mats.discK.value = d ? 0.85 : 1; mats.edge.value.setHex(d ? 0xb4c4cc : 0x5c6c74);
    list.forEach((p) => { p.stale = true; }); wake();
  }

  // ---------- setting up, a piece at a time ----------
  await nextIdle();
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(studio(), 0.04).texture; pm.dispose();
  setTheme(theme); resize();
  const models = {};
  for (const kind of new Set(list.map((p) => p.kind))) {
    await quiet();
    const model = (models[kind] = buildModel(kind));
    const mine = list.filter((p) => p.kind === kind);
    mine.forEach((p) => model.parts.forEach(({ slot, geo, print }) => { const o = new THREE.Mesh(geo, mats.get(slot, p.tone, print)); if (slot === 'glass') o.renderOrder = 2; else if (fine) o.castShadow = o.receiveShadow = true; p.group.add(o); }));
    await nextIdle();
    await renderer.compileAsync(mine[0].group, camera, scene);
    await quiet();
    // a speck-sized draw uploads this kind now, on its own, not in the middle of a scroll
    renderer.setViewport(0, 0, 1, 1);
    mine.forEach((p) => { p.group.visible = true; p.group.scale.setScalar(1e-4); });
    renderer.render(scene, camera);
    mine.forEach((p) => { p.group.visible = false; p.model = model; });
  }
  page.append(layer); ready = true; place();
  addEventListener('scroll', () => { scroll = scrollY; wake(); }, { passive: true });
  addEventListener('resize', () => { resize(); later(); });
  document.addEventListener('visibilitychange', () => { last = 0; wake(); });
  new ResizeObserver(later).observe(page);

  return { wake, setTheme, list, models, renderer, get live() { return live; } };
}

// The shelf: twelve CD jewel cases in three.js. Each case is built from parts (tray, disc, hub,
// clear lid with hinge and tabs, printed booklet, spine card), and its print is drawn on canvases
// from the site's own screenshots. The focused case opens its lid and spins its disc.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import gsap from 'gsap';
import { TIERS } from './data.js';

const W = 1.42, H = 1.25, T = 0.104;     // a real jewel case: 142 x 125 x 10.4 mm
const HINGE_X = -W / 2 + 0.012;
const DISC_R = 0.6, DISC_X = 0.045;
const pad = (n) => String(n).padStart(2, '0');
// additive light that leaves canvas alpha alone, so glows sit over the page text behind the canvas
const ADD = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

export function pickTier() {
  const q = new URLSearchParams(location.search).get('quality');
  const touch = matchMedia('(pointer: coarse)').matches;
  const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  let level = touch || weak ? 1 : 2;
  if (q !== null) level = Math.max(0, Math.min(3, +q));
  return {
    level,
    dpr: Math.min(devicePixelRatio || 1, [0.8, touch ? 1.5 : 1.25, touch ? 1.5 : 1.75, 2][level]),
    shadow: [512, 1024, 1536, 2048][level],
    cover: level >= 2 ? 1024 : 512,
    motes: [0, 90, 200, 300][level],
  };
}

// ---------- print: booklet cover, disc label, spine card ----------
// fonts come from the page's CSS variables, so the prints follow the chosen pairing
let SANS = 'system-ui, sans-serif', MONO = 'system-ui, sans-serif', DW = 500;
function readFonts() {
  const cs = getComputedStyle(document.documentElement);
  SANS = cs.getPropertyValue('--display').trim() || SANS;
  MONO = cs.getPropertyValue('--text').trim() || MONO;
  DW = cs.getPropertyValue('--dw').trim() || 500;
}

function coverFit(g, img, x, y, w, h, focusY = 0) {
  const r = Math.max(w / img.width, h / img.height);
  const iw = img.width * r, ih = img.height * r;
  g.drawImage(img, x + (w - iw) / 2, y + (h - ih) * focusY, iw, ih);
}

function fitFont(g, text, weight, family, max, maxW, min = 10) {
  let fs = max;
  g.font = `${weight} ${fs}px ${family}`;
  while (g.measureText(text).width > maxW && fs > min) { fs -= 2; g.font = `${weight} ${fs}px ${family}`; }
  return fs;
}

function drawCover(cv, c, i, n, img) {
  const S = cv.width, g = cv.getContext('2d'), p = S * 0.055;
  g.fillStyle = '#0e0d0c'; g.fillRect(0, 0, S, S);
  const ih = S * 0.62;
  if (img) {
    coverFit(g, img, 0, 0, S, ih, 0);
    const gr = g.createLinearGradient(0, ih * 0.55, 0, ih);
    gr.addColorStop(0, 'rgba(14,13,12,0)'); gr.addColorStop(1, 'rgba(14,13,12,.85)');
    g.fillStyle = gr; g.fillRect(0, 0, S, ih);
  } else {
    const gr = g.createLinearGradient(0, 0, S, ih);
    gr.addColorStop(0, c.tone); gr.addColorStop(1, '#0e0d0c');
    g.fillStyle = gr; g.fillRect(0, 0, S, ih);
  }
  // top strip: catalogue number
  g.fillStyle = 'rgba(14,13,12,.82)'; g.fillRect(0, 0, S, S * 0.07);
  g.fillStyle = '#ede9e3'; g.textBaseline = 'middle';
  g.font = `500 ${S * 0.026}px ${MONO}`; if (g.letterSpacing !== undefined) g.letterSpacing = `${S * 0.003}px`;
  g.fillText(`Nº ${pad(i + 1)} / ${pad(n)}`, p, S * 0.036);
  g.textAlign = 'right'; g.fillText('MY WORKS', S - p, S * 0.036); g.textAlign = 'left';
  // sticker
  const sx = S * 0.82, sy = S * 0.55, sr = S * 0.085;
  g.fillStyle = '#8fa9e8'; g.beginPath(); g.arc(sx, sy, sr, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#0b0a09'; g.textAlign = 'center';
  g.font = `600 ${S * 0.024}px ${MONO}`; g.fillText('LIVE', sx, sy - S * 0.016);
  g.fillText('SITE ↗', sx, sy + S * 0.018); g.textAlign = 'left';
  // rules + title block
  g.fillStyle = 'rgba(237,233,227,.28)';
  g.fillRect(p, ih + S * 0.035, S - p * 2, Math.max(1, S / 512));
  g.fillStyle = '#ede9e3'; g.textBaseline = 'alphabetic';
  const name = c.name.toUpperCase();
  const fs = fitFont(g, name, DW, SANS, S * 0.15, S - p * 2, S * 0.05);
  g.save(); g.translate(p - fs * 0.04, ih + S * 0.06 + fs * 0.78);
  if (g.letterSpacing !== undefined) g.letterSpacing = `${-fs * 0.05}px`;
  g.fillText(name, 0, 0); g.restore();
  g.fillStyle = 'rgba(237,233,227,.28)';
  g.fillRect(p, S - S * 0.115, S - p * 2, Math.max(1, S / 512));
  g.fillStyle = 'rgba(237,233,227,.72)'; g.font = `400 ${S * 0.024}px ${MONO}`; g.textBaseline = 'middle';
  g.fillText(`${c.kind} / ${c.place}`.toUpperCase(), p, S - S * 0.068);
  g.textAlign = 'right'; g.fillStyle = '#ffb46b'; g.fillText(TIERS[c.tier].toUpperCase(), S - p, S - S * 0.068); g.textAlign = 'left';
}

function drawDisc(cv, c, img) {
  const S = cv.width, g = cv.getContext('2d'), r = S / 2;
  g.clearRect(0, 0, S, S);
  g.save(); g.beginPath(); g.arc(r, r, r - 1, 0, Math.PI * 2); g.clip();
  g.fillStyle = c.tone; g.fillRect(0, 0, S, S);
  if (img) { coverFit(g, img, 0, 0, S, S, 0.2); }
  const gr = g.createRadialGradient(r, r, r * 0.2, r, r, r);
  gr.addColorStop(0, 'rgba(11,10,9,.15)'); gr.addColorStop(0.75, 'rgba(11,10,9,.25)'); gr.addColorStop(1, 'rgba(11,10,9,.8)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  // rim text
  const txt = `${c.name} / ${c.kind} / ${c.place} / MY WORKS / `.toUpperCase();
  g.fillStyle = 'rgba(237,233,227,.9)'; g.font = `500 ${S * 0.03}px ${MONO}`; g.textBaseline = 'middle'; g.textAlign = 'center';
  const rr = r * 0.88, step = (S * 0.03 * 0.66) / rr;
  let a = -Math.PI / 2;
  for (const ch of txt) { if (a > Math.PI * 1.45) break; g.save(); g.translate(r + Math.cos(a) * rr, r + Math.sin(a) * rr); g.rotate(a + Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); a += step; }
  g.restore();
  // clear centre ring and the hole
  g.globalCompositeOperation = 'destination-out';
  g.beginPath(); g.arc(r, r, r * 0.36, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = 'rgba(200,204,210,.55)'; g.beginPath(); g.arc(r, r, r * 0.36, 0, Math.PI * 2); g.arc(r, r, r * 0.125, 0, Math.PI * 2, true); g.fill('evenodd');
  g.strokeStyle = 'rgba(237,233,227,.5)'; g.lineWidth = S / 512;
  g.beginPath(); g.arc(r, r, r * 0.36, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(r, r, r * 0.24, 0, Math.PI * 2); g.stroke();
}

function drawSpine(cv, c, i) {
  const w = cv.width, h = cv.height, g = cv.getContext('2d');
  g.fillStyle = '#0e0d0c'; g.fillRect(0, 0, w, h);
  g.fillStyle = c.tone; g.fillRect(0, 0, w, h * 0.06);
  g.save(); g.translate(w / 2, h * 0.09); g.rotate(Math.PI / 2);
  g.fillStyle = '#ede9e3'; g.textBaseline = 'middle';
  g.font = `500 ${w * 0.42}px ${MONO}`; g.fillText(pad(i + 1), 0, 0);
  g.font = `${DW} ${w * 0.5}px ${SANS}`; g.fillText(c.name.toUpperCase(), w * 1.3, 0);
  g.font = `400 ${w * 0.3}px ${MONO}`; g.fillStyle = 'rgba(237,233,227,.6)';
  g.textAlign = 'right'; g.fillText('MY WORKS', h * 0.88, 0);
  g.restore();
}

function hull2d(p) {
  p = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

function canvasTex(w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex };
}

// ---------- shared materials and geometry ----------
function sharedParts() {
  const maps = surfaceMaps();
  const black = new THREE.MeshPhysicalMaterial({ color: 0x111113, roughness: 0.42, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.22,
    normalMap: maps.plasticNormal, normalScale: new THREE.Vector2(0.35, 0.35), clearcoatRoughnessMap: maps.scratchRough });
  const hubMat = new THREE.MeshPhysicalMaterial({ color: 0x1c1c20, roughness: 0.3, clearcoat: 0.5 });
  // the clear lid is two layers: a faint tinted body whose edges thicken at grazing angles,
  // plus a reflection-only layer added on top so the highlights stay bright
  const clear = new THREE.MeshPhysicalMaterial({ color: 0x0e1014, roughness: 0.12, metalness: 0, specularIntensity: 0.15, transparent: true, opacity: 0.03, depthWrite: false });
  clear.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>',
      `#include <dithering_fragment>
       float fr = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 4.0);
       gl_FragColor.a = clamp(gl_FragColor.a + fr * 0.4, 0.0, 0.7);`);
  };
  const shine = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.12, roughnessMap: maps.scratchRough, metalness: 0, specularIntensity: 0.45,
    envMapIntensity: 0.5, depthWrite: false, transparent: true, ...ADD });
  // soft-clip the reflection: highlights read as faint streaks and can never white out the print
  shine.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>',
      `#include <dithering_fragment>
       gl_FragColor.rgb = gl_FragColor.rgb / (1.0 + gl_FragColor.rgb * 6.0) * 0.9;`);
  };
  const silver = new THREE.MeshPhysicalMaterial({ color: 0xc9ccd2, roughness: 0.3, roughnessMap: maps.grooveRough, metalness: 1,
    iridescence: 0.9, iridescenceIOR: 1.6, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 620 });
  const paper = new THREE.MeshStandardMaterial({ color: 0xd8d2c8, roughness: 0.9, roughnessMap: maps.paperRough, normalMap: maps.paperNormal, normalScale: new THREE.Vector2(0.4, 0.4) });
  const ink = new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.85 });
  const geo = {
    tray: new RoundedBoxGeometry(W - 0.004, H, 0.062, 2, 0.01),
    lid: new RoundedBoxGeometry(W, H, 0.014, 2, 0.006),
    booklet: new THREE.BoxGeometry(1.2, 1.2, 0.006),
    disc: new THREE.CylinderGeometry(DISC_R, DISC_R, 0.0055, 96, 1).rotateX(Math.PI / 2),
    hub: new THREE.CylinderGeometry(0.072, 0.078, 0.016, 24).rotateX(Math.PI / 2),
    knuckle: new THREE.CylinderGeometry(0.012, 0.012, 0.16, 12),
    tab: new THREE.BoxGeometry(0.05, 0.12, 0.012),
    spine: new THREE.PlaneGeometry(T * 0.86, H * 0.97),
    rib: new THREE.BoxGeometry(0.006, H * 0.95, 0.03),
  };
  return { black, hubMat, clear, shine, silver, paper, ink, geo, maps };
}

function buildCase(parts, c, i, n, coverSize) {
  const { geo } = parts;
  const group = new THREE.Group();   // carousel slot
  const body = new THREE.Group();    // the case itself (fly-away moves this)
  group.add(body);

  const tray = new THREE.Mesh(geo.tray, parts.black);
  tray.position.z = -T / 2 + 0.031; tray.castShadow = tray.receiveShadow = true; body.add(tray);
  // raised rib along the hinge side, where the tray card folds into the spine
  const rib = new THREE.Mesh(geo.rib, parts.black); rib.position.set(-W / 2 + 0.085, 0, 0.012); body.add(rib);

  const cover = canvasTex(coverSize, coverSize);
  const disc = canvasTex(coverSize / 2, coverSize / 2);
  const spine = canvasTex(128, 1536);

  const discG = new THREE.Group(); discG.position.set(DISC_X, 0, 0.0035 + 0.0005); body.add(discG);
  const discMat = new THREE.MeshPhysicalMaterial({ map: disc.tex, roughness: 0.42, roughnessMap: parts.maps.grooveRough, metalness: 0.15, alphaTest: 0.5, transparent: false,
    iridescence: 0.25, iridescenceThicknessMinimum: 200, iridescenceThicknessMaximum: 500, clearcoat: 0.3, clearcoatRoughness: 0.3 });
  const discMesh = new THREE.Mesh(geo.disc, [parts.silver, discMat, parts.silver]);
  discMesh.castShadow = true; discMesh.receiveShadow = true; discG.add(discMesh);
  const hub = new THREE.Mesh(geo.hub, parts.hubMat); hub.position.set(DISC_X, 0, 0.004); body.add(hub);

  // lid: pivots on the hinge, carries the booklet behind its tabs
  const lid = new THREE.Group(); lid.position.set(HINGE_X, 0, T / 2 - 0.007); body.add(lid);
  const lidMesh = new THREE.Mesh(geo.lid, parts.clear); lidMesh.position.x = W / 2 - 0.012; lidMesh.renderOrder = 2; lid.add(lidMesh);
  const lidShine = new THREE.Mesh(geo.lid, parts.shine); lidShine.position.copy(lidMesh.position); lidShine.renderOrder = 3; lid.add(lidShine);
  const bookletMats = [parts.paper, parts.paper, parts.paper, parts.paper,
    new THREE.MeshPhysicalMaterial({ map: cover.tex, roughness: 0.78, roughnessMap: parts.maps.paperRough, normalMap: parts.maps.paperNormal, normalScale: new THREE.Vector2(0.18, 0.18),
      envMapIntensity: 0.6, sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x2a2622) }), parts.ink];
  const booklet = new THREE.Mesh(geo.booklet, bookletMats);
  booklet.position.set(W - 0.012 - 0.028 - 0.6, 0, -0.011); booklet.castShadow = true; booklet.receiveShadow = true; lid.add(booklet);
  for (const y of [0.36, -0.36]) {
    const tab = new THREE.Mesh(geo.tab, parts.clear); tab.position.set(W - 0.03, y, -0.01); tab.renderOrder = 2; lid.add(tab);
  }
  for (const y of [0.5, 0.0, -0.5]) {
    const k = new THREE.Mesh(geo.knuckle, parts.clear); k.position.set(0, y, -0.004); k.renderOrder = 2; lid.add(k);
  }
  // spine card, seen through the hinge side
  const spineMesh = new THREE.Mesh(geo.spine, new THREE.MeshStandardMaterial({ map: spine.tex, roughness: 0.6 }));
  spineMesh.rotation.y = -Math.PI / 2; spineMesh.position.set(-W / 2 - 0.0015, 0, 0); body.add(spineMesh);

  drawCover(cover.cv, c, i, n, null); cover.tex.needsUpdate = true;
  drawDisc(disc.cv, c, null); disc.tex.needsUpdate = true;
  drawSpine(spine.cv, c, i); spine.tex.needsUpdate = true;

  group.userData.index = i;
  body.traverse((o) => { if (o.isMesh) o.userData.index = i; });
  return {
    group, body, lid, discG, cover, disc, c, i,
    st: { open: 0, out: 0, dx: 0, dy: 0, dz: 0, ry: 0, rx: 0, s: 1, hov: 0 },
    async paint(loadImg) {
      const [a, b] = await Promise.all([loadImg(c.shots[0]), loadImg(c.shots[1] || c.shots[0])]);
      if (a) { drawCover(cover.cv, c, i, n, a); cover.tex.needsUpdate = true; }
      if (b) { drawDisc(disc.cv, c, b); disc.tex.needsUpdate = true; }
    },
  };
}

// walnut: six boards with their own tone, flowing grain and cathedral figure, open pores and
// a fine seam between boards. Height drives a normal map so the key light rakes across the grain.
function woodTextures(level) {
  const W2 = level >= 2 ? 3072 : 2048, H2 = W2 / 2, k = W2 / 2048;
  const c = document.createElement('canvas'); c.width = W2; c.height = H2;
  const g = c.getContext('2d');
  const hc = document.createElement('canvas'); hc.width = W2 / 2; hc.height = H2 / 2;   // height, half size
  const h = hc.getContext('2d'); h.fillStyle = '#808080'; h.fillRect(0, 0, hc.width, hc.height);
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const boards = 6, bh = H2 / boards;
  for (let b = 0; b < boards; b++) {
    const y0 = b * bh, tone = rnd();
    g.fillStyle = `rgb(${38 + tone * 14 | 0},${26 + tone * 9 | 0},${18 + tone * 6 | 0})`; g.fillRect(0, y0, W2, bh);
    // soft colour drift along each board
    const drift = g.createLinearGradient(0, 0, W2, 0);
    for (let q = 0; q <= 6; q++) drift.addColorStop(q / 6, `rgba(${rnd() < 0.5 ? '90,58,34' : '8,5,3'},${0.06 + rnd() * 0.1})`);
    g.fillStyle = drift; g.fillRect(0, y0, W2, bh);
    g.save(); g.beginPath(); g.rect(0, y0, W2, bh); g.clip();
    h.save(); h.beginPath(); h.rect(0, y0 / 2, hc.width, bh / 2); h.clip();
    const fr = 0.0012 + rnd() * 0.0012, ph = rnd() * 6.28, amp = bh * (0.05 + rnd() * 0.08);
    // straight grain: many thin lines riding one shared wave, so they flow together
    for (let l = 0; l < 150 * k; l++) {
      const yy = y0 + rnd() * bh, light = rnd() < 0.45, lw = (0.5 + rnd() * 2.2) * k;
      const col = light ? `rgba(150,104,66,${0.05 + rnd() * 0.12})` : `rgba(12,7,4,${0.1 + rnd() * 0.22})`;
      g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
      h.strokeStyle = light ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.14)'; h.lineWidth = lw / 2;
      h.beginPath();
      for (let x = 0; x <= W2; x += 12 * k) {
        const y = yy + Math.sin(x * fr + ph) * amp + Math.sin(x * fr * 4.3 + ph + l) * amp * 0.12;
        x ? (g.lineTo(x, y), h.lineTo(x / 2, y / 2)) : (g.moveTo(x, y), h.moveTo(x / 2, y / 2));
      }
      g.stroke(); h.stroke();
    }
    // cathedral figure: nested arches in the middle of some boards
    if (rnd() < 0.8) {
      const cx = W2 * (0.2 + rnd() * 0.6), cy = y0 + bh * (0.35 + rnd() * 0.3);
      for (let a = 0; a < 14; a++) {
        const span = (60 + a * 42) * k, depth = bh * (0.1 + a * 0.05);
        g.strokeStyle = `rgba(${a % 2 ? '14,8,5' : '140,96,60'},${0.1 + rnd() * 0.12})`; g.lineWidth = (1 + rnd() * 2) * k;
        g.beginPath(); g.moveTo(cx - span * 3, cy + depth); g.bezierCurveTo(cx - span, cy + depth, cx - span * 0.4, cy - depth * 0.3, cx + span * 0.2, cy - depth * 0.2);
        g.bezierCurveTo(cx + span, cy - depth * 0.1, cx + span * 2, cy + depth, cx + span * 3.4, cy + depth); g.stroke();
      }
    }
    // open pores: short dark dashes along the grain, a few cut into the height map
    for (let q = 0; q < 2200 * k; q++) {
      const x = rnd() * W2, y = y0 + rnd() * bh, len = (2 + rnd() * 7) * k;
      g.fillStyle = `rgba(6,3,2,${0.2 + rnd() * 0.35})`; g.fillRect(x, y, len, Math.max(1, k * 0.8));
      if (q % 3 === 0) { h.fillStyle = 'rgba(0,0,0,.35)'; h.fillRect(x / 2, y / 2, len / 2, 1); }
    }
    g.restore(); h.restore();
    // seam between boards: a dark hairline with a lit lip
    if (b) {
      g.fillStyle = 'rgba(4,2,1,.85)'; g.fillRect(0, y0 - k, W2, 2 * k);
      g.fillStyle = 'rgba(160,110,70,.18)'; g.fillRect(0, y0 + k, W2, k);
      h.fillStyle = '#000'; h.fillRect(0, y0 / 2 - 1, hc.width, 2);
    }
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1.3, 1); map.anisotropy = 16;
  const normal = heightToNormal(hc, 2.2); normal.wrapS = normal.wrapT = THREE.RepeatWrapping; normal.repeat.copy(map.repeat); normal.anisotropy = 8;
  // roughness: pores and seams dull, polished board faces a bit glossier
  const r = document.createElement('canvas'); r.width = 1024; r.height = 512;
  const rg = r.getContext('2d'); rg.drawImage(c, 0, 0, 1024, 512);
  const id = rg.getImageData(0, 0, 1024, 512);
  for (let q = 0; q < id.data.length; q += 4) { const v = 150 - (id.data[q] - 40) * 1.8; id.data[q] = id.data[q + 1] = id.data[q + 2] = Math.max(90, Math.min(235, v)); }
  rg.putImageData(id, 0, 0);
  const rough = new THREE.CanvasTexture(r); rough.wrapS = rough.wrapT = THREE.RepeatWrapping; rough.repeat.copy(map.repeat);
  // alpha: solid at the front, gone at the back; soft at both sides
  const a = document.createElement('canvas'); a.width = 256; a.height = 256;
  const ag = a.getContext('2d');
  const gy = ag.createLinearGradient(0, 256, 0, 0); gy.addColorStop(0, '#fff'); gy.addColorStop(0.45, '#fff'); gy.addColorStop(1, '#000');
  ag.fillStyle = gy; ag.fillRect(0, 0, 256, 256);
  ag.globalCompositeOperation = 'multiply';
  const gx = ag.createLinearGradient(0, 0, 256, 0); gx.addColorStop(0, '#000'); gx.addColorStop(0.16, '#fff'); gx.addColorStop(0.84, '#fff'); gx.addColorStop(1, '#000');
  ag.fillStyle = gx; ag.fillRect(0, 0, 256, 256);
  const alpha = new THREE.CanvasTexture(a);
  const e = document.createElement('canvas'); e.width = 256; e.height = 4;
  const eg = e.getContext('2d'); eg.fillStyle = gx; eg.fillRect(0, 0, 256, 4);
  const edgeAlpha = new THREE.CanvasTexture(e);
  return { map, normal, rough, alpha, edgeAlpha };
}

// tangent-space normal map from a grey height canvas (Sobel)
function heightToNormal(hc, strength = 1) {
  const w = hc.width, hh = hc.height, src = hc.getContext('2d').getImageData(0, 0, w, hh).data;
  const out = document.createElement('canvas'); out.width = w; out.height = hh;
  const og = out.getContext('2d'), od = og.createImageData(w, hh), d = od.data;
  const H = (x, y) => src[(((y + hh) % hh) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1) - H(x - 1, y - 1) - 2 * H(x - 1, y) - H(x - 1, y + 1)) * strength;
    const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1) - H(x - 1, y - 1) - 2 * H(x, y - 1) - H(x + 1, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), q = (y * w + x) * 4;
    d[q] = (-dx / l * 0.5 + 0.5) * 255; d[q + 1] = (dy / l * 0.5 + 0.5) * 255; d[q + 2] = (1 / l * 0.5 + 0.5) * 255; d[q + 3] = 255;
  }
  og.putImageData(od, 0, 0);
  return new THREE.CanvasTexture(out);
}

// small tiling surface maps for the case: frosted plastic, hairline scratches, disc grooves, paper fibre
function surfaceMaps() {
  let seed = 3; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const mk = (w, hgt, fill) => { const c = document.createElement('canvas'); c.width = w; c.height = hgt; const g = c.getContext('2d'); g.fillStyle = fill; g.fillRect(0, 0, w, hgt); return [c, g]; };
  const tile = (t, rx, ry) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; };
  // tray plastic: fine stipple height (the moulded matte finish) and a few scuffs
  const [pc, pg] = mk(512, 512, '#808080');
  for (let q = 0; q < 26000; q++) { const v = rnd() < 0.5 ? 255 : 0; pg.fillStyle = `rgba(${v},${v},${v},${0.05 + rnd() * 0.12})`; pg.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 2, 1 + rnd() * 2); }
  const plasticNormal = tile(heightToNormal(pc, 0.9), 3, 3);
  const [sc, sg] = mk(1024, 1024, '#5a5a5a');   // roughness: scratches are a bit glossier, scuffs duller
  for (let q = 0; q < 220; q++) {
    const x = rnd() * 1024, y = rnd() * 1024, a = rnd() * Math.PI, len = 20 + rnd() * 180;
    sg.strokeStyle = rnd() < 0.7 ? `rgba(0,0,0,${0.15 + rnd() * 0.35})` : `rgba(255,255,255,${0.1 + rnd() * 0.2})`; sg.lineWidth = 0.5 + rnd();
    sg.beginPath(); sg.moveTo(x, y); sg.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + (rnd() - 0.5) * 20, y + Math.sin(a) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len); sg.stroke();
  }
  for (let q = 0; q < 30; q++) { const gr = sg.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); sg.save(); sg.translate(rnd() * 1024, rnd() * 1024); sg.scale(30 + rnd() * 80, 20 + rnd() * 40); sg.fillStyle = gr; sg.fillRect(-1, -1, 2, 2); sg.restore(); }
  const scratchRough = tile(new THREE.CanvasTexture(sc), 1, 1);
  // disc: concentric grooves in the roughness, so the light runs round the disc in a ring
  const [dc, dg] = mk(1024, 1024, '#3a3a3a');
  for (let r = 160; r < 512; r += 1.5) { dg.strokeStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},${0.04 + rnd() * 0.1})`; dg.lineWidth = 1; dg.beginPath(); dg.arc(512, 512, r, 0, Math.PI * 2); dg.stroke(); }
  const grooveRough = new THREE.CanvasTexture(dc);
  // paper: fibre and tooth for the booklet print
  const [fc, fg] = mk(512, 512, '#9a9a9a');
  for (let q = 0; q < 9000; q++) { const a = rnd() * Math.PI, len = 2 + rnd() * 10, x = rnd() * 512, y = rnd() * 512; fg.strokeStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},${0.05 + rnd() * 0.12})`; fg.lineWidth = 0.6; fg.beginPath(); fg.moveTo(x, y); fg.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); fg.stroke(); }
  const paperRough = tile(new THREE.CanvasTexture(fc), 2, 2);
  const paperNormal = tile(heightToNormal(fc, 0.6), 2, 2);
  return { plasticNormal, scratchRough, grooveRough, paperRough, paperNormal };
}

function radialTexture(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, inner); grd.addColorStop(1, outer);
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

function makeRay(from, to, radius) {
  const len = from.distanceTo(to);
  const geo = new THREE.CylinderGeometry(0.04, radius, len, 48, 1, true);
  geo.translate(0, -len / 2, 0);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, ...ADD,
    uniforms: { uColor: { value: new THREE.Color(0xffb46b) }, uStrength: { value: 0.0 } },
    vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){ vY = uv.y; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uStrength; varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){ float edge = pow(abs(dot(vN, vV)), 2.2); float along = pow(vY, 1.4);
        gl_FragColor = vec4(uColor * edge * along * uStrength, 0.); }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(from);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().sub(from).normalize());
  return m;
}

// ---------- the shelf ----------
export async function createShelf({ canvas, items, tier, onReady, onFocus, onSettle, onPick, onHover }) {
  const n = items.length;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(tier.dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
  const look = new THREE.Vector3();

  // light: a generous warm key from the upper left, a cool rim, low fill
  scene.add(new THREE.HemisphereLight(0x3a3430, 0x0b0a09, 0.4));
  const key = new THREE.SpotLight(0xffb46b, 125, 24, 0.5, 0.75, 1.5);
  key.position.set(-5.6, 5.4, 4.0); key.target.position.set(-0.7, -0.4, 0);
  key.castShadow = true; key.shadow.mapSize.set(tier.shadow, tier.shadow);
  key.shadow.bias = -0.0003; key.shadow.normalBias = 0.015; key.shadow.camera.near = 2; key.shadow.camera.far = 16;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0x8fa9e8, 0.9); rim.position.set(4, 2.5, -3); scene.add(rim);

  const FLOOR_Y = -0.98;
  // a dark walnut table top the cases cast their shadows on; it melts into the dark at the back and sides
  const TABLE_FRONT = 1.5, TABLE_DEPTH = 8, TABLE_W = 17;
  const wood = woodTextures(tier.level);
  const table = new THREE.Group(); table.rotation.y = -0.16; table.position.x = 0.4; scene.add(table);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(TABLE_W, TABLE_DEPTH), new THREE.MeshPhysicalMaterial({
    map: wood.map, normalMap: wood.normal, normalScale: new THREE.Vector2(0.6, 0.6), roughnessMap: wood.rough, roughness: 1, metalness: 0,
    clearcoat: 0.3, clearcoatRoughness: 0.45, transparent: true, alphaMap: wood.alpha, envMapIntensity: 0.5 }));
  top.rotation.x = -Math.PI / 2; top.position.set(0, FLOOR_Y, TABLE_FRONT - TABLE_DEPTH / 2); top.receiveShadow = true; table.add(top);
  const edgeMap = wood.map.clone(); edgeMap.repeat.set(4, 0.04); edgeMap.needsUpdate = true;
  const edge = new THREE.Mesh(new THREE.PlaneGeometry(TABLE_W, 0.09), new THREE.MeshStandardMaterial({
    map: edgeMap, color: 0x8a6a52, roughness: 0.7, transparent: true, alphaMap: wood.edgeAlpha }));
  edge.position.set(0, FLOOR_Y - 0.045, TABLE_FRONT); table.add(edge);
  // a thin lit bevel along the front edge
  const lip = new THREE.Mesh(new THREE.PlaneGeometry(TABLE_W, 0.012), new THREE.MeshBasicMaterial({ color: 0xffc89a, transparent: true, opacity: 0.18, alphaMap: wood.edgeAlpha }));
  lip.position.set(0, FLOOR_Y - 0.002, TABLE_FRONT + 0.001); table.add(lip);
  const ray = makeRay(key.position.clone(), new THREE.Vector3(-0.8, FLOOR_Y, 0.3), 2.4); scene.add(ray);

  let motes = null;
  if (tier.motes) {
    const m = tier.motes, pos = new Float32Array(m * 3), seed = new Float32Array(m);
    const end = new THREE.Vector3(-0.8, FLOOR_Y, 0.3);
    for (let k = 0; k < m; k++) {
      const t = Math.random(); const p = key.position.clone().lerp(end, t); const r = 0.1 + t * 1.8;
      pos[k * 3] = p.x + (Math.random() - 0.5) * r; pos[k * 3 + 1] = p.y + (Math.random() - 0.5) * r * 0.6; pos[k * 3 + 2] = p.z + (Math.random() - 0.5) * r;
      seed[k] = Math.random() * 100;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    motes = new THREE.Points(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, ...ADD,
      uniforms: { uTime: { value: 0 }, uPx: { value: tier.dpr }, uStrength: { value: 0 } },
      vertexShader: `attribute float seed; uniform float uTime; uniform float uPx; varying float vA;
        void main(){ vec3 p = position; p.y += sin(uTime*0.25+seed)*0.12; p.x += cos(uTime*0.18+seed*1.3)*0.10;
          vec4 mv = modelViewMatrix*vec4(p,1.); gl_PointSize = uPx*(2.2+fract(seed)*2.0)*(3.0/-mv.z); vA = 0.35+0.65*fract(seed*7.13);
          gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform float uStrength; varying float vA; void main(){ float d = length(gl_PointCoord-.5); if(d>.5) discard;
          gl_FragColor = vec4(vec3(1.,.78,.52)*(1.-d*2.)*vA*uStrength, 0.); }`,
    }));
    scene.add(motes);
  }

  readFonts();
  await Promise.all([document.fonts.load(`${DW} 80px ${SANS}`), document.fonts.load(`500 20px ${MONO}`), document.fonts.load(`400 20px ${MONO}`)]).catch(() => {});
  const parts = sharedParts();
  const cases = items.map((c, i) => buildCase(parts, c, i, n, tier.cover));
  const shelf = new THREE.Group(); cases.forEach((k) => shelf.add(k.group)); scene.add(shelf);
  const shadowBlobs = cases.map(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.9), new THREE.MeshBasicMaterial({ map: radialTexture('rgba(0,0,0,0.7)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = FLOOR_Y + 0.002; scene.add(m); return m;
  });

  // ---------- layout ----------
  const st = { f: 0, beam: 0, spread: 1, bob: 1, intro: 0 };
  const home = { pos: new THREE.Vector3(), look: new THREE.Vector3(), sx: 0 };
  let narrow = false;
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    narrow = camera.aspect < 0.9;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const dH = H / (narrow ? 0.3 : 0.36) / (2 * tan);
    const dW = W / (narrow ? 0.62 : 0.3) / (2 * tan * camera.aspect);
    const d = Math.max(dH, dW);
    home.sx = 0;
    home.pos.set(home.sx, 0.42, d);
    home.look.set(home.sx, narrow ? -0.02 : -0.1, 0);
    camera.position.copy(home.pos); look.copy(home.look);
    camera.updateProjectionMatrix();
  }
  fit();

  const wrap = (i) => ((Math.round(i) % n) + n) % n;
  const offset = (i) => { const d = i - st.f; return d - n * Math.round(d / n); }; // nearest way round the loop
  // x stations and sizes by distance from the centre: the middle three are large, the centre largest
  const XS = { wide: [0, 3.0, 4.95, 6.15, 7.35, 8.55], narrow: [0, 2.15, 3.5, 4.5, 5.5, 6.5] };
  const SC = [1.5, 1.1, 0.84, 0.8, 0.78, 0.76];
  const lerpTab = (tab, ad) => { const k = Math.min(Math.floor(ad), tab.length - 2), f = Math.min(1, ad - k); return tab[k] + (tab[k + 1] - tab[k]) * f; };
  function place(k, t) {
    const d = offset(k.i), ad = Math.abs(d), sg = Math.sign(d);
    const x = sg * lerpTab(narrow ? XS.narrow : XS.wide, ad) * st.spread;
    const sc = lerpTab(SC, ad) * (narrow ? 0.92 : 1);
    const g = k.group;
    g.position.set(x, 0, -Math.min(ad, 4) * 0.8 + Math.max(0, 1 - ad) * 0.45);
    const yaw = -Math.max(-2.5, Math.min(2.5, d)) * 0.3;
    g.rotation.set(-0.09 + bank * 0.025, yaw + bank * 0.16, 0.02 * Math.max(-2, Math.min(2, d)) - bank * 0.03);
    g.scale.setScalar(sc);
    g.visible = ad < 4.6;
    const focus = Math.max(0, 1 - ad);
    const b = k.body, s = k.st;
    const hv = s.hov;
    b.position.set(s.dx, s.dy + Math.sin(t * 1.05 + k.i * 1.7) * 0.035 * st.bob * (0.4 + focus * 0.6) + hv * 0.07, s.dz + hv * 0.2);
    b.rotation.set(s.rx - hv * 0.05, s.ry - hv * yaw * 0.4, hv * 0.02);
    b.scale.setScalar(s.s);
    k.lid.rotation.y = -s.open;
    k.discG.position.x = DISC_X + s.out * (narrow ? 0.5 : 0.66);
    k.discG.position.z = 0.004 + s.out * 0.02;
    if (s.out > 0.01) k.discG.rotation.z -= 0.02 * s.out;
    const blob = shadowBlobs[k.i];
    blob.visible = g.visible && s.s > 0.5;
    blob.position.x = x; blob.position.z = g.position.z + 0.1; blob.scale.setScalar(sc);
    const lift = (b.position.y + 1.02 - H / 2) * sc + 0.4 * (1 - s.s);
    blob.material.opacity = Math.max(0, 0.8 - lift * 0.5) * st.intro;
  }

  // ---------- loop (paused when off screen) ----------
  let running = true, visible = true;
  const frameHooks = new Set();
  let bank = 0, lastF = 0, lastT = 0;
  function frame(time) {
    if (!running || !visible || document.hidden) return;
    const dt = Math.min(0.1, Math.max(0.001, time - lastT)); lastT = time;
    const vel = Math.max(-4, Math.min(4, (st.f - lastF) / dt)); lastF = st.f;
    bank += (vel * 0.5 - bank) * Math.min(1, dt * 6);
    cases.forEach((k) => place(k, time));
    ray.material.uniforms.uStrength.value = 0.15 * st.beam;
    if (motes) { motes.material.uniforms.uTime.value = time; motes.material.uniforms.uStrength.value = 0.9 * st.beam; }
    camera.lookAt(look);
    renderer.render(scene, camera);
    frameHooks.forEach((fn) => fn());
  }
  gsap.ticker.add(frame);

  // ---------- projection helpers for the callouts and the page reveal ----------
  const v = new THREE.Vector3();
  function toScreen(obj, x, y, z) {
    v.set(x, y, z); obj.localToWorld(v); v.project(camera);
    return { x: (v.x * 0.5 + 0.5) * canvas.clientWidth, y: (-v.y * 0.5 + 0.5) * canvas.clientHeight };
  }
  function anchors(i = cur) {
    const k = cases[i]; if (!k) return null;
    k.group.updateMatrixWorld(true);
    const corners = [[-W / 2, H / 2, T / 2], [W / 2, H / 2, T / 2], [-W / 2, -H / 2, T / 2], [W / 2, -H / 2, T / 2], [-W / 2, H / 2, -T / 2], [-W / 2, -H / 2, -T / 2]].map(([x, y, z]) => toScreen(k.body, x, y, z));
    const xs = corners.map((p) => p.x), ys = corners.map((p) => p.y);
    const rect = { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) };
    const pts = [...corners, ...[[-W / 2, H / 2, -T / 2], [W / 2, H / 2, -T / 2], [W / 2, -H / 2, -T / 2], [-W / 2, -H / 2, -T / 2]].map(([x, y, z]) => toScreen(k.body, x, y, z)),
      ...[[0, H / 2], [W - 0.012, H / 2], [W - 0.012, -H / 2], [0, -H / 2]].map(([x, y]) => toScreen(k.lid, x, y, 0.007))].map((q) => [q.x, q.y]);
    rect.cx = (rect.l + rect.r) / 2; rect.cy = (rect.t + rect.b) / 2; rect.w = rect.r - rect.l; rect.h = rect.b - rect.t;
    const bx = W - 0.012 - 0.028 - 0.6; // booklet centre in lid space
    return {
      rect, hull: hull2d(pts),
      num: toScreen(k.lid, bx - 0.5, 0.57, 0.0),
      sticker: toScreen(k.lid, bx - 0.6 + 1.2 * 0.82, 0.6 - 1.2 * 0.55, 0.0),
      disc: toScreen(k.discG, 0.36, -0.32, 0.004),
      spine: toScreen(k.body, -W / 2, -0.3, 0),
      title: toScreen(k.lid, bx - 0.3, -0.24, 0.0),
    };
  }

  // ---------- focus (st.f runs freely; the shelf wraps) ----------
  let cur = 0, tgt = 0, settleT = null, focusTween = null;
  const OPEN = 0.36;
  const nearest = (i) => { const base = Math.round(st.f); let d = wrap(i) - wrap(base); d -= n * Math.round(d / n); return base + d; };
  function closeOthers(i) {
    cases.forEach((k) => { if (k.i !== i && (k.st.open > 0 || k.st.out > 0)) gsap.to(k.st, { open: 0, out: 0, duration: 0.6, ease: 'power2.inOut', overwrite: 'auto' }); });
  }
  function setCur(i) { if (i !== cur) { cur = i; onFocus?.(i); closeOthers(i); } }
  function focusTo(v, { instant = false } = {}) {
    tgt = v; const i = wrap(v);
    setCur(i); closeOthers(i);
    focusTween?.kill(); clearTimeout(settleT);
    const dist = Math.abs(st.f - v);
    const done = () => {
      gsap.to(cases[i].st, { open: OPEN, duration: 1.1, ease: 'power3.inOut', overwrite: 'auto' });
      gsap.to(cases[i].st, { out: 1, duration: 1.5, ease: 'power3.inOut', delay: 0.2 });
      settleT = setTimeout(() => onSettle?.(i), 380);
    };
    if (instant) { st.f = v; done(); return; }
    focusTween = gsap.to(st, { f: v, duration: Math.min(1.35, 0.9 + dist * 0.1), ease: 'power3.out', onComplete: done });
  }
  const focus = (i, o) => focusTo(nearest(i), o);
  const step = (dir) => focusTo((focusTween?.isActive() ? tgt : Math.round(st.f)) + dir);

  // wheel: one notch, one case (a trackpad swipe adds up to the same)
  let acc = 0, lastWheel = 0, coolUntil = 0;
  function wheel(delta) {
    const now = performance.now();
    if (now - lastWheel > 220) acc = 0;
    lastWheel = now;
    if (locked || now < coolUntil) return;
    acc += delta;
    if (Math.abs(acc) >= 36) { step(Math.sign(acc)); acc = 0; coolUntil = now + 360; }
  }

  // ---------- pointer: drag to browse, click to focus / open ----------
  const ray3 = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pickAt(x, y) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray3.setFromCamera(ndc, camera);
    const hit = ray3.intersectObjects(shelf.children, true).find((h) => h.object.visible && h.object.userData.index !== undefined);
    return hit ? hit.object.userData.index : -1;
  }
  let drag = null, locked = false, hovI = -1;
  function setHover(i) {
    if (i === hovI) return;
    if (hovI >= 0) gsap.to(cases[hovI].st, { hov: 0, duration: 0.8, ease: 'expo.out', overwrite: 'auto' });
    hovI = i;
    if (i >= 0) gsap.to(cases[i].st, { hov: 1, duration: 0.9, ease: 'expo.out', overwrite: 'auto' });
    onHover?.(i);
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (locked) return;
    drag = { x: e.clientX, y: e.clientY, f: st.f, moved: false, axis: 'x', t: performance.now(), last: 0, v: 0 };
  });
  addEventListener('pointermove', (e) => {
    if (!drag) {
      if (e.pointerType !== 'mouse') return;
      const h = !locked && e.target === canvas ? pickAt(e.clientX, e.clientY) : -1;
      if (e.target === canvas) canvas.style.cursor = h >= 0 ? 'pointer' : 'grab';
      setHover(h);
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 8) {
      drag.moved = true; drag.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      focusTween?.kill(); clearTimeout(settleT); canvas.setPointerCapture?.(e.pointerId); canvas.style.cursor = 'grabbing'; setHover(-1);
    }
    if (drag.moved) {
      const along = drag.axis === 'x' ? dx : dy;
      const per = drag.axis === 'x' ? canvas.clientWidth * (narrow ? 0.5 : 0.2) : canvas.clientHeight * 0.28;
      st.f = drag.f - along / per;
      const now = performance.now(); drag.v = (along - drag.last) / Math.max(1, now - drag.t) / per; drag.last = along; drag.t = now;
      setCur(wrap(st.f));
    }
  });
  addEventListener('pointerup', (e) => {
    if (!drag) return;
    const d = drag; drag = null; canvas.style.cursor = '';
    if (d.moved) { focusTo(Math.round(st.f - d.v * 180)); return; }
    if (locked) return;
    const hit = pickAt(e.clientX, e.clientY);
    if (hit < 0) return;
    if (hit === cur) onPick?.(hit); else focus(hit);
  });
  addEventListener('pointercancel', () => { drag = null; });
  document.addEventListener('pointerleave', () => setHover(-1));

  // ---------- open: the case flies away; back: it returns ----------
  function flyAway(i) {
    locked = true; clearTimeout(settleT); setHover(-1);
    const k = cases[i], s = k.st;
    const tl = gsap.timeline();
    tl.to(s, { out: 0, duration: 0.4, ease: 'power2.inOut', overwrite: 'auto' }, 0)
      .to(s, { open: 0, duration: 0.35, ease: 'power2.inOut' }, 0.1)
      .to(s, { hov: 0, duration: 0.3, ease: 'power2.out', overwrite: 'auto' }, 0)
      .to(s, { dz: 0.6, dy: 0.1, rx: 0.1, duration: 0.45, ease: 'sine.inOut' }, 0.15)
      .to(s, { ry: Math.PI * 1.25, dy: 3.2, dz: -9, dx: 1.2, rx: -0.4, s: 0.6, duration: 1.0, ease: 'power3.in' }, 0.42)
      .to(st, { spread: 2.6, duration: 1.0, ease: 'power2.in' }, 0.38)
      .to(st, { beam: 0.45, duration: 0.8 }, 0.4);
    return tl;
  }
  function flyBack(i) {
    const k = cases[i], s = k.st;
    cases.forEach((c) => Object.assign(c.st, c === k ? {} : { dx: 0, dy: 0, dz: 0, ry: 0, rx: 0, s: 1 }));
    st.f = nearest(i); tgt = st.f; cur = i;
    gsap.set(s, { ry: -Math.PI * 1.1, dy: 2.6, dz: -8, dx: -1.2, rx: 0.4, s: 0.6, open: 0, out: 0, hov: 0 });
    const tl = gsap.timeline({ onComplete: () => { locked = false; focusTo(st.f, { instant: true }); } });
    tl.to(st, { spread: 1, duration: 1.1, ease: 'expo.out' }, 0)
      .to(st, { beam: 1, duration: 1.2 }, 0)
      .to(s, { ry: 0, dy: 0, dz: 0, dx: 0, rx: 0, s: 1, duration: 1.5, ease: 'power4.out' }, 0.05);
    return tl;
  }

  // ---------- intro: the cases slide in from the dark, one after another ----------
  function intro() {
    const tl = gsap.timeline({ onComplete: () => focus(cur, { instant: true }) });
    tl.to(st, { beam: 1, duration: 1.6, ease: 'power2.out' }, 0);
    tl.to(st, { intro: 1, duration: 1.2 }, 0.2);
    cases.forEach((k) => {
      const d = Math.abs(offset(k.i));
      gsap.set(k.st, { dy: -2.6 - d * 0.2, ry: -1.2, rx: 0.6, s: 0.9 });
      tl.to(k.st, { dy: 0, ry: 0, rx: 0, s: 1, duration: 1.8, ease: 'expo.out' }, 0.15 + Math.min(d, 5) * 0.08);
    });
    return tl;
  }
  cases.forEach((k) => gsap.set(k.st, { dy: -3 }));

  // textures: the focused case and its neighbours first
  const cache = new Map();
  const loadImg = (src) => {
    if (!cache.has(src)) cache.set(src, new Promise((res) => {
      const im = new Image(); im.decoding = 'async'; im.src = src.replace('.webp', '-sm.webp');
      im.decode().then(() => res(im), () => res(null));
    }));
    return cache.get(src);
  };
  const order = cases.map((k) => k.i).sort((a, b) => Math.abs(offset(a)) - Math.abs(offset(b)));
  const first = Promise.all(order.slice(0, 3).map((i) => cases[i].paint(loadImg)));
  await Promise.race([first, new Promise((r) => setTimeout(r, 2500))]);
  (async () => { for (const i of order.slice(3)) await cases[i].paint(loadImg); })();

  await renderer.compileAsync?.(scene, camera).catch(() => {});
  cases.forEach((k) => place(k, 0));
  renderer.render(scene, camera);
  onReady?.();

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 });
  io.observe(canvas);
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { fit(); onSettle?.(cur); }, 140); });

  return {
    intro, focus, flyAway, flyBack, anchors,
    cover: (i) => cases[i]?.cover.cv,
    next: () => step(1), prev: () => step(-1), wheel,
    get index() { return cur; }, get locked() { return locked; }, get narrow() { return narrow; },
    onFrame(fn) { frameHooks.add(fn); return () => frameHooks.delete(fn); },
    pause() { running = false; }, resume() { running = true; },
    debug: { st, camera, scene, renderer, cases },
  };
}

// Surfaces for the floating objects. The fine plastic grain, paper fibre and scratches are the ones the
// shelf already baked in its worker (nothing is baked twice); the small tiles only these objects need
// (leather, woven cone, brushed metal) are drawn here. The PRINTS are drawn straight onto the front of
// each model: soft contact shadows where parts meet, moulding marks, wear and lettering.
import * as THREE from 'three';
import { heightToNormal } from './bake.js';

const TAU = Math.PI * 2;
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const random = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const fonts = () => { const cs = getComputedStyle(document.documentElement); return { serif: cs.getPropertyValue('--display').trim() || 'serif', sans: cs.getPropertyValue('--text').trim() || 'sans-serif' }; };

function texture(img, { srgb = false, tile = true, bitmap = false, channel = 0 } = {}) {
  const t = new THREE.Texture(img); t.needsUpdate = true; t.anisotropy = 8; t.channel = channel;
  if (bitmap) t.flipY = false; // the worker hands its bitmaps over already flipped
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (tile) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---------- tiles ----------
function leather() {
  const S = 192, c = canvas(S, S), g = c.getContext('2d'), rnd = random(11);
  g.fillStyle = '#4a4a4a'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 520; i++) {
    const x = rnd() * S, y = rnd() * S, r = 5 + rnd() * 6, a = rnd() * 3;
    for (const [ox, oy] of [[0, 0], [x < 12 ? S : -S, 0], [0, y < 12 ? S : -S]]) {
      const k = g.createRadialGradient(x + ox, y + oy, r * 0.3, x + ox, y + oy, r); k.addColorStop(0, 'rgba(190,190,190,.75)'); k.addColorStop(0.8, 'rgba(110,110,110,.5)'); k.addColorStop(1, 'rgba(40,40,40,.0)');
      g.fillStyle = k; g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.75, a, 0, TAU); g.fill();
    }
  }
  return heightToNormal(c, 1.1);
}
function weave() {
  const S = 128, n = 8, q = S / n, c = canvas(S, S), g = c.getContext('2d');
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const over = (x + y) % 2, k = over ? g.createLinearGradient(x * q, 0, x * q + q, 0) : g.createLinearGradient(0, y * q, 0, y * q + q);
    k.addColorStop(0, '#303030'); k.addColorStop(0.5, over ? '#c8c8c8' : '#a0a0a0'); k.addColorStop(1, '#303030');
    g.fillStyle = k; g.fillRect(x * q, y * q, q, q);
  }
  return heightToNormal(c, 0.8);
}
function brushed() {
  const S = 256, c = canvas(S, S), g = c.getContext('2d'), rnd = random(5);
  g.fillStyle = '#8c8c8c'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 1500; i++) { const v = rnd() < 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${0.04 + rnd() * 0.08})`; const w = 30 + rnd() * 200, x = rnd() * S, y = Math.floor(rnd() * S); g.fillRect(x, y, w, 1); g.fillRect(x - S, y, w, 1); }
  return c;
}

export function createTiles(surf) {
  const own = (k) => (surf?.[k] ? texture(surf[k], { bitmap: true }) : null);
  return { grain: own('plasticNormal'), scratch: own('scratchRough'), fibre: own('paperNormal'), leather: texture(leather()), weave: texture(weave()), brushed: texture(brushed()) };
}

// ---------- prints ----------
// Each is drawn in the model's own units with y up, over the box [x0, y0, x1, y1] of its front, and
// multiplies the plastic's colour, so white means untouched.
const soft = (g, w, a, draw, steps = 7) => { for (let i = steps; i > 0; i--) { g.lineWidth = (w * 2 * i) / steps; g.strokeStyle = `rgba(20,12,8,${a / steps})`; draw(); } };
const ring = (g, x, y, r) => () => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); };
const line = (g, ...p) => () => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const frame = (g, w, h, y = 0) => line(g, [-w / 2, y - h / 2], [w / 2, y - h / 2], [w / 2, y + h / 2], [-w / 2, y + h / 2], [-w / 2, y - h / 2]);
function text(g, s, x, y, size, { font = fonts().sans, weight = 600, align = 'left', color = 'rgba(18,12,8,.72)', turn = 0, gap = 0 } = {}) {
  g.save(); g.translate(x, y); g.rotate(turn); g.scale(size / 100, -size / 100); g.font = `${weight} 100px ${font}`; g.textAlign = align; g.fillStyle = color;
  if (gap && g.letterSpacing !== undefined) g.letterSpacing = `${gap}px`;
  g.fillText(s, 0, 0); g.restore();
}
function around(g, s, x, y, r, size, start, color) {
  const step = (size * 0.78) / r; [...s].forEach((ch, i) => { const a = start - i * step; text(g, ch, x + Math.cos(a) * r, y + Math.sin(a) * r, size, { turn: a - Math.PI / 2, align: 'center', color }); });
}
function wear(g, [x0, y0, x1, y1], n, seed) {
  const rnd = random(seed);
  for (let i = 0; i < n; i++) { const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0), a = rnd() * 3, l = 0.02 + rnd() * 0.09; g.lineWidth = 0.0015 + rnd() * 0.0015; g.strokeStyle = `rgba(20,14,10,${0.03 + rnd() * 0.07})`; line(g, [x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l])(); }
}

export const PRINTS = {
  case: { box: [-0.71, -0.625, 0.71, 0.625], paint(g) {
    soft(g, 0.035, 0.35, frame(g, 1.42, 1.25));
    soft(g, 0.045, 0.6, ring(g, 0.055, 0, 0.6));
    [0.2, 0.56].forEach((r) => soft(g, 0.013, 0.35, ring(g, 0.055, 0, r)));
    soft(g, 0.05, 0.6, ring(g, 0.055, 0, 0.09));
    soft(g, 0.02, 0.4, line(g, [-0.615, -0.62], [-0.615, 0.62]));
    around(g, 'MY WORKS  /  EMPTY CASE, PLEASE FILL', 0.055, 0, 0.245, 0.032, 2.75, 'rgba(18,12,8,.5)');
    text(g, 'PUSH', 0.055, 0.108, 0.026, { align: 'center', color: 'rgba(18,12,8,.55)' });
    wear(g, this.box, 46, 7);
  } },
  speaker: { box: [-0.5, -0.81, 0.5, 0.81], paint(g) {
    soft(g, 0.05, 0.3, frame(g, 1, 1.62));
    soft(g, 0.075, 0.75, ring(g, 0, -0.3, 0.385)); soft(g, 0.05, 0.7, ring(g, 0, 0.42, 0.19)); soft(g, 0.03, 0.7, ring(g, -0.33, 0.12, 0.06));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; soft(g, 0.014, 0.7, ring(g, Math.cos(a) * 0.42, -0.3 + Math.sin(a) * 0.42, 0.018), 4); }
    soft(g, 0.012, 0.6, ring(g, 0.36, 0.12, 0.019), 4);
    text(g, 'MY WORKS', -0.42, 0.7, 0.052, { font: fonts().serif, weight: 500 });
    text(g, 'MONITOR 5', 0.42, 0.7, 0.026, { align: 'right', gap: 6 }); text(g, 'ON', 0.36, 0.063, 0.023, { align: 'center' });
    text(g, 'BASS REFLEX', -0.33, 0.028, 0.017, { align: 'center', gap: 4 });
    wear(g, this.box, 24, 21);
  } },
  usb: { box: [-0.3, -0.77, 0.3, 0.25], paint(g) {
    soft(g, 0.05, 0.6, line(g, [-0.3, 0.235], [0.3, 0.235]));
    for (let i = 0; i < 5; i++) soft(g, 0.013, 0.6, line(g, [-0.14, -0.02 - i * 0.055], [0.14, -0.02 - i * 0.055]), 4);
    soft(g, 0.014, 0.6, ring(g, 0, 0.11, 0.028), 4);
    text(g, '64', 0, -0.47, 0.2, { font: fonts().serif, weight: 500, align: 'center' }); text(g, 'GIGABYTES', 0, -0.545, 0.034, { align: 'center', gap: 8 });
    text(g, 'MY WORKS', 0, -0.618, 0.034, { align: 'center', gap: 8, color: 'rgba(18,12,8,.5)' });
    wear(g, this.box, 26, 33);
  } },
  cassette: { box: [-0.75, -0.48, 0.75, 0.48], paint(g) {
    soft(g, 0.035, 0.3, frame(g, 1.5, 0.96));
    soft(g, 0.028, 0.55, frame(g, 1.32, 0.64, 0.1));
    soft(g, 0.03, 0.6, line(g, [-0.53, -0.47], [-0.465, -0.225], [0.465, -0.225], [0.53, -0.47]));
    [[-0.68, 0.41], [0.68, 0.41], [-0.68, -0.41], [0.68, -0.41]].forEach(([x, y]) => soft(g, 0.018, 0.7, ring(g, x, y, 0.028), 4));
    [[-0.36, -0.36, 0.03], [0.36, -0.36, 0.03], [-0.17, -0.38, 0.03], [0.17, -0.38, 0.03]].forEach(([x, y, r]) => soft(g, 0.012, 0.5, ring(g, x, y, r), 4));
    text(g, 'C 60', 0, -0.33, 0.05, { align: 'center' }); text(g, 'NORMAL BIAS', 0, -0.435, 0.022, { align: 'center', gap: 6 });
    wear(g, this.box, 40, 45);
  } },
};
export function printTexture(kind, px) {
  const p = PRINTS[kind], [x0, y0, x1, y1] = p.box, k = px / Math.max(x1 - x0, y1 - y0);
  const c = canvas(Math.round((x1 - x0) * k), Math.round((y1 - y0) * k)), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.setTransform(k, 0, 0, -k, -x0 * k, y1 * k); g.lineJoin = 'round'; p.paint(g);
  g.lineWidth = 6 / k; g.strokeStyle = '#fff'; frame(g, x1 - x0, y1 - y0, (y0 + y1) / 2)(); // a clear border, so the sides stay bare
  return texture(c, { srgb: true, tile: false, channel: 1 });
}

// the cassette's paper label
export function labelTexture() {
  const c = canvas(1024, 488), g = c.getContext('2d'), { serif, sans } = fonts(), rnd = random(77);
  g.fillStyle = '#efe7d6'; g.fillRect(0, 0, 1024, 488);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(90,60,30,${rnd() * 0.07})`; g.fillRect(rnd() * 1024, rnd() * 488, 1 + rnd() * 5, 1); }
  [['#b5531c', 372, 30], ['#d99a4e', 402, 16], ['#16130f', 424, 8]].forEach(([col, y, h]) => { g.fillStyle = col; g.fillRect(0, y, 1024, h); });
  g.fillStyle = '#16130f'; g.fillRect(36, 34, 74, 74); g.fillStyle = '#efe7d6'; g.font = `700 62px ${sans}`; g.textAlign = 'center'; g.fillText('A', 73, 93); g.textAlign = 'left';
  g.fillStyle = '#16130f'; g.font = `400 86px ${serif}`; g.fillText('MY WORKS', 134, 100);
  g.fillStyle = 'rgba(22,19,15,.5)'; g.fillRect(134, 116, 850, 2.5);
  g.fillStyle = '#16130f'; g.font = `600 24px ${sans}`; g.textAlign = 'right'; g.fillText('SIDE ONE', 984, 62); g.fillText('30 MIN', 984, 94);
  g.font = `600 20px ${sans}`; g.fillText('PLAY ▸', 984, 470); g.textAlign = 'left'; g.fillText('STEREO', 40, 470);
  // tape-length marks under the window
  for (let i = 0; i <= 20; i++) { g.fillStyle = 'rgba(22,19,15,.7)'; g.fillRect(352 + i * 16, 352, 2, i % 5 ? 7 : 13); }
  g.lineWidth = 7; g.strokeStyle = 'rgba(40,24,12,.12)'; g.strokeRect(0, 0, 1024, 488);
  return texture(c, { srgb: true, tile: false });
}

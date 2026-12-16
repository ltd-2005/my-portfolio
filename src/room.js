// The room behind the shelf: a plaster wall with a window onto the night sky, and loose stacks of
// CD cases lying on the table. Everything is drawn once into small canvases; the stacks are one
// InstancedMesh, so the whole room adds only a handful of draw calls.
import * as THREE from 'three';

const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

function plasterTexture(level) {
  const s = level >= 2 ? 512 : 256, [c, g] = cnv(s, s);
  g.fillStyle = '#2a241f'; g.fillRect(0, 0, s, s);
  const img = g.getImageData(0, 0, s, s), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 26; d[i] += n; d[i + 1] += n * 0.92; d[i + 2] += n * 0.85; }
  g.putImageData(img, 0, 0);
  // soft trowel patches
  for (let k = 0; k < 60; k++) {
    const x = rnd() * s, y = rnd() * s, r = 20 + rnd() * 70, gr = g.createRadialGradient(x, y, 0, x, y, r);
    const a = 0.05 + rnd() * 0.07; gr.addColorStop(0, rnd() > 0.5 ? `rgba(70,58,48,${a})` : `rgba(12,10,8,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

function skyTexture(level) {
  const w = level >= 2 ? 1536 : 1024, h = w / 2, [c, g] = cnv(w, h);
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#03050b'); gr.addColorStop(0.55, '#0a1222'); gr.addColorStop(0.82, '#1a2236'); gr.addColorStop(1, '#2c2630');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  // stars, denser and smaller up high
  for (let k = 0; k < w * 0.35; k++) {
    const x = rnd() * w, y = Math.pow(rnd(), 1.4) * h * 0.78, r = rnd() < 0.04 ? 1.6 : 0.4 + rnd() * 0.8;
    g.fillStyle = `rgba(${220 + rnd() * 35},${225 + rnd() * 30},255,${0.35 + rnd() * 0.65})`; g.beginPath(); g.arc(x, y, r * w / 2048, 0, 7); g.fill();
  }
  // moon with a soft halo
  const mx = w * 0.62, my = h * 0.26, mr = w * 0.022;
  const halo = g.createRadialGradient(mx, my, mr, mx, my, mr * 9); halo.addColorStop(0, 'rgba(190,205,235,.28)'); halo.addColorStop(1, 'rgba(190,205,235,0)');
  g.fillStyle = halo; g.fillRect(mx - mr * 9, my - mr * 9, mr * 18, mr * 18);
  g.fillStyle = '#e9ecf2'; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill();
  g.fillStyle = 'rgba(160,170,190,.35)'; [[-.3, -.2, .28], [.25, .2, .2], [.1, -.4, .13]].forEach(([dx, dy, r]) => { g.beginPath(); g.arc(mx + dx * mr, my + dy * mr, r * mr, 0, 7); g.fill(); });
  // a far skyline with a few lit windows
  let x = 0; const base = h;
  while (x < w) {
    const bw = w * (0.02 + rnd() * 0.05), bh = h * (0.06 + rnd() * 0.16);
    g.fillStyle = '#07080c'; g.fillRect(x, base - bh, bw + 1, bh);
    for (let k = 0; k < bw * bh / 900; k++) if (rnd() < 0.5) { g.fillStyle = `rgba(255,${180 + rnd() * 50},${110 + rnd() * 60},${0.4 + rnd() * 0.5})`; g.fillRect(x + rnd() * (bw - 3), base - bh + 4 + rnd() * (bh - 8), 2 * w / 2048, 3 * w / 2048); }
    x += bw;
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function coverTexture() {
  // a generic grey cover (title block and image area) tinted per instance with instanceColor
  const [c, g] = cnv(256, 256);
  g.fillStyle = '#d8d2c8'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#8c857b'; g.fillRect(18, 18, 220, 150);
  g.fillStyle = '#5d574f'; g.fillRect(18, 184, 140, 22); g.fillRect(18, 214, 90, 8);
  g.fillStyle = '#b3aca1'; g.fillRect(18, 232, 200, 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildRoom({ parent, floorY, W, H, T, level }) {
  seed = 7;
  const room = new THREE.Group(); parent.add(room);
  const wallG = new THREE.Group(); room.add(wallG);
  // ---- wall with a window opening (in the table's own frame, so it stays square to it) ----
  const WALL_Z = -3.4, WX0 = 0.75, WX1 = 4.35, WY0 = floorY + 1.45, WY1 = floorY + 3.7;
  const shape = new THREE.Shape(); shape.moveTo(-12, floorY - 0.2); shape.lineTo(12, floorY - 0.2); shape.lineTo(12, floorY + 9); shape.lineTo(-12, floorY + 9); shape.closePath();
  const hole = new THREE.Path(); hole.moveTo(WX0, WY0); hole.lineTo(WX0, WY1); hole.lineTo(WX1, WY1); hole.lineTo(WX1, WY0); hole.closePath(); shape.holes.push(hole);
  const plaster = plasterTexture(level); plaster.repeat.set(0.28, 0.28);
  const wall = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ map: plaster, roughness: 0.95, metalness: 0, envMapIntensity: 0.15 }));
  wall.position.z = WALL_Z; wall.receiveShadow = true; wallG.add(wall);
  // skirting board along the floor line
  const wood = new THREE.MeshStandardMaterial({ color: 0x241c16, roughness: 0.62, envMapIntensity: 0.3 });
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(24, 0.16, 0.04), wood); skirt.position.set(0, floorY + 0.08, WALL_Z + 0.02); skirt.receiveShadow = true; wallG.add(skirt);
  // window: deep reveal, frame, a cross bar and a sill
  const D = 0.28, F = 0.07, ww = WX1 - WX0, wh = WY1 - WY0, cx = (WX0 + WX1) / 2, cy = (WY0 + WY1) / 2;
  const reveal = new THREE.MeshStandardMaterial({ map: plaster, color: 0xb8aea4, roughness: 0.95, envMapIntensity: 0.15 });
  const box = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; wallG.add(b); return b; };
  box(ww + 0.02, 0.02, D, cx, WY1 + 0.01, WALL_Z - D / 2, reveal); box(0.02, wh, D, WX0 - 0.01, cy, WALL_Z - D / 2, reveal); box(0.02, wh, D, WX1 + 0.01, cy, WALL_Z - D / 2, reveal);
  const fz = WALL_Z - D + 0.04;
  box(ww, F, 0.06, cx, WY1 - F / 2, fz, wood); box(ww, F, 0.06, cx, WY0 + F / 2, fz, wood);
  box(F, wh, 0.06, WX0 + F / 2, cy, fz, wood); box(F, wh, 0.06, WX1 - F / 2, cy, fz, wood);
  box(0.035, wh - F * 2, 0.05, cx, cy, fz + 0.005, wood); box(ww - F * 2, 0.035, 0.05, cx, cy + wh * 0.12, fz + 0.005, wood);
  box(ww + 0.36, 0.06, D + 0.16, cx, WY0 - 0.03, WALL_Z - D / 2 + 0.08, wood);
  // the night outside, far enough back to shift a little as the camera moves
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), new THREE.MeshBasicMaterial({ map: skyTexture(level), toneMapped: false }));
  sky.position.set(cx + 0.6, cy + 0.4, WALL_Z - 6); wallG.add(sky);

  // ---- loose stacks of CD cases lying on the table, behind the shelf line ----
  const STACKS = [[-3.6, -1.7, 6, 0.3], [-1.4, -2.5, 4, -0.5], [1.55, -1.9, 5, 0.9], [3.3, -2.7, 3, 0.2], [5.4, -1.6, 7, -0.25], [-5.9, -2.2, 4, 1.2], [0.2, -3.0, 2, -1.0], [-1.5, -0.95, 4, 0.35], [1.95, -0.85, 3, -0.4]];
  const count = STACKS.reduce((a, s) => a + s[2], 0);
  const geo = new THREE.BoxGeometry(W, T, H);
  const mat = new THREE.MeshStandardMaterial({ map: coverTexture(), roughness: 0.3, envMapIntensity: 0.7 });
  const inst = new THREE.InstancedMesh(geo, mat, count); inst.castShadow = true; inst.receiveShadow = true;
  const TINTS = [0xc26a3a, 0x3d5a80, 0x8a8f5c, 0xd9b26a, 0x6b3f5c, 0x2f6f66, 0xb8b2a8, 0x9c3b2e, 0x506070, 0xe0c9a6];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s1 = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  let k = 0;
  STACKS.forEach(([x, z, n, rot]) => {
    for (let j = 0; j < n; j++) {
      e.set(0, rot + (rnd() - 0.5) * 0.35, 0); q.setFromEuler(e);
      p.set(x + (rnd() - 0.5) * 0.12, floorY + T / 2 + j * (T + 0.002), z + (rnd() - 0.5) * 0.12);
      m4.compose(p, q, s1); inst.setMatrixAt(k, m4);
      inst.setColorAt(k, col.set(TINTS[(rnd() * TINTS.length) | 0]).multiplyScalar(0.75)); k++;
    }
  });
  inst.instanceMatrix.needsUpdate = true; inst.instanceColor.needsUpdate = true;
  room.add(inst);
  return { room, wall: wallG, textures: [plaster, sky.material.map, mat.map] };
}

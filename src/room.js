// The room behind the shelf: a plaster wall with a window onto the night sky, and loose stacks of
// CD cases lying on the table. The window and the case are small models (public/models, made by
// scripts/prep-models.mjs; both CC-BY-4.0, credited in the README); the cases' prints are drawn here,
// six designs in one atlas, and the stacks are one InstancedMesh.
// Models: "Window" by adventurer (sketchfab.com/ahmagh2e); "PS1 Case" by Macky (sketchfab.com/mackydesign).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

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

// Six closed cases in one atlas (3 x 2 cells), each cell in the PS1 case model's own UV layout:
// back print (left half) and front print (right half) on top, then the plastic edge and two spines.
const PRINTS = [
  ['#c26a3a', 'SALTLINE'], ['#3d5a80', 'HAVENLICHT'], ['#8a8f5c', 'HOLLOWMERE'],
  ['#d9b26a', 'LAMPBLACK'], ['#6b3f5c', 'RUTE'], ['#2f6f66', 'VALCOURT'],
];
function caseAtlas(level) {
  const C = level >= 2 ? 512 : 256, [c, g] = cnv(C * 3, C * 2), h = C / 2;
  // the model's UVs run right to left on the covers and upside down on one spine, so those prints are
  // drawn mirrored or turned to read the right way on the case
  const mirrored = (x, y, w, hh, draw) => { g.save(); g.translate(x + w, y); g.scale(-1, 1); draw(w, hh); g.restore(); };
  const turned = (x, y, w, hh, draw) => { g.save(); g.translate(x + w, y + hh); g.rotate(Math.PI); draw(w, hh); g.restore(); };
  const upright = (x, y, w, hh, draw) => { g.save(); g.translate(x, y); draw(w, hh); g.restore(); };
  PRINTS.forEach(([tone, name], k) => {
    g.save(); g.translate((k % 3) * C, ((k / 3) | 0) * C);
    g.fillStyle = '#0c0b0b'; g.fillRect(0, 0, C, C);
    // front: a black band on the left with the label running up it, art on the right
    mirrored(h, 0, h, h, (w) => {
      const bw = w * 0.13, gr = g.createLinearGradient(0, 0, w, w); gr.addColorStop(0, tone); gr.addColorStop(1, '#141210');
      g.fillStyle = gr; g.fillRect(0, 0, w, w);
      g.fillStyle = 'rgba(255,255,255,.08)';
      for (let y = 6; y < w; y += 7) for (let x = bw + 4; x < w; x += 7) { const r = 2.6 * (1 - y / w); if (r > 0.3) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }
      g.fillStyle = '#0c0b0b'; g.fillRect(0, 0, bw, w);
      g.save(); g.translate(bw * 0.62, w - 8); g.rotate(-Math.PI / 2); g.fillStyle = '#ede9e3';
      g.font = `600 ${bw * 0.55}px system-ui, sans-serif`; g.fillText('MY WORKS', 0, 0); g.restore();
      g.fillStyle = '#ede9e3'; g.font = `700 ${w * 0.11}px system-ui, sans-serif`;
      g.fillText(name, bw + w * 0.06, w * 0.86, w - bw - w * 0.1);
    });
    // back: dark with text lines and a small picture block
    mirrored(0, 0, h, h, (w) => {
      g.fillStyle = '#151312'; g.fillRect(0, 0, w, w);
      g.fillStyle = tone; g.globalAlpha = 0.6; g.fillRect(w * 0.1, w * 0.12, w * 0.5, w * 0.32); g.globalAlpha = 1;
      g.fillStyle = 'rgba(237,233,227,.35)'; for (let y = w * 0.55; y < w * 0.9; y += w * 0.05) g.fillRect(w * 0.1, y, w * (0.5 + ((y * 7) % 30) / 100), w * 0.016);
    });
    // plastic edge (hinge sides): smoky clear plastic with faint ridges
    const ey0 = C * 0.705, ey1 = C * 0.785;
    g.fillStyle = '#2a2a2e'; g.fillRect(0, ey0, C, ey1 - ey0);
    g.fillStyle = 'rgba(255,255,255,.12)'; for (let x = 0; x < C; x += 9) g.fillRect(x, ey0, 2, ey1 - ey0);
    // spines
    const spine = (w, hh) => {
      g.fillStyle = '#0e0d0c'; g.fillRect(0, 0, w, hh);
      g.fillStyle = tone; g.fillRect(0, 0, w * 0.06, hh);
      g.fillStyle = '#ede9e3'; g.font = `600 ${hh * 0.5}px system-ui, sans-serif`; g.textBaseline = 'middle';
      g.fillText(name, w * 0.12, hh / 2); g.textAlign = 'right'; g.fillStyle = 'rgba(237,233,227,.6)';
      g.fillText('MY WORKS', w * 0.96, hh / 2); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    };
    upright(0, C * 0.805, C, C * 0.09, spine);
    turned(0, C * 0.91, C, C * 0.088, spine);
    g.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4;
  return t;
}

const loader = new GLTFLoader();
export const loadModel = (url) => new Promise((res) => loader.load(url, (g) => res(g.scene), undefined, () => res(null)));

export function buildRoom({ parent, floorY, W, H, T, level }) {
  seed = 7;
  const room = new THREE.Group(); parent.add(room);
  const wallG = new THREE.Group(); room.add(wallG);
  // ---- wall with a window opening (in the table's own frame, so it stays square to it) ----
  const WALL_Z = -7.8, WIN_W = 2.37 * (2.25 / 2.27), WX0 = 2.55 - WIN_W / 2, WX1 = 2.55 + WIN_W / 2, WY0 = floorY + 1.45, WY1 = floorY + 3.7;
  const shape = new THREE.Shape(); shape.moveTo(-12, floorY - 0.2); shape.lineTo(12, floorY - 0.2); shape.lineTo(12, floorY + 9); shape.lineTo(-12, floorY + 9); shape.closePath();
  const hole = new THREE.Path(); hole.moveTo(WX0, WY0); hole.lineTo(WX0, WY1); hole.lineTo(WX1, WY1); hole.lineTo(WX1, WY0); hole.closePath(); shape.holes.push(hole);
  const plaster = plasterTexture(level); plaster.repeat.set(0.28, 0.28);
  const wall = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ map: plaster, roughness: 0.95, metalness: 0, envMapIntensity: 0.15 }));
  wall.position.z = WALL_Z; wall.receiveShadow = true; wallG.add(wall);
  // the wall itself is a photogrammetry scan of an old painted wall (the flat plaster above is its
  // stand-in until it loads). The scan has no opening, so the window's rectangle is cut out in its shader.
  const wallReady = loadModel(`${import.meta.env.BASE_URL}models/wall.glb`).then((scan) => {
    if (!scan) return false;
    const bb = new THREE.Box3().setFromObject(scan), k = 24 / (bb.max.z - bb.min.z);
    const holder = new THREE.Group(); holder.rotation.y = -Math.PI / 2; holder.scale.setScalar(k);
    scan.position.set(-bb.max.x, -bb.min.y, -(bb.min.z + bb.max.z) / 2); holder.add(scan);
    holder.position.set(0, floorY - 0.2, WALL_Z + 0.04);
    const hole = { value: new THREE.Vector4(WX0, WY0, WX1, WY1) }, inv = { value: new THREE.Matrix4() };
    scan.traverse((o) => {
      if (!o.isMesh) return;
      o.receiveShadow = true; o.castShadow = false;
      const m = o.material; m.color.setHex(0x51473f); m.envMapIntensity = 0.15;
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uHole = hole; sh.uniforms.uInv = inv;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
          .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform vec4 uHole; uniform mat4 uInv;')
          .replace('void main() {', 'void main() {\n  vec3 lp = (uInv * vec4(vWp, 1.0)).xyz;\n  if (lp.x > uHole.x && lp.x < uHole.z && lp.y > uHole.y && lp.y < uHole.w) discard;');
      };
    });
    holder.traverse((o) => o.layers.set(1));
    wallG.add(holder); wall.visible = false;
    wallG.updateWorldMatrix(true, true); inv.value.copy(wallG.matrixWorld).invert();
    return true;
  });
  // skirting board along the floor line
  const wood = new THREE.MeshStandardMaterial({ color: 0x241c16, roughness: 0.62, envMapIntensity: 0.3 });
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(24, 0.16, 0.04), wood); skirt.position.set(0, floorY + 0.08, WALL_Z + 0.02); skirt.receiveShadow = true; wallG.add(skirt);
  // window: deep reveal, frame, a cross bar and a sill
  const D = 0.28, F = 0.07, ww = WX1 - WX0, wh = WY1 - WY0, cx = (WX0 + WX1) / 2, cy = (WY0 + WY1) / 2;
  const reveal = new THREE.MeshStandardMaterial({ map: plaster, color: 0xb8aea4, roughness: 0.95, envMapIntensity: 0.15 });
  const box = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; wallG.add(b); return b; };
  box(ww + 0.02, 0.02, D, cx, WY1 + 0.01, WALL_Z - D / 2, reveal); box(0.02, wh, D, WX0 - 0.01, cy, WALL_Z - D / 2, reveal); box(0.02, wh, D, WX1 + 0.01, cy, WALL_Z - D / 2, reveal);
  // the window itself is a model; it arrives a moment later and the wall is baked again
  const windowReady = loadModel(`${import.meta.env.BASE_URL}models/window.glb`).then((win) => {
    if (!win) return false;
    const k = wh / 2.27; win.scale.setScalar(k); win.position.set(cx, WY0, WALL_Z - D + 0.07);
    win.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.layers.set(1); if (o.material.transparent) o.renderOrder = 1; } o.layers.set(1); });
    wallG.add(win); return true;
  });
  box(ww + 0.36, 0.06, D + 0.16, cx, WY0 - 0.03, WALL_Z - D / 2 + 0.08, wood);
  // the night outside, far enough back to shift a little as the camera moves
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), new THREE.MeshBasicMaterial({ map: skyTexture(level), toneMapped: false }));
  sky.position.set(cx + 0.6, cy + 0.4, WALL_Z - 6); wallG.add(sky);

  // ---- loose stacks of CD cases lying on the table, behind the shelf line ----
  const STACKS = [[-4.6, -6.3, 6, 0.3], [-2.5, -6.9, 4, -0.5], [-0.6, -6.3, 5, 0.9], [1.4, -7.0, 3, 0.2], [3.2, -6.4, 7, -0.25], [5.2, -6.9, 4, 1.2], [-6.4, -7.0, 5, -0.6]];
  const count = STACKS.reduce((a, s) => a + s[2], 0);
  const mat = new THREE.MeshStandardMaterial({ map: caseAtlas(level), roughness: 0.32, envMapIntensity: 0.7 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aCell;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n  vMapUv = vMapUv * vec2(1.0 / 3.0, 0.5) + aCell;');
  };
  const cells = new Float32Array(count * 2);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s1 = new THREE.Vector3(1, 1, 1);
  const mats = [];
  let k = 0;
  STACKS.forEach(([x, z, n, rot]) => {
    for (let j = 0; j < n; j++) {
      e.set(0, rot + (rnd() - 0.5) * 0.35, 0); q.setFromEuler(e);
      p.set(x + (rnd() - 0.5) * 0.12, floorY + T / 2 + j * (T + 0.002), z + (rnd() - 0.5) * 0.12);
      mats.push(m4.compose(p, q, s1).clone());
      const c = (rnd() * 6) | 0; cells[k * 2] = (c % 3) / 3; cells[k * 2 + 1] = ((c / 3) | 0) / 2; k++;
    }
  });
  // the case model is a 1 x 0.076 x 1 box with its front facing -y; lay it front up at the shelf cases' size
  const stacksReady = loadModel(`${import.meta.env.BASE_URL}models/ps1-case.glb`).then((sc) => {
    let geo = null; sc?.traverse((o) => { if (o.isMesh && !geo) geo = o.geometry.clone(); });
    if (!geo) geo = new THREE.BoxGeometry(1, 0.076, 1).translate(0, -0.038, 0);
    geo.translate(0, 0.038, 0).rotateX(Math.PI).scale(W, T / 0.076, H);
    geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));
    const inst = new THREE.InstancedMesh(geo, mat, count); inst.castShadow = true; inst.receiveShadow = true;
    mats.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.name = 'stacks'; inst.instanceMatrix.needsUpdate = true;
    room.add(inst); return inst;
  });
  return { room, wall: wallG, textures: [plaster, sky.material.map, mat.map], ready: Promise.all([wallReady, windowReady, stacksReady]) };
}

// The floating objects' models: an open empty CD case, a shut one, discs, a speaker, a USB stick, a
// cassette and headphones, in the plastics, metal and clear lids of the shelf's cases.
// Each kind is modelled from many small parts at a high segment count, then its parts are merged into
// one geometry per material, so an object costs a handful of draw calls and every copy shares them.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TONES = { black: 0x26262a, cream: 0xe4dccb, orange: 0xd0581f, blue: 0x5f80d8, sage: 0x86a081, red: 0xb03526 };
const TAU = Math.PI * 2;

// ---------- materials ----------
// the playing side of a disc: brushed silver plus the rainbow of a diffraction grating, worked out
// from the angle between the grooves, the viewer and three fixed lights, so it sweeps as the disc turns
const discMaterial = (tint, k) => new THREE.ShaderMaterial({
  toneMapped: false, uniforms: { uTint: { value: new THREE.Color(tint) }, uK: k },
  vertexShader: `varying vec3 vP; varying vec3 vW; varying vec3 vR; varying vec3 vN;
    void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
      vR = mat3(modelMatrix) * vec3(position.xy, 0.0); vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform vec3 uTint; uniform float uK; varying vec3 vP; varying vec3 vW; varying vec3 vR; varying vec3 vN;
    vec3 spectrum(float nm){ float x = (nm - 400.0) / 300.0; vec3 d = 3.6 * (x - vec3(0.74, 0.5, 0.24)); return max(1.0 - d * d, 0.0); }
    vec3 lobe(vec3 L, vec3 V, vec3 rad, vec3 tan_){
      vec3 S = L + V; float across = dot(tan_, S), along = abs(dot(rad, S)) * 1600.0;
      float spoke = exp(-across * across * 11.0); vec3 c = vec3(0.0);
      for (int n = 1; n <= 4; n++) c += spectrum(along / float(n)) / (0.8 + 0.4 * float(n));
      return c * spoke + vec3(0.5) * exp(-across * across * 90.0);
    }
    void main(){
      vec3 V = normalize(cameraPosition - vW), N = normalize(vN), rad = normalize(vR), t = cross(N, rad);
      vec3 R = reflect(-V, N); float r = length(vP.xy);
      vec3 base = mix(vec3(0.34, 0.35, 0.38), vec3(0.8, 0.81, 0.84), smoothstep(-0.7, 0.8, R.y - R.x * 0.5));
      base *= 0.97 + 0.03 * sin(r * 520.0) * (1.0 - smoothstep(0.0, 1.0, fwidth(r) * 260.0));
      base *= 1.0 - 0.18 * smoothstep(0.004, 0.0, abs(r - 0.52));
      vec3 c = base * uTint;
      c += 0.5 * lobe(normalize(vec3(-0.7, 0.8, 0.6)), V, rad, t) + 0.36 * lobe(normalize(vec3(0.9, 0.2, 0.7)), V, rad, t);
      gl_FragColor = vec4(c / (1.0 + c * 0.22) * uK, 1.0);
      #include <colorspace_fragment>
    }`,
});
// clear plastic, unlit like the shelf's lids: nearly nothing face on, brighter at grazing edges, and
// one slim pair of diagonal glints that slides as the object turns
const glassMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false,
  vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV;
    void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV;
    float band(float d, float w){ float s = fwidth(d) + 0.002; return smoothstep(w + s, w - s, abs(d)); }
    void main(){ vec3 N = normalize(vN), V = normalize(vV); if (dot(N, V) < 0.0) N = -N;
      float fr = pow(1.0 - dot(N, V), 2.5); vec3 R = reflect(-V, N);
      float d = vP.x * 0.8 + vP.y * 0.5 + R.x * 1.6 + 0.35;
      float g = band(d, 0.05) * 0.42 + band(d - 0.12, 0.014) * 0.42;
      gl_FragColor = vec4(mix(vec3(0.62, 0.7, 0.74), vec3(1.0), g), clamp(0.13 + fr * 0.55 + g, 0.0, 0.85));
      #include <colorspace_fragment>
    }`,
});

function labelTexture() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
  const g = cv.getContext('2d'), cs = getComputedStyle(document.documentElement);
  const serif = cs.getPropertyValue('--display').trim() || 'serif', sans = cs.getPropertyValue('--text').trim() || 'sans-serif';
  g.fillStyle = '#efe8d8'; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = '#b5531c'; g.fillRect(0, 400, 1024, 34); g.fillStyle = '#16130f'; g.fillRect(0, 446, 1024, 14);
  g.font = `600 84px ${sans}`; g.fillText('A', 46, 116);
  g.font = `400 92px ${serif}`; g.fillText('MY WORKS', 140, 118);
  g.fillStyle = 'rgba(22,19,15,.45)'; g.fillRect(140, 140, 838, 3);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function createMaterials() {
  const plastic = (color, o) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.4, clearcoat: 0.55, clearcoatRoughness: 0.22, ...o });
  const discK = { value: 1 };
  const shared = {
    black: plastic(0x1b1b1e), hub: plastic(0x3a3a40, { roughness: 0.3 }),
    white: plastic(0xe9e6df), orange: plastic(TONES.orange),
    steel: new THREE.MeshStandardMaterial({ color: 0xc4c7cc, roughness: 0.27, metalness: 1 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.75 }),
    cone: new THREE.MeshStandardMaterial({ color: 0x2a2a2d, roughness: 0.6, side: THREE.DoubleSide }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.55 }),
    glass: glassMaterial(),
    label: new THREE.MeshStandardMaterial({ map: labelTexture(), roughness: 0.75 }),
  };
  const tones = {}, discs = {};
  const DISC_TINT = { cream: 0xfff6e6, orange: 0xffdcb8, blue: 0xc9d8ff, sage: 0xd6efdc };
  return {
    discK,
    get(slot, tone) {
      if (slot === 'tone') return (tones[tone] ||= plastic(TONES[tone]));
      if (slot === 'disc') return (discs[tone] ||= discMaterial(DISC_TINT[tone] || 0xffffff, discK));
      return shared[slot];
    },
  };
}

// ---------- geometry helpers ----------
const box = (w, h, d, r = 0.01, s = 4) => new RoundedBoxGeometry(w, h, d, s, r);
const torus = (r, t, a = 24, b = 128, arc = TAU) => new THREE.TorusGeometry(r, t, a, b, arc);
const cyl = (r, h, s = 48, r2 = r) => new THREE.CylinderGeometry(r, r2, h, s).rotateX(Math.PI / 2); // axis along z
const lathe = (pts, s = 128) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), s).rotateX(Math.PI / 2); // y becomes z
const dome = (r, flat, s = 64) => new THREE.SphereGeometry(r, s, 24, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, flat);
function roundRect(p, w, h, r) {
  const x = w / 2, y = h / 2;
  p.moveTo(-x + r, -y); p.lineTo(x - r, -y); p.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  p.lineTo(x, y - r); p.absarc(x - r, y - r, r, 0, Math.PI / 2);
  p.lineTo(-x + r, y); p.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  p.lineTo(-x, -y + r); p.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return p;
}
const hole = (x, y, r) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, TAU, true); return p; };
// a plate from z = 0 to z = d with softened edges and any holes cut through it
function plate(w, h, d, r, holes = [], bevel = 0.012, seg = 40) {
  const s = roundRect(new THREE.Shape(), w - bevel * 2, h - bevel * 2, r); s.holes = holes;
  const g = new THREE.ExtrudeGeometry(s, { depth: d - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: seg });
  // smooth round the corners only: blending a flat face into its bevel shades the face in long streaks
  return toCreasedNormals(g.translate(0, 0, bevel), 0.2);
}

// ---------- the models: each calls add(slot, geometry, x, y, z, rx, ry, rz) for every part ----------
const W = 1.42, H = 1.25;
function caseTray(add) {
  add('tone', box(W, H, 0.035, 0.012), 0, 0, -0.04);
  // the well the disc sits in, with a finger notch at each corner
  const well = new THREE.Path(), N = 288;
  for (let i = 0; i <= N; i++) {
    const a = -(i / N) * TAU, c = Math.max(0, Math.cos(4 * (a - Math.PI / 4))), r = 0.592 + 0.05 * c ** 10;
    well[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r + 0.055, Math.sin(a) * r);
  }
  add('tone', plate(W, H, 0.045, 0.012, [well], 0.006), 0, 0, -0.026);
  add('tone', torus(0.2, 0.006, 12, 128), 0.055, 0, -0.022);
  add('tone', torus(0.56, 0.005, 12, 192), 0.055, 0, -0.022);
  // the rosette that grips the disc
  add('hub', torus(0.088, 0.009, 16, 72), 0.055, 0, -0.016);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; add('hub', box(0.044, 0.02, 0.03, 0.006, 3), 0.055 + Math.cos(a) * 0.05, Math.sin(a) * 0.05, -0.004, 0, 0, a); }
  for (let i = 0; i < 26; i++) add('tone', box(0.035, 0.018, 0.012, 0.004, 2), -W / 2 + 0.05, -0.55 + i * 0.044, 0.021); // ribs down the spine
}
function caseLid(add) {
  add('glass', box(W, H, 0.016, 0.006), W / 2, 0, 0);
  add('glass', box(W, 0.012, 0.06, 0.004), W / 2, H / 2 - 0.006, -0.036);
  add('glass', box(W, 0.012, 0.06, 0.004), W / 2, -H / 2 + 0.006, -0.036);
  [[0.38, 1], [1.04, 1], [0.38, -1], [1.04, -1]].forEach(([x, s]) => add('glass', box(0.13, 0.05, 0.012, 0.005), x, s * (H / 2 - 0.035), -0.05));
}
const ringFace = (a, b) => new THREE.RingGeometry(a, b, 192, 12);
const MODELS = {
  // lid swung back on its hinge, nothing inside
  open(add) {
    caseTray(add);
    const hinge = new THREE.Matrix4().makeTranslation(-W / 2 + 0.012, 0, 0.045).multiply(new THREE.Matrix4().makeRotationY(-1.95));
    caseLid((slot, g, x, y, z) => add(slot, g.translate(x, y, z).applyMatrix4(hinge)));
  },
  shut(add) { caseTray(add); caseLid((slot, g, x, y, z) => add(slot, g, x - W / 2, y, z + 0.075)); },
  disc(add) {
    add('steel', lathe([[0.592, -0.006], [0.598, -0.004], [0.6, 0], [0.598, 0.004], [0.592, 0.006]], 192));
    add('disc', ringFace(0.215, 0.592), 0, 0, 0.006);
    add('tone', ringFace(0.215, 0.592), 0, 0, -0.006, Math.PI);
    add('glass', ringFace(0.075, 0.215), 0, 0, 0.005);
    add('steel', torus(0.205, 0.004, 12, 128), 0, 0, 0.004); add('glass', torus(0.076, 0.006, 12, 96));
  },
  speaker(add) {
    const f = 0.43;
    add('tone', plate(1, 1.62, 0.62, 0.09, [], 0.02), 0, 0, -0.43);
    add('dark', plate(0.95, 1.57, 0.03, 0.08, [], 0), 0, 0, 0.18);
    add('tone', plate(1, 1.62, 0.225, 0.09, [hole(0, -0.3, 0.37), hole(0, 0.42, 0.185), hole(-0.33, 0.12, 0.055)], 0.02), 0, 0, 0.205);
    add('steel', torus(0.375, 0.016, 20, 160), 0, -0.3, f);
    add('rubber', torus(0.325, 0.042, 28, 160), 0, -0.3, f - 0.035);
    add('cone', lathe([[0.06, -0.16], [0.14, -0.13], [0.22, -0.085], [0.29, -0.02], [0.31, 0]], 160), 0, -0.3, f - 0.04);
    [0.17, 0.23].forEach((r, i) => add('cone', torus(r, 0.004, 10, 128), 0, -0.3, f - [0.15, 0.115][i]));
    add('black', dome(0.115, 0.75), 0, -0.3, f - 0.17);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; add('steel', dome(0.017, 0.6, 24), Math.cos(a) * 0.42, -0.3 + Math.sin(a) * 0.42, f - 0.002); }
    add('steel', torus(0.187, 0.012, 20, 128), 0, 0.42, f);
    add('rubber', lathe([[0.187, 0], [0.17, -0.012], [0.12, -0.04], [0.075, -0.05]], 128), 0, 0.42, f - 0.002);
    add('steel', dome(0.078, 0.8), 0, 0.42, f - 0.05);
    add('rubber', torus(0.055, 0.012, 16, 64), -0.33, 0.12, f);
    add('orange', dome(0.018, 0.7, 24), 0.36, 0.12, f - 0.001);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => add('rubber', cyl(0.07, 0.05), x * 0.34, -0.83, z * 0.27, Math.PI / 2));
  },
  usb(add) {
    add('tone', box(0.6, 1.02, 0.21, 0.1, 10), 0, -0.26, 0);
    add('black', box(0.52, 0.12, 0.18, 0.03, 5), 0, 0.27, 0);
    for (let i = 0; i < 5; i++) add('black', box(0.3, 0.022, 0.02, 0.008, 3), 0, -0.02 - i * 0.055, 0.103);
    // the connector: a hollow shell with its two square holes, and the contact tongue inside
    const inner = roundRect(new THREE.Path(), 0.38, 0.12, 0.012);
    add('steel', plate(0.43, 0.165, 0.5, 0.02, [inner], 0.004), 0, 0.3, 0, -Math.PI / 2);
    add('white', box(0.35, 0.44, 0.05, 0.006, 2), 0, 0.53, -0.03);
    for (let i = 0; i < 4; i++) add('steel', box(0.045, 0.36, 0.006, 0.002, 1), -0.12 + i * 0.08, 0.58, -0.003);
    [-0.1, 0.1].forEach((x) => { add('dark', box(0.085, 0.085, 0.006, 0.002, 1), x, 0.6, 0.0815); add('dark', box(0.085, 0.085, 0.006, 0.002, 1), x, 0.6, -0.0815); });
    add('orange', dome(0.026, 0.7, 32), 0, 0.11, 0.103);
    add('tone', torus(0.075, 0.03, 20, 64), 0, -0.8, 0);
    add('steel', torus(0.15, 0.011, 14, 96), 0.03, -0.95, 0, 0, 1.0, 0); add('steel', torus(0.15, 0.011, 14, 96), 0.035, -0.955, 0.02, 0, 1.0, 0);
  },
  cassette(add) {
    const hx = 0.25, hy = 0.05, hubs = () => [hole(-hx, hy, 0.088), hole(hx, hy, 0.088)];
    add('tone', plate(1.5, 0.96, 0.15, 0.05, hubs(), 0.014), 0, 0, -0.075);
    // the thicker lip along the tape edge
    const lip = new THREE.Shape([[-0.52, -0.46], [0.52, -0.46], [0.46, -0.24], [-0.46, -0.24]].map(([x, y]) => new THREE.Vector2(x, y)));
    add('tone', toCreasedNormals(new THREE.ExtrudeGeometry(lip, { depth: 0.18, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 4 }), 0.2), 0, 0, -0.09);
    [-0.36, 0.36].forEach((x) => add('dark', cyl(0.028, 0.01, 32), x, -0.36, 0.101)); [-0.17, 0.17].forEach((x) => add('dark', box(0.05, 0.05, 0.01, 0.003, 1), x, -0.38, 0.101));
    // the printed label, cut out around the window
    const s = roundRect(new THREE.Shape(), 1.3, 0.62, 0.03); s.holes = [roundRect(new THREE.Path(), 0.78, 0.23, 0.05)];
    const lab = new THREE.ShapeGeometry(s, 24), uv = lab.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.3 + 0.5, uv.getY(i) / 0.62 + 0.5);
    lab.translate(0, hy + 0.05, 0.0765); const p = lab.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 0.4 && Math.abs(p.getY(i) - hy - 0.05) < 0.13) p.setY(i, p.getY(i) - 0.05);
    add('label', lab);
    [-hx, hx].forEach((x, k) => {
      add('white', torus(0.082, 0.012, 16, 72), x, hy, 0.07);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + k * 0.3; add('white', box(0.03, 0.018, 0.09, 0.004, 2), x + Math.cos(a) * 0.066, hy + Math.sin(a) * 0.066, 0.02, 0, 0, a); }
    });
    add('dark', box(0.26, 0.17, 0.006, 0.002, 1), 0, hy, 0.076); add('glass', box(0.27, 0.18, 0.01, 0.004, 2), 0, hy, 0.081);
    [[-0.68, 0.41], [0.68, 0.41], [-0.68, -0.41], [0.68, -0.41]].forEach(([x, y]) => { add('steel', dome(0.026, 0.5, 32), x, y, 0.075); add('dark', box(0.036, 0.007, 0.004, 0.001, 1), x, y, 0.088, 0, 0, x + y); });
  },
  headphones(add) {
    const R = 0.6;
    add('black', torus(R, 0.035, 24, 160, Math.PI).scale(1, 1.08, 2.6), 0, 0, 0);
    add('rubber', torus(R - 0.045, 0.04, 24, 128, Math.PI * 0.6).rotateZ(Math.PI * 0.2).scale(1, 1.08, 2.1), 0, 0, 0);
    [-1, 1].forEach((s) => {
      add('steel', box(0.035, 0.36, 0.1, 0.014), s * R, -0.05, 0);
      add('steel', torus(0.29, 0.016, 16, 96, Math.PI), s * (R + 0.01), -0.32, 0, 0, Math.PI / 2, 0);
      const cup = lathe([[0.17, -0.07], [0.25, -0.05], [0.26, 0], [0.245, 0.06], [0.2, 0.1], [0.12, 0.118], [0, 0.12]], 128);
      add('tone', cup, s * (R + 0.01), -0.32, 0, 0, s * Math.PI / 2, 0);
      add('steel', torus(0.15, 0.007, 12, 96), s * (R + 0.128), -0.32, 0, 0, Math.PI / 2, 0);
      add('rubber', torus(0.185, 0.068, 28, 128), s * (R - 0.09), -0.32, 0, 0, Math.PI / 2, 0);
      add('dark', cyl(0.18, 0.02, 64), s * (R - 0.07), -0.32, 0, 0, Math.PI / 2, 0);
    });
  },
};

// merge a kind's parts into one geometry per material, centred, with its bounding radius
export function buildModel(kind) {
  const slots = {}, m = new THREE.Matrix4(), e = new THREE.Euler();
  MODELS[kind]((slot, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    if (g.index) { const n = g.toNonIndexed(); g.dispose(); g = n; }
    g.applyMatrix4(m.makeRotationFromEuler(e.set(rx, ry, rz)).setPosition(x, y, z));
    (slots[slot] ||= []).push(g);
  });
  const parts = Object.entries(slots).map(([slot, gs]) => ({ slot, geo: mergeGeometries(gs) }));
  const b = new THREE.Box3(); parts.forEach(({ geo }) => { geo.computeBoundingBox(); b.union(geo.boundingBox); });
  const c = b.getCenter(new THREE.Vector3()), v = new THREE.Vector3(); let radius = 0, tris = 0;
  parts.forEach(({ geo }) => {
    geo.translate(-c.x, -c.y, -c.z); const p = geo.attributes.position; tris += p.count / 3;
    for (let i = 0; i < p.count; i++) radius = Math.max(radius, v.fromBufferAttribute(p, i).lengthSq());
    geo.computeBoundingSphere();
  });
  return { parts, radius: Math.sqrt(radius), tris };
}

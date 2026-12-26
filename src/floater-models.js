// The floating objects' models: an open empty CD case, a shut one, discs, a speaker, a USB stick, a
// cassette and headphones, in the plastics, metal and clear lids of the shelf's cases.
// Each kind is modelled from many small parts at a high segment count, then its parts are merged into
// one geometry per material, so an object costs a handful of draw calls and every copy shares them.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PRINTS, createTiles, labelTexture, printTexture } from './floater-textures.js';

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
      // the end of the recorded area, the mirror band inside it, and its pressed matrix code
      base *= mix(1.0, 0.86, smoothstep(0.518, 0.521, r) * smoothstep(0.585, 0.58, r));
      float mirror = smoothstep(0.262, 0.259, r), a = atan(vP.y, vP.x);
      base *= mix(1.0, 1.12, mirror) * (1.0 - 0.25 * smoothstep(0.0035, 0.0, abs(r - 0.262)));
      float code = step(0.45, fract(sin(floor(a * 58.0) * 12.9898) * 43758.5453)) * step(0.0, a) * step(a, 1.5);
      base *= 1.0 - 0.4 * code * smoothstep(0.234, 0.236, r) * smoothstep(0.250, 0.248, r);
      vec3 c = base * uTint;
      float rec = 1.0 - mirror * 0.75;
      c += rec * (0.5 * lobe(normalize(vec3(-0.7, 0.8, 0.6)), V, rad, t) + 0.36 * lobe(normalize(vec3(0.9, 0.2, 0.7)), V, rad, t) + 0.2 * lobe(normalize(vec3(0.1, -0.9, 0.5)), V, rad, t));
      gl_FragColor = vec4(c / (1.0 + c * 0.22) * uK, 1.0);
      #include <colorspace_fragment>
    }`,
});
// clear plastic, unlit like the shelf's lids: nearly nothing face on, a denser tint where the sheet is
// seen edge on (dark on paper, pale at night, as real polystyrene does), and the studio's two slim
// lights sliding across it as the object turns
const glassMaterial = (edge) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false, uniforms: { uEdge: edge },
  vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV;
    void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform vec3 uEdge; varying vec3 vP; varying vec3 vN; varying vec3 vV;
    float band(float d, float w){ float s = fwidth(d) + 0.002; return smoothstep(w + s, w - s, abs(d)); }
    void main(){ vec3 N = normalize(vN), V = normalize(vV); if (dot(N, V) < 0.0) N = -N;
      float nv = dot(N, V), fr = pow(1.0 - nv, 2.2); vec3 R = reflect(-V, N);
      float d = vP.x * 0.8 + vP.y * 0.5 + R.x * 1.6 + 0.35;
      float g = band(d, 0.05) * 0.4 + band(d - 0.12, 0.014) * 0.4;
      // fine hairline scratches, only seen where the light rakes over them
      float h = sin(vP.x * 91.0 + sin(vP.y * 13.0) * 2.0) * sin(vP.y * 57.0 - vP.x * 31.0);
      g += smoothstep(0.985, 1.0, h) * 0.16 * smoothstep(0.35, 0.0, abs(d - 0.05));
      float rim = smoothstep(0.55, 0.95, 1.0 - nv);
      vec3 c = mix(mix(vec3(0.62, 0.7, 0.74), uEdge, clamp(rim + fr, 0.0, 1.0)), vec3(1.0), clamp(g * 1.6, 0.0, 1.0));
      gl_FragColor = vec4(c, clamp(0.12 + fr * 0.42 + rim * 0.22 + g, 0.0, 0.88));
      #include <colorspace_fragment>
    }`,
});

// surf: the shelf's baked surfaces (or null); px: how sharp the prints are
export function createMaterials(surf, px) {
  const T = createTiles(surf), v2 = (n) => new THREE.Vector2(n, n);
  const plastic = (color, o) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.14, normalMap: T.grain, normalScale: v2(0.22), clearcoatRoughnessMap: T.scratch, ...o });
  const discK = { value: 1 }, edge = { value: new THREE.Color(0x5c6c74) };
  const make = {
    black: () => plastic(0x1b1b1e), hub: () => plastic(0x3a3a40, { roughness: 0.3 }),
    white: () => plastic(0xe9e6df), orange: () => plastic(TONES.orange),
    led: () => new THREE.MeshStandardMaterial({ color: 0xff5a14, emissive: 0xff4a08, emissiveIntensity: 0.7, roughness: 0.3 }),
    steel: () => new THREE.MeshStandardMaterial({ color: 0xaaaeb3, roughness: 0.5, roughnessMap: T.brushed, metalness: 1, bumpMap: T.brushed, bumpScale: 0.08 }),
    chrome: () => new THREE.MeshStandardMaterial({ color: 0xd9dbde, roughness: 0.14, metalness: 1 }),
    gold: () => new THREE.MeshStandardMaterial({ color: 0xe0b060, roughness: 0.25, metalness: 1 }),
    dark: () => new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.75 }),
    cone: () => new THREE.MeshPhysicalMaterial({ color: 0x303034, roughness: 0.52, clearcoat: 0.25, clearcoatRoughness: 0.4, normalMap: T.weave, normalScale: v2(0.7), side: THREE.DoubleSide }),
    mesh: () => new THREE.MeshStandardMaterial({ color: 0x1d1d20, roughness: 0.85, normalMap: T.weave, normalScale: v2(1.1) }),
    rubber: () => new THREE.MeshStandardMaterial({ color: 0x17171a, roughness: 0.62, normalMap: T.grain, normalScale: v2(0.3) }),
    leather: () => new THREE.MeshPhysicalMaterial({ color: 0x242326, roughness: 0.5, normalMap: T.leather, normalScale: v2(0.55), sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x8a8078) }),
    tape: () => new THREE.MeshPhysicalMaterial({ color: 0x3b2418, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
    glass: () => glassMaterial(edge),
    label: () => new THREE.MeshStandardMaterial({ map: labelTexture(), roughness: 0.78, normalMap: T.fibre, normalScale: v2(0.25) }),
  };
  const DISC_TINT = { cream: 0xfff6e6, orange: 0xffdcb8, blue: 0xc9d8ff, sage: 0xd6efdc };
  const made = {}, prints = {};
  return {
    discK, edge,
    // print: which front print a coloured part carries, if any
    get(slot, tone, print) {
      const key = slot === 'tone' ? `tone ${tone} ${print || ''}` : slot === 'disc' ? `disc ${tone}` : slot;
      return (made[key] ||= slot === 'tone' ? plastic(TONES[tone], print ? { map: (prints[print] ||= printTexture(print, px)) } : {})
        : slot === 'disc' ? discMaterial(DISC_TINT[tone] || 0xffffff, discK) : make[slot]());
    },
  };
}

// ---------- the studio they are lit by ----------
// Large soft panels on a dark ground, so curved plastic and metal pick up long clean highlights with
// dark gaps between them, as in a product photograph.
export function studio() {
  const s = new THREE.Scene(), room = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vD; void main(){ float y = normalize(vD).y; gl_FragColor = vec4(mix(vec3(0.5, 0.45, 0.4), vec3(0.85, 0.88, 0.94), smoothstep(-0.6, 0.9, y)), 1.0); }' }));
  s.add(room);
  [[7, 4, 9, [-1, 9, 3], 0xfff2e0], [2.2, 9, 7, [-9, 2, 4], 0xffe9d2], [0.7, 9, 9, [8, 2, 5], 0xdfe9ff], [5, 3, 2.2, [2, 3, 10], 0xffffff], [6, 1.2, 5, [3, 4, -9], 0xcfdcff], [9, 2, 0.9, [0, -8, 4], 0xffc890]].forEach(([w, h, k, pos, col]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide, toneMapped: false }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m);
  });
  return s;
}

// ---------- geometry helpers ----------
// Surface detail is laid over a part by its longest-facing side (see buildModel). wrap() keeps a round
// part's own coordinates instead, repeated (u, v) times, so weave and leather follow its curve.
const wrap = (g, u, v) => { g.userData.wrap = [u, v]; return g; };
// s = 1: too small on screen for its edges to show, so a plain box will do
const box = (w, h, d, r = 0.01, s = 4) => (s === 1 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, s, r));
const torus = (r, t, a = 24, b = 128, arc = TAU) => new THREE.TorusGeometry(r, t, a, b, arc);
const cyl = (r, h, s = 48, r2 = r) => new THREE.CylinderGeometry(r, r2, h, s).rotateX(Math.PI / 2); // axis along z
const lathe = (pts, s = 128) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), s).rotateX(Math.PI / 2); // y becomes z
// the same through a smooth curve
const turned = (pts, s = 128, n = 28) => lathe(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(n).map((p) => [p.x, p.y]), s);
const dome = (r, flat, s = 64) => new THREE.SphereGeometry(r, s, Math.max(6, s >> 2), 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, flat);
function roundRect(p, w, h, r) {
  const x = w / 2, y = h / 2;
  p.moveTo(-x + r, -y); p.lineTo(x - r, -y); p.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  p.lineTo(x, y - r); p.absarc(x - r, y - r, r, 0, Math.PI / 2);
  p.lineTo(-x + r, y); p.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  p.lineTo(-x, -y + r); p.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return p;
}
const roundRect2 = (w, h, r, x, y) => shift(roundRect(new THREE.Path(), w, h, r), x, y);
const shift = (path, x, y) => new THREE.Path(path.getPoints(40).map((p) => new THREE.Vector2(p.x + x, p.y + y)));
const hole = (x, y, r) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, TAU, true); return p; };
// A shape made solid from z = 0 to z = d, with rounded edges and any holes cut through it. three's own
// ExtrudeGeometry leaves flat facets here, so the edges are built with exact normals: faces stay dead
// flat and every rounded edge catches one clean highlight.
function solid(shape, d, bevel = 0.012, seg = 40, steps = 6) {
  const { shape: outer, holes } = shape.extractPoints(seg), pos = [], nor = [], idx = [];
  const clean = (pts, cw) => {
    const q = pts.filter((p, i) => p.distanceTo(pts[(i + 1) % pts.length]) > 1e-5);
    if (THREE.ShapeUtils.isClockWise(q) !== cw) q.reverse();
    return q;
  };
  const rows = [];
  for (let k = 0; k <= steps; k++) { const a = (1 - k / steps) * Math.PI / 2; rows.push([bevel * (1 - Math.cos(a)), bevel * (1 - Math.sin(a)), Math.cos(a), -Math.sin(a)]); }
  for (let k = 0; k <= steps; k++) { const a = (k / steps) * Math.PI / 2; rows.push([bevel * (1 - Math.cos(a)), d - bevel * (1 - Math.sin(a)), Math.cos(a), Math.sin(a)]); }
  const rims = [outer, ...holes].map((pts, h) => {
    const q = clean(pts, h > 0), n = q.length;
    const side = q.map((p, i) => { const e = q[(i + 1) % n].clone().sub(p).normalize(); return new THREE.Vector2(e.y, -e.x); }); // out of the material
    const at = q.map((p, i) => { const a = side[(i + n - 1) % n], b = side[i], m = a.clone().add(b).normalize(); return { m, k: 1 / Math.max(0.3, m.dot(b)), sharp: a.dot(b) < 0.9 }; });
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, base = pos.length / 3;
      for (const [inset, z, nr, nz] of rows) for (const v of [i, j]) {
        const { m, k, sharp } = at[v], f = sharp ? side[i] : m;
        pos.push(q[v].x - m.x * k * inset, q[v].y - m.y * k * inset, z); nor.push(f.x * nr, f.y * nr, nz);
      }
      for (let r = 0; r < rows.length - 1; r++) { const o = base + r * 2; idx.push(o, o + 1, o + 3, o, o + 3, o + 2); }
    }
    return q.map((p, i) => p.clone().addScaledVector(at[i].m, -at[i].k * bevel));
  });
  const faces = THREE.ShapeUtils.triangulateShape(rims[0], rims.slice(1)), all = rims.flat();
  for (const [z, nz] of [[0, -1], [d, 1]]) {
    const base = pos.length / 3;
    for (const p of all) { pos.push(p.x, p.y, z); nor.push(0, 0, nz); }
    for (const [a, b, c] of faces) nz > 0 ? idx.push(base + a, base + b, base + c) : idx.push(base + a, base + c, base + b);
  }
  const g = new THREE.BufferGeometry(); g.setIndex(idx);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return g;
}
function plate(w, h, d, r, holes = [], bevel = 0.012, seg = 40) {
  const s = roundRect(new THREE.Shape(), w, h, r); s.holes = holes;
  return solid(s, d, bevel, seg);
}

// ---------- the models: each calls add(slot, geometry, x, y, z, rx, ry, rz) for every part ----------
const W = 1.42, H = 1.25;
const screw = (add, x, y, z, r, turn = 0) => {
  add('steel', turned([[r, 0], [r * 0.95, r * 0.3], [r * 0.6, r * 0.48], [0, r * 0.52]], 24, 6), x, y, z);
  add('dark', box(r * 1.15, r * 0.24, r * 0.12, r * 0.03, 1), x, y, z + r * 0.5, 0, 0, turn); add('dark', box(r * 1.15, r * 0.24, r * 0.12, r * 0.03, 1), x, y, z + r * 0.5, 0, 0, turn + Math.PI / 2);
};
function caseTray(add) {
  add('tone', box(W, H, 0.035, 0.012, 6), 0, 0, -0.04);
  // the well the disc sits in, with a finger notch at each corner
  const well = new THREE.Path(), N = 288;
  for (let i = 0; i <= N; i++) {
    const a = -(i / N) * TAU, c = Math.max(0, Math.cos(4 * (a - Math.PI / 4))), r = 0.592 + 0.05 * c ** 10;
    well[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r + 0.055, Math.sin(a) * r);
  }
  add('tone', plate(W, H, 0.052, 0.012, [well], 0.009), 0, 0, -0.026);
  add('tone', torus(0.2, 0.007, 10, 112), 0.055, 0, -0.022);
  add('tone', torus(0.56, 0.005, 8, 192), 0.055, 0, -0.022);
  // the rosette that grips the disc: sprung teeth round a raised collar
  add('hub', turned([[0.1, -0.024], [0.1, -0.012], [0.088, -0.004], [0.078, -0.012], [0.076, -0.024]], 96, 16), 0.055, 0, 0);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, x = 0.055 + Math.cos(a) * 0.05, y = Math.sin(a) * 0.05;
    add('hub', box(0.04, 0.019, 0.034, 0.007, 2), x, y, -0.004, 0, 0, a); add('hub', dome(0.0095, 1, 16), 0.055 + Math.cos(a) * 0.066, Math.sin(a) * 0.066, 0.01);
  }
  add('dark', cyl(0.03, 0.004, 40), 0.055, 0, -0.02);
  for (let i = 0; i < 37; i++) add('tone', box(0.042, 0.013, 0.014, 0.005, 2), -W / 2 + 0.05, -0.558 + i * 0.031, 0.027); // ribs down the spine
  [-1, 1].forEach((s) => { add('tone', cyl(0.022, 0.03, 32), -W / 2 + 0.03, s * (H / 2 - 0.004), 0.036, Math.PI / 2); add('tone', box(0.12, 0.018, 0.02, 0.006, 3), 0.55, s * (H / 2 - 0.04), 0.03); });
}
function caseLid(add) {
  add('glass', box(W, H, 0.016, 0.006), W / 2, 0, 0);
  [-1, 1].forEach((s) => {
    add('glass', box(W, 0.014, 0.066, 0.005), W / 2, s * (H / 2 - 0.007), -0.038);
    add('glass', box(0.07, 0.016, 0.1, 0.006), 0.035, s * (H / 2 + 0.002), -0.05); // hinge arms
    [0.38, 1.04].forEach((x) => add('glass', turned([[0.075, 0], [0.074, 0.006], [0.06, 0.011], [0, 0.012]], 40, 8).scale(1, 0.62, 1), x, s * (H / 2 - 0.05), -0.056)); // tabs that hold a booklet
  });
  add('glass', box(0.012, H - 0.03, 0.02, 0.004), W - 0.008, 0, -0.014);
}
const ringFace = (a, b) => new THREE.RingGeometry(a, b, 192, 2);
const MODELS = {
  // lid swung back on its hinge, nothing inside
  open(add) {
    caseTray(add);
    const hinge = new THREE.Matrix4().makeTranslation(-W / 2 + 0.012, 0, 0.045).multiply(new THREE.Matrix4().makeRotationY(-1.95));
    caseLid((slot, g, x, y, z) => add(slot, g.translate(x, y, z).applyMatrix4(hinge)));
  },
  shut(add) { caseTray(add); caseLid((slot, g, x, y, z) => add(slot, g, x - W / 2, y, z + 0.075)); },
  disc(add) {
    add('chrome', turned([[0.592, -0.006], [0.598, -0.004], [0.6, 0], [0.598, 0.004], [0.592, 0.006]], 224, 10));
    add('disc', ringFace(0.215, 0.592), 0, 0, 0.006);
    add('tone', ringFace(0.215, 0.592), 0, 0, -0.006, Math.PI);
    add('glass', ringFace(0.075, 0.215), 0, 0, 0.005);
    add('chrome', torus(0.213, 0.003, 12, 160), 0, 0, 0.005);
    add('glass', torus(0.17, 0.005, 12, 128), 0, 0, 0.006); // the ridge that keeps stacked discs apart
    add('glass', turned([[0.075, -0.006], [0.071, 0], [0.075, 0.006]], 128, 8)); add('glass', torus(0.078, 0.005, 12, 96), 0, 0, 0.004);
  },
  speaker(add) {
    const f = 0.43;
    add('tone', plate(1, 1.62, 0.62, 0.09, [], 0.026), 0, 0, -0.43);
    add('dark', plate(0.95, 1.57, 0.03, 0.08, [], 0), 0, 0, 0.18);
    add('tone', plate(1, 1.62, 0.225, 0.09, [hole(0, -0.3, 0.37), hole(0, 0.42, 0.185), hole(-0.33, 0.12, 0.055)], 0.022, 72), 0, 0, 0.205);
    // the woofer: trim ring, rolled rubber surround, woven cone with pressed ribs, dust cap
    add('steel', turned([[0.402, -0.006], [0.4, 0.008], [0.385, 0.016], [0.366, 0.012], [0.358, -0.004], [0.357, -0.03]], 144, 14), 0, -0.3, f);
    add('rubber', wrap(turned([[0.36, -0.036], [0.352, -0.012], [0.33, 0.004], [0.308, -0.006], [0.296, -0.034]], 144, 14), 30, 1), 0, -0.3, f);
    add('cone', wrap(turned([[0.3, -0.036], [0.27, -0.066], [0.22, -0.11], [0.16, -0.148], [0.1, -0.176], [0.06, -0.19]], 128, 14), 22, 4), 0, -0.3, f);
    [[0.18, -0.134], [0.225, -0.104], [0.265, -0.068]].forEach(([r, z]) => add('cone', wrap(torus(r, 0.0045, 8, 112), 40, 1), 0, -0.3, f + z));
    add('chrome', torus(0.118, 0.004, 12, 128), 0, -0.3, f - 0.164); add('black', dome(0.116, 0.72, 64), 0, -0.3, f - 0.168);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; screw(add, Math.cos(a) * 0.42, -0.3 + Math.sin(a) * 0.42, f - 0.001, 0.018, a); }
    // the tweeter: a horn, a phase ring and a metal dome on three struts
    add('steel', turned([[0.2, -0.005], [0.199, 0.006], [0.19, 0.011], [0.18, 0.006], [0.177, -0.004]], 112, 10), 0, 0.42, f);
    add('rubber', turned([[0.18, 0], [0.165, -0.014], [0.13, -0.037], [0.1, -0.049], [0.075, -0.055]], 96, 12), 0, 0.42, f);
    add('chrome', dome(0.074, 0.8, 56), 0, 0.42, f - 0.056); add('rubber', torus(0.08, 0.009, 16, 128), 0, 0.42, f - 0.051);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + Math.PI / 2; add('black', box(0.09, 0.009, 0.007, 0.003, 2), Math.cos(a) * 0.135, 0.42 + Math.sin(a) * 0.135, f - 0.012, 0, 0, a); }
    add('black', torus(0.09, 0.0045, 12, 96), 0, 0.42, f - 0.012);
    // the port runs back into the cabinet
    add('rubber', turned([[0.066, 0.001], [0.06, 0.007], [0.05, 0], [0.043, -0.03], [0.041, -0.12]], 56, 10), -0.33, 0.12, f); add('dark', cyl(0.05, 0.01, 48), -0.33, 0.12, f - 0.12);
    add('chrome', torus(0.02, 0.004, 10, 48), 0.36, 0.12, f + 0.001); add('led', dome(0.017, 0.6, 32), 0.36, 0.12, f);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => { add('rubber', cyl(0.07, 0.05, 64, 0.06), x * 0.34, -0.83, z * 0.27, Math.PI / 2); add('steel', torus(0.066, 0.006, 10, 64), x * 0.34, -0.814, z * 0.27, Math.PI / 2); });
  },
  usb(add) {
    add('tone', box(0.6, 1.02, 0.21, 0.1, 14), 0, -0.26, 0);
    add('black', box(0.52, 0.12, 0.18, 0.03, 8), 0, 0.27, 0);
    for (let i = 0; i < 5; i++) add('black', box(0.3, 0.022, 0.024, 0.01, 5), 0, -0.02 - i * 0.055, 0.103);
    // the connector: a hollow folded shell with its two square holes, the tongue and its four gold contacts
    const shell = roundRect(new THREE.Shape(), 0.43, 0.165, 0.026); shell.holes = [roundRect(new THREE.Path(), 0.392, 0.127, 0.012)];
    add('steel', solid(shell, 0.5, 0.005, 12, 4), 0, 0.3, 0, -Math.PI / 2);
    add('white', box(0.36, 0.44, 0.05, 0.006, 2), 0, 0.53, -0.032);
    for (let i = 0; i < 4; i++) add('gold', box(0.045, 0.36, 0.008, 0.003, 2), -0.12 + i * 0.08, 0.58, -0.004);
    [-1, 1].forEach((s) => {
      [-0.1, 0.1].forEach((x) => {
        add('dark', box(0.082, 0.082, 0.004, 0.001, 1), x, 0.6, s * 0.0822);
        [[0, 0.043, 0.094, 0.006], [0, -0.043, 0.094, 0.006], [0.043, 0, 0.006, 0.082], [-0.043, 0, 0.006, 0.082]].forEach(([dx, dy, w, h]) => add('steel', box(w, h, 0.007, 0.002, 1), x + dx, 0.6 + dy, s * 0.0825));
        add('steel', box(0.036, 0.07, 0.006, 0.0025, 2), x, 0.594, s * 0.0835, s * -0.1); // the spring finger in each hole
      });
      add('dark', box(0.003, 0.48, 0.002, 0.0005, 1), 0, 0.55, s * 0.0826); // the seam where the shell folds shut
    });
    add('chrome', torus(0.03, 0.005, 12, 64), 0, 0.11, 0.105); add('led', dome(0.027, 0.6, 40), 0, 0.11, 0.104);
    add('tone', torus(0.075, 0.03, 28, 96), 0, -0.8, 0);
    add('chrome', torus(0.15, 0.011, 18, 128), 0.03, -0.95, 0, 0, 1.0, 0); add('chrome', torus(0.15, 0.011, 18, 128), 0.035, -0.955, 0.02, 0, 1.0, 0);
  },
  cassette(add) {
    const hx = 0.25, hy = 0.05, win = () => roundRect2(0.76, 0.22, 0.05, 0, hy), hubs = () => [hole(-hx, hy, 0.06), hole(hx, hy, 0.06)];
    // two half shells: the front one is open at the window, so the tape shows on its reels inside
    add('tone', plate(1.5, 0.96, 0.076, 0.05, hubs(), 0.014), 0, 0, -0.077);
    add('tone', plate(1.5, 0.96, 0.076, 0.05, [win()], 0.014), 0, 0, 0.001);
    add('dark', cyl(0.05, 0.004, 40), -hx, hy, -0.05); add('dark', cyl(0.05, 0.004, 40), hx, hy, -0.05);
    // the thicker lip along the tape edge
    const lip = new THREE.Shape([[-0.532, -0.472], [0.532, -0.472], [0.472, -0.228], [-0.472, -0.228]].map(([x, y]) => new THREE.Vector2(x, y)));
    add('tone', solid(lip, 0.204, 0.014), 0, 0, -0.102);
    [-0.36, 0.36].forEach((x) => { add('dark', cyl(0.026, 0.003, 40), x, -0.36, 0.1012); add('tone', torus(0.029, 0.005, 12, 48), x, -0.36, 0.101); });
    [-0.17, 0.17].forEach((x) => add('dark', box(0.046, 0.046, 0.003, 0.001, 1), x, -0.38, 0.1012));
    for (let i = 0; i < 9; i++) [-1, 1].forEach((s) => add('tone', box(0.005, 0.09, 0.012, 0.002, 1), s * (0.663 + i * 0.0085), -0.18, 0.076)); // finger grips
    // the printed label, cut out around the window
    const s = roundRect(new THREE.Shape(), 1.3, 0.62, 0.03); s.holes = [roundRect2(0.79, 0.25, 0.06, 0, -0.05)];
    const lab = new THREE.ShapeGeometry(s, 24), uv = lab.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.3 + 0.5, uv.getY(i) / 0.62 + 0.5);
    add('label', wrap(lab, 1, 1), 0, hy + 0.05, 0.0776);
    // tape wound on its two reels, one fuller than the other
    [[-hx, 0.225], [hx, 0.15]].forEach(([x, r], k) => {
      add('tape', cyl(r, 0.026, 128), x, hy, 0.022);
      for (let q = 0.1; q < r; q += 0.013) add('tape', torus(q, 0.0022, 4, 72), x, hy, 0.035);
      add('white', turned([[0.09, 0.02], [0.09, 0.046], [0.084, 0.052], [0.062, 0.052], [0.058, 0.046], [0.058, -0.04]], 72, 14), x, hy, 0);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + k * 0.3; add('white', box(0.03, 0.014, 0.08, 0.004, 2), x + Math.cos(a) * 0.047, hy + Math.sin(a) * 0.047, 0.005, 0, 0, a); }
    });
    add('glass', plate(0.77, 0.23, 0.008, 0.05, [hole(-hx, hy, 0.062), hole(hx, hy, 0.062)].map((h) => shift(h, 0, -hy)), 0.002), 0, hy, 0.064);
    [[-0.68, 0.41], [0.68, 0.41], [-0.68, -0.41], [0.68, -0.41]].forEach(([x, y]) => screw(add, x, y, 0.076, 0.027, x * 3 + y));
  },
  headphones(add) {
    const R = 0.6, arc = (deg) => [Math.PI * deg, Math.PI * (0.5 - deg / 2)];
    const stitches = (n, r, a0, a1, z, sx) => { for (let i = 0; i < n; i++) { const a = a0 + ((i + 0.5) / n) * (a1 - a0); add('white', box(0.016, 0.0045, 0.0045, 0.002, 1), Math.cos(a) * r * sx, Math.sin(a) * r * 1.08, z, 0, 0, a + Math.PI / 2); } };
    add('black', torus(R, 0.032, 18, 112, Math.PI).scale(1, 1.08, 2.6));
    const [len, from] = arc(0.62);
    add('leather', wrap(torus(R + 0.012, 0.034, 18, 88, len).rotateZ(from).scale(1, 1.08, 2.75), 22, 3));
    add('leather', wrap(torus(R - 0.042, 0.044, 18, 80, Math.PI * 0.56).rotateZ(Math.PI * 0.22).scale(1, 1.08, 2.0), 20, 3));
    [-1, 1].forEach((z) => stitches(46, R + 0.042, from + 0.05, from + len - 0.05, z * 0.045, 1));
    [-1, 1].forEach((s) => {
      add('steel', box(0.03, 0.36, 0.095, 0.013, 5), s * R, -0.05, 0);
      for (let i = 0; i < 6; i++) add('dark', box(0.002, 0.004, 0.05, 0.0008, 1), s * (R + 0.0155), 0.02 - i * 0.022, 0); // size marks on the slider
      add('steel', torus(0.29, 0.016, 12, 64, Math.PI), s * (R + 0.01), -0.32, 0, 0, Math.PI / 2, 0);
      [-1, 1].forEach((z) => add('chrome', cyl(0.026, 0.03, 40), s * (R + 0.01), -0.32, z * 0.285));
      add('tone', turned([[0.17, -0.07], [0.25, -0.05], [0.262, 0], [0.245, 0.06], [0.2, 0.1], [0.12, 0.116], [0, 0.12]], 112, 24), s * (R + 0.01), -0.32, 0, 0, s * Math.PI / 2, 0);
      add('black', torus(0.259, 0.005, 8, 112), s * (R - 0.012), -0.32, 0, 0, Math.PI / 2, 0); // the seam round the shell
      // an inset turned-metal cap on the outside
      add('chrome', torus(0.15, 0.006, 8, 96), s * (R + 0.122), -0.32, 0, 0, Math.PI / 2, 0);
      add('steel', turned([[0.147, 0.112], [0.12, 0.123], [0.06, 0.128], [0, 0.129]], 80, 8), s * (R + 0.01), -0.32, 0, 0, s * Math.PI / 2, 0);
      // the cushion: grained leather, a seam, and woven cloth inside
      add('leather', wrap(torus(0.185, 0.07, 22, 112), 16, 5), s * (R - 0.09), -0.32, 0, 0, Math.PI / 2, 0);
      add('leather', torus(0.238, 0.006, 6, 112), s * (R - 0.055), -0.32, 0, 0, Math.PI / 2, 0);
      add('mesh', wrap(cyl(0.16, 0.02, 80), 5, 5), s * (R - 0.07), -0.32, 0, 0, Math.PI / 2, 0);
    });
  },
};
const FRONT = { open: 'case', shut: 'case', speaker: 'speaker', usb: 'usb', cassette: 'cassette' };

// merge a kind's parts into one geometry per material, centred, with its bounding radius
export function buildModel(kind) {
  const slots = {}, m = new THREE.Matrix4(), e = new THREE.Euler(), print = FRONT[kind], area = print && PRINTS[print].box;
  MODELS[kind]((slot, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    g.applyMatrix4(m.makeRotationFromEuler(e.set(rx, ry, rz)).setPosition(x, y, z));
    const P = g.attributes.position, N = g.attributes.normal, n = P.count, U = g.attributes.uv, w = g.userData.wrap;
    if (!g.index) { const a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; g.setIndex(new THREE.BufferAttribute(a, 1)); }
    const front = slot === 'tone' && area ? new Float32Array(n * 2).fill(0.5) : null;
    for (let i = 0; i < n; i++) {
      const px = P.getX(i), py = P.getY(i), pz = P.getZ(i), nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i)), nz = Math.abs(N.getZ(i));
      if (w) U.setXY(i, U.getX(i) * w[0], U.getY(i) * w[1]);
      else if (nz >= nx && nz >= ny) U.setXY(i, px * 1.6, py * 1.6); else if (nx > ny) U.setXY(i, pz * 1.6, py * 1.6); else U.setXY(i, px * 1.6, pz * 1.6);
      // the print goes on by position; it fades to bare plastic past the front's edges (its border is clear)
      if (front) { front[i * 2] = (px - area[0]) / (area[2] - area[0]); front[i * 2 + 1] = (py - area[1]) / (area[3] - area[1]); }
    }
    if (front) g.setAttribute('uv1', new THREE.BufferAttribute(front, 2));
    (slots[slot] ||= []).push(g);
  });
  const parts = Object.entries(slots).map(([slot, gs]) => ({ slot, print: slot === 'tone' ? print : undefined, geo: mergeGeometries(gs) }));
  const b = new THREE.Box3(); parts.forEach(({ geo }) => { geo.computeBoundingBox(); b.union(geo.boundingBox); });
  const c = b.getCenter(new THREE.Vector3()); let radius = 0, tris = 0;
  parts.forEach(({ geo }) => {
    geo.translate(-c.x, -c.y, -c.z); const p = geo.attributes.position.array; tris += geo.index.count / 3;
    for (let i = 0; i < p.length; i += 3) radius = Math.max(radius, p[i] ** 2 + p[i + 1] ** 2 + p[i + 2] ** 2);
    geo.computeBoundingSphere();
  });
  return { parts, radius: Math.sqrt(radius), tris };
}

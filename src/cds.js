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
const SANS = '"Geist Variable", system-ui, sans-serif';
const MONO = '"Geist Mono Variable", ui-monospace, monospace';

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
  g.font = `500 ${S * 0.026}px ${MONO}`;
  g.fillText(`Nº ${pad(i + 1)} / ${pad(n)}`, p, S * 0.036);
  g.textAlign = 'right'; g.fillText('ĐẠT × WORKS', S - p, S * 0.036); g.textAlign = 'left';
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
  const fs = fitFont(g, name, 500, SANS, S * 0.15, S - p * 2, S * 0.05);
  g.save(); g.translate(p - fs * 0.04, ih + S * 0.06 + fs * 0.78);
  if (g.letterSpacing !== undefined) g.letterSpacing = `${-fs * 0.05}px`;
  g.fillText(name, 0, 0); g.restore();
  g.fillStyle = 'rgba(237,233,227,.28)';
  g.fillRect(p, S - S * 0.115, S - p * 2, Math.max(1, S / 512));
  g.fillStyle = 'rgba(237,233,227,.72)'; g.font = `400 ${S * 0.024}px ${MONO}`; g.textBaseline = 'middle';
  g.fillText(`${c.kind} · ${c.place}`.toUpperCase(), p, S - S * 0.068);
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
  const txt = `${c.name} · ${c.kind} · ${c.place} · ĐẠT × WORKS · `.toUpperCase();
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
  g.font = `500 ${w * 0.5}px ${SANS}`; g.fillText(c.name.toUpperCase(), w * 1.3, 0);
  g.font = `400 ${w * 0.3}px ${MONO}`; g.fillStyle = 'rgba(237,233,227,.6)';
  g.textAlign = 'right'; g.fillText('ĐẠT × WORKS', h * 0.88, 0);
  g.restore();
}

function canvasTex(w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return { cv, tex };
}

// ---------- shared materials and geometry ----------
function sharedParts() {
  const black = new THREE.MeshPhysicalMaterial({ color: 0x111113, roughness: 0.32, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const hubMat = new THREE.MeshPhysicalMaterial({ color: 0x1c1c20, roughness: 0.3, clearcoat: 0.5 });
  // the clear lid is two layers: a faint tinted body whose edges thicken at grazing angles,
  // plus a reflection-only layer added on top so the highlights stay bright
  const clear = new THREE.MeshPhysicalMaterial({ color: 0xd8e0ea, roughness: 0.2, metalness: 0, specularIntensity: 0.25, transparent: true, opacity: 0.08, depthWrite: false });
  clear.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>',
      `#include <dithering_fragment>
       float fr = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.5);
       gl_FragColor.a = clamp(gl_FragColor.a + fr * 0.55, 0.0, 0.85);`);
  };
  const shine = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.16, metalness: 0, specularIntensity: 0.6,
    envMapIntensity: 0.8, depthWrite: false, transparent: true, ...ADD });
  const silver = new THREE.MeshStandardMaterial({ color: 0xc9ccd2, roughness: 0.18, metalness: 1 });
  const paper = new THREE.MeshStandardMaterial({ color: 0xd8d2c8, roughness: 0.9 });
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
  return { black, hubMat, clear, shine, silver, paper, ink, geo };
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
  const spine = canvasTex(64, 768);

  const discG = new THREE.Group(); discG.position.set(DISC_X, 0, 0.0035 + 0.0005); body.add(discG);
  const discMat = new THREE.MeshStandardMaterial({ map: disc.tex, roughness: 0.38, metalness: 0.15, alphaTest: 0.5, transparent: false });
  const discMesh = new THREE.Mesh(geo.disc, [parts.silver, discMat, parts.silver]);
  discMesh.castShadow = true; discMesh.receiveShadow = true; discG.add(discMesh);
  const hub = new THREE.Mesh(geo.hub, parts.hubMat); hub.position.set(DISC_X, 0, 0.004); body.add(hub);

  // lid: pivots on the hinge, carries the booklet behind its tabs
  const lid = new THREE.Group(); lid.position.set(HINGE_X, 0, T / 2 - 0.007); body.add(lid);
  const lidMesh = new THREE.Mesh(geo.lid, parts.clear); lidMesh.position.x = W / 2 - 0.012; lidMesh.renderOrder = 2; lid.add(lidMesh);
  const lidShine = new THREE.Mesh(geo.lid, parts.shine); lidShine.position.copy(lidMesh.position); lidShine.renderOrder = 3; lid.add(lidShine);
  const bookletMats = [parts.paper, parts.paper, parts.paper, parts.paper,
    new THREE.MeshStandardMaterial({ map: cover.tex, roughness: 0.55 }), parts.ink];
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
    st: { open: 0, out: 0, dx: 0, dy: 0, dz: 0, ry: 0, rx: 0, s: 1 },
    async paint(loadImg) {
      const [a, b] = await Promise.all([loadImg(c.shots[0]), loadImg(c.shots[1] || c.shots[0])]);
      if (a) { drawCover(cover.cv, c, i, n, a); cover.tex.needsUpdate = true; }
      if (b) { drawDisc(disc.cv, c, b); disc.tex.needsUpdate = true; }
    },
  };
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
export async function createShelf({ canvas, items, tier, onReady, onFocus, onSettle, onPick }) {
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
  const key = new THREE.SpotLight(0xffb46b, 150, 24, 0.5, 0.7, 1.5);
  key.position.set(-4.6, 5.4, 4.2); key.target.position.set(0.6, -0.4, 0);
  key.castShadow = true; key.shadow.mapSize.set(tier.shadow, tier.shadow);
  key.shadow.bias = -0.0003; key.shadow.normalBias = 0.015; key.shadow.camera.near = 2; key.shadow.camera.far = 16;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0x8fa9e8, 0.9); rim.position.set(4, 2.5, -3); scene.add(rim);

  const FLOOR_Y = -1.02;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), new THREE.MeshStandardMaterial({ color: 0x1c1915, roughness: 0.92, transparent: true, alphaMap: radialTexture('#fff', '#000') }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR_Y; floor.receiveShadow = true; scene.add(floor);
  const ray = makeRay(key.position.clone(), new THREE.Vector3(0.4, FLOOR_Y, 0.3), 2.4); scene.add(ray);

  let motes = null;
  if (tier.motes) {
    const m = tier.motes, pos = new Float32Array(m * 3), seed = new Float32Array(m);
    const end = new THREE.Vector3(0.4, FLOOR_Y, 0.3);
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
    home.sx = camera.aspect > 1.2 ? -0.62 : 0;
    home.pos.set(home.sx, 0.42, d);
    home.look.set(home.sx, narrow ? -0.02 : -0.1, 0);
    camera.position.copy(home.pos); look.copy(home.look);
    camera.updateProjectionMatrix();
  }
  fit();

  const BASE_YAW = 0.34;
  const wrap = (i) => ((Math.round(i) % n) + n) % n;
  const offset = (i) => { const d = i - st.f; return d - n * Math.round(d / n); }; // nearest way round the loop
  // x stations and sizes by distance from the centre: the middle three are large, the centre largest
  const XS = { wide: [0, 2.62, 4.55, 5.75, 6.95, 8.15], narrow: [0, 1.95, 3.3, 4.3, 5.3, 6.3] };
  const SC = [1.34, 1.1, 0.84, 0.8, 0.78, 0.76];
  const lerpTab = (tab, ad) => { const k = Math.min(Math.floor(ad), tab.length - 2), f = Math.min(1, ad - k); return tab[k] + (tab[k + 1] - tab[k]) * f; };
  function place(k, t) {
    const d = offset(k.i), ad = Math.abs(d), sg = Math.sign(d);
    const x = sg * lerpTab(narrow ? XS.narrow : XS.wide, ad) * st.spread;
    const sc = lerpTab(SC, ad) * (narrow ? 0.92 : 1);
    const g = k.group;
    g.position.set(x, 0, -Math.min(ad, 4) * 0.8);
    g.rotation.set(-0.09, BASE_YAW - Math.max(-2.5, Math.min(2.5, d)) * 0.26, 0.025 * Math.max(-2, Math.min(2, d)));
    g.scale.setScalar(sc);
    g.visible = ad < 4.6;
    const focus = Math.max(0, 1 - ad);
    const b = k.body, s = k.st;
    b.position.set(s.dx, s.dy + Math.sin(t * 1.05 + k.i * 1.7) * 0.035 * st.bob * (0.4 + focus * 0.6), s.dz);
    b.rotation.set(s.rx, s.ry, 0);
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
  function frame(time) {
    if (!running || !visible || document.hidden) return;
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
    rect.cx = (rect.l + rect.r) / 2; rect.cy = (rect.t + rect.b) / 2; rect.w = rect.r - rect.l; rect.h = rect.b - rect.t;
    const bx = W - 0.012 - 0.028 - 0.6; // booklet centre in lid space
    return {
      rect,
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
    cases.forEach((k) => { if (k.i !== i && (k.st.open > 0 || k.st.out > 0)) gsap.to(k.st, { open: 0, out: 0, duration: 0.4, ease: 'power3.out', overwrite: 'auto' }); });
  }
  function setCur(i) { if (i !== cur) { cur = i; onFocus?.(i); closeOthers(i); } }
  function focusTo(v, { instant = false } = {}) {
    tgt = v; const i = wrap(v);
    setCur(i); closeOthers(i);
    focusTween?.kill(); clearTimeout(settleT);
    const dist = Math.abs(st.f - v);
    const done = () => {
      gsap.to(cases[i].st, { open: OPEN, duration: 0.9, ease: 'expo.out', overwrite: 'auto' });
      gsap.to(cases[i].st, { out: 1, duration: 1.4, ease: 'expo.out', delay: 0.25 });
      settleT = setTimeout(() => onSettle?.(i), 380);
    };
    if (instant) { st.f = v; done(); return; }
    focusTween = gsap.to(st, { f: v, duration: Math.min(1.2, 0.65 + dist * 0.1), ease: 'expo.out', onComplete: done });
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
  let drag = null, locked = false;
  canvas.addEventListener('pointerdown', (e) => {
    if (locked) return;
    drag = { x: e.clientX, y: e.clientY, f: st.f, moved: false, axis: 'x', t: performance.now(), last: 0, v: 0 };
  });
  addEventListener('pointermove', (e) => {
    if (!drag) {
      if (!locked && e.target === canvas && e.pointerType === 'mouse') canvas.style.cursor = pickAt(e.clientX, e.clientY) >= 0 ? 'pointer' : 'grab';
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 8) {
      drag.moved = true; drag.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      focusTween?.kill(); clearTimeout(settleT); canvas.setPointerCapture?.(e.pointerId); canvas.style.cursor = 'grabbing';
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

  // ---------- open: the case flies away; back: it returns ----------
  function flyAway(i) {
    locked = true; clearTimeout(settleT);
    const k = cases[i], s = k.st;
    const tl = gsap.timeline();
    tl.to(s, { out: 0, duration: 0.3, ease: 'power3.in', overwrite: 'auto' }, 0)
      .to(s, { open: 0, duration: 0.22, ease: 'power3.in' }, 0.12)
      .to(s, { dz: 0.7, dy: 0.08, rx: 0.12, duration: 0.32, ease: 'power2.out' }, 0.18)
      .to(s, { ry: Math.PI * 2.5, dy: 3.4, dz: -10, dx: 1.4, rx: -0.6, s: 0.55, duration: 0.95, ease: 'expo.in' }, 0.46)
      .to(st, { spread: 2.8, duration: 0.95, ease: 'power3.in' }, 0.4)
      .to(st, { beam: 0.45, duration: 0.8 }, 0.4);
    return tl;
  }
  function flyBack(i) {
    const k = cases[i], s = k.st;
    cases.forEach((c) => Object.assign(c.st, c === k ? {} : { dx: 0, dy: 0, dz: 0, ry: 0, rx: 0, s: 1 }));
    st.f = nearest(i); tgt = st.f; cur = i;
    gsap.set(s, { ry: -Math.PI * 1.5, dy: 2.6, dz: -8, dx: -1.2, rx: 0.5, s: 0.6, open: 0, out: 0 });
    const tl = gsap.timeline({ onComplete: () => { locked = false; focusTo(st.f, { instant: true }); } });
    tl.to(st, { spread: 1, duration: 1.1, ease: 'expo.out' }, 0)
      .to(st, { beam: 1, duration: 1.2 }, 0)
      .to(s, { ry: 0, dy: 0, dz: 0, dx: 0, rx: 0, s: 1, duration: 1.3, ease: 'expo.out' }, 0.05);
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
    next: () => step(1), prev: () => step(-1), wheel,
    get index() { return cur; }, get locked() { return locked; }, get narrow() { return narrow; },
    onFrame(fn) { frameHooks.add(fn); return () => frameHooks.delete(fn); },
    pause() { running = false; }, resume() { running = true; },
    debug: { st, camera, scene, renderer, cases },
  };
}

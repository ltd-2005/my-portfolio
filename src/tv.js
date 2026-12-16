// The floating TV: three.js scene, CRT screen texture, float-in and the dive into the glass.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import gsap from 'gsap';
import { TIERS } from './data.js';

const BG = 0x0b0a09;
const IDLE_YAW = -0.32;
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
    model: level <= 1 ? 'models/tv-lite.glb' : 'models/tv-mid.glb',
    dpr: Math.min(devicePixelRatio || 1, [0.8, touch ? 1.5 : 1.25, touch ? 1.5 : 1.75, 2][level]),
    shadow: [512, 1024, 1536, 2048][level],
    motes: [0, 120, 260, 360][level],
  };
}

// ---------- CRT screen texture (2D canvas, redrawn ~20 fps) ----------
function makeScreen(channels) {
  const W = 640, H = 480;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const noise = [];
  for (let i = 0; i < 6; i++) {
    const n = document.createElement('canvas'); n.width = 160; n.height = 120;
    const ng = n.getContext('2d'); const d = ng.createImageData(160, 120);
    for (let p = 0; p < d.data.length; p += 4) { const v = Math.random() * 255; d.data[p] = v; d.data[p + 1] = v; d.data[p + 2] = v; d.data[p + 3] = 255; }
    ng.putImageData(d, 0, 0); noise.push(n);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const state = { mode: 'idle', power: 1, flash: 0, ch: 0, t: 0 };
  let last = 0;
  function draw(now) {
    if (now - last < 48) return; last = now; state.t = now / 1000;
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#060706'; g.fillRect(0, 0, W, H);
    // static
    g.globalAlpha = state.mode === 'idle' ? 0.34 : 0.18;
    g.drawImage(noise[(Math.random() * noise.length) | 0], 0, 0, W, H);
    g.globalAlpha = 1;
    // rolling bar
    const y = ((state.t * 90) % (H + 120)) - 120;
    const grd = g.createLinearGradient(0, y, 0, y + 120);
    grd.addColorStop(0, 'rgba(237,233,227,0)'); grd.addColorStop(0.5, 'rgba(237,233,227,0.10)'); grd.addColorStop(1, 'rgba(237,233,227,0)');
    g.fillStyle = grd; g.fillRect(0, y, W, 120);
    // text
    g.fillStyle = '#ede9e3'; g.textBaseline = 'top';
    g.font = '500 22px "Geist Mono Variable", monospace';
    const ch = channels[state.ch];
    g.fillText(`CH ${String(state.ch + 1).padStart(2, '0')}`, 44, 40);
    g.textAlign = 'right'; g.fillText(ch ? TIERS[ch.tier].toUpperCase() : '', W - 44, 40); g.textAlign = 'left';
    const nm = (ch ? ch.name : '').toUpperCase();
    let fs = 76; g.font = `500 ${fs}px "Geist Variable", sans-serif`;
    while (g.measureText(nm).width > W - 88 && fs > 30) { fs -= 4; g.font = `500 ${fs}px "Geist Variable", sans-serif`; }
    g.fillText(nm, 44, 200);
    if (ch) { g.font = '400 22px "Geist Mono Variable", monospace'; g.fillStyle = 'rgba(237,233,227,.7)'; g.fillText(`${ch.kind} · ${ch.place}`.toUpperCase(), 44, 200 + fs + 18); g.fillStyle = '#ede9e3'; }
    if (Math.floor(state.t * 1.6) % 2 === 0) {
      g.font = '500 22px "Geist Mono Variable", monospace';
      g.fillText('▸ PRESS ANY KEY', 44, 84);
    }
    // scanlines
    g.fillStyle = 'rgba(0,0,0,0.28)';
    for (let s = 0; s < H; s += 3) g.fillRect(0, s, W, 1);
    // flash / power
    if (state.flash > 0) { g.fillStyle = `rgba(245,243,238,${state.flash})`; g.fillRect(0, 0, W, H); }
    tex.needsUpdate = true;
  }
  return { tex, draw, state };
}

// ---------- god-ray cone ----------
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

function radialTexture(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, inner); grd.addColorStop(1, outer);
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export async function createTV({ canvas, channels, tier, onReady }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(tier.dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(BG, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
  const look = new THREE.Vector3(0, 0.95, 0);
  const home = { pos: new THREE.Vector3(0, 1.25, 6.4), look: look.clone() };

  // lights: generous warm key from the left, cool faint rim, screen glow
  scene.add(new THREE.HemisphereLight(0x3a3430, 0x0b0a09, 0.35));
  const key = new THREE.SpotLight(0xffb46b, 120, 20, 0.42, 0.65, 1.6);
  key.position.set(-4.2, 5.2, 3.2);
  key.target.position.set(0.2, 0.6, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(tier.shadow, tier.shadow);
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  key.shadow.camera.near = 2; key.shadow.camera.far = 14;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0x8fa9e8, 0.55); rim.position.set(3.5, 2.5, -3); scene.add(rim);
  const glow = new THREE.PointLight(0xdfe8ff, 0.0, 4.5, 1.8); scene.add(glow);

  // floor: a warm pool of light that fades to transparent so the page shows through
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x1c1915, roughness: 0.92, metalness: 0, transparent: true, alphaMap: radialTexture('#fff', '#000') });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  // soft contact darkening right under the set (a texture, not a blurred CSS shadow)
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.9), new THREE.MeshBasicMaterial({ map: radialTexture('rgba(0,0,0,0.85)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2; contact.position.y = 0.002; scene.add(contact);

  const ray = makeRay(key.position.clone(), new THREE.Vector3(0.3, 0, 0.2), 2.1);
  scene.add(ray);

  // dust in the beam
  let motes = null;
  if (tier.motes) {
    const n = tier.motes, pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = Math.random(); const p = key.position.clone().lerp(new THREE.Vector3(0.3, 0, 0.2), t);
      const r = 0.1 + t * 1.6;
      pos[i * 3] = p.x + (Math.random() - 0.5) * r; pos[i * 3 + 1] = p.y + (Math.random() - 0.5) * r * 0.6; pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * r;
      seed[i] = Math.random() * 100;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, ...ADD,
      uniforms: { uTime: { value: 0 }, uPx: { value: tier.dpr }, uStrength: { value: 0 } },
      vertexShader: `attribute float seed; uniform float uTime; uniform float uPx; varying float vA;
        void main(){ vec3 p = position; p.y += sin(uTime*0.25+seed)*0.12; p.x += cos(uTime*0.18+seed*1.3)*0.10;
          vec4 mv = modelViewMatrix*vec4(p,1.); gl_PointSize = uPx*(2.2+fract(seed)*2.0)*(3.0/-mv.z); vA = 0.35+0.65*fract(seed*7.13);
          gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform float uStrength; varying float vA; void main(){ float d = length(gl_PointCoord-.5); if(d>.5) discard;
          gl_FragColor = vec4(vec3(1.,.78,.52)*(1.-d*2.)*vA*uStrength, 0.); }`,
    });
    motes = new THREE.Points(geo, mat); scene.add(motes);
  }

  // ---------- model ----------
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loadWithRetry(loader, tier.model, 2);
  const model = gltf.scene;
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const s = 2.3 / size.x;
  model.scale.setScalar(s);
  box.setFromObject(model);
  const ctr = box.getCenter(new THREE.Vector3());
  model.position.set(-ctr.x, -box.min.y, -ctr.z);
  const tv = new THREE.Group(); tv.add(model); scene.add(tv);
  tv.updateMatrixWorld(true);

  const screenUI = makeScreen(channels);
  let screenMesh = null;
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    if (o.material) { o.material.envMapIntensity = 1; }
    if (/09/.test(o.name)) screenMesh = o;
  });
  const screen = { center: new THREE.Vector3(), w: 1, h: 1 };
  if (screenMesh) {
    // planar UVs from world positions so the canvas maps flat onto the glass
    const geo = screenMesh.geometry.clone(); screenMesh.geometry = geo;
    const p = geo.attributes.position, v = new THREE.Vector3();
    const sb = new THREE.Box3().setFromObject(screenMesh);
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(screenMesh.matrixWorld);
      uv[i * 2] = (v.x - sb.min.x) / (sb.max.x - sb.min.x);
      uv[i * 2 + 1] = (v.y - sb.min.y) / (sb.max.y - sb.min.y);
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    screenMesh.material = new THREE.MeshBasicMaterial({ map: screenUI.tex, toneMapped: false });
    screenMesh.castShadow = false;
    sb.getCenter(screen.center); screen.center.z = sb.max.z;
    screen.w = sb.max.x - sb.min.x; screen.h = sb.max.y - sb.min.y;
  }
  glow.position.set(screen.center.x, screen.center.y, screen.center.z + 0.6);

  // ---------- layout ----------
  const FLOAT_Y = 0.32;
  const st = { float: 0, bob: 1, yaw: IDLE_YAW - 0.9, rise: -1.4, dive: 0, beam: 0 };
  tv.position.y = FLOAT_Y + st.rise; tv.rotation.y = st.yaw;

  function fitHome() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the set at most ~46% of the width on wide screens, 84% on narrow ones
    const want = camera.aspect > 1 ? 0.46 : 0.84;
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const distW = 2.3 / want / (2 * Math.tan(vfov / 2) * camera.aspect);
    const distH = 2.0 / 0.62 / (2 * Math.tan(vfov / 2));
    const d = Math.max(distW, distH);
    const sx = camera.aspect > 1.2 ? -0.62 : 0;
    home.pos.set(sx, 1.2 + d * 0.06, d);
    home.look.set(sx, 1.02, 0);
    if (!st.dive) { camera.position.copy(home.pos); look.copy(home.look); }
    camera.updateProjectionMatrix();
  }
  fitHome();

  // ---------- loop ----------
  let running = true, visible = true;
  const tmp = new THREE.Vector3();
  function frame(time) {
    if (!running || !visible || document.hidden) return;
    const t = time;
    screenUI.draw(performance.now());
    const bob = Math.sin(t * 1.1) * 0.045 * st.bob;
    tv.position.y = FLOAT_Y + st.rise + bob;
    tv.rotation.y = st.yaw + Math.sin(t * 0.5) * 0.025 * st.bob;
    tv.rotation.z = Math.sin(t * 0.8) * 0.012 * st.bob;
    const hgt = tv.position.y;
    contact.scale.setScalar(1 + hgt * 0.5); contact.material.opacity = Math.max(0, 1 - hgt * 0.9);
    ray.material.uniforms.uStrength.value = 0.16 * st.beam;
    if (motes) { motes.material.uniforms.uTime.value = t; motes.material.uniforms.uStrength.value = 0.9 * st.beam; }
    glow.intensity = (0.9 + Math.sin(t * 13) * 0.08 + Math.random() * 0.06) * st.beam + screenUI.state.flash * 6;
    camera.lookAt(look);
    renderer.render(scene, camera);
  }
  gsap.ticker.add(frame);

  // compile shaders before the first visible frame
  await renderer.compileAsync?.(scene, camera).catch(() => {});
  renderer.render(scene, camera);
  onReady?.();

  // ---------- intro: the set floats up into the light ----------
  function intro() {
    const tl = gsap.timeline();
    tl.to(st, { beam: 1, duration: 1.6, ease: 'power2.out' }, 0)
      .to(st, { rise: 0, duration: 2.4, ease: 'expo.out' }, 0.15)
      .to(st, { yaw: IDLE_YAW, duration: 2.8, ease: 'expo.out' }, 0.15);
    return tl;
  }

  // ---------- dive into the glass ----------
  function screenWorld() {
    tv.updateMatrixWorld(true);
    return tv.localToWorld(screen.center.clone());
  }
  function diveIn(onDone) {
    st.dive = 1;
    const tl = gsap.timeline({ onComplete: onDone });
    tl.to(st, { bob: 0, yaw: 0, duration: 0.7, ease: 'power2.inOut' }, 0);
    tl.add(() => {
      const c = screenWorld();
      const vfov = THREE.MathUtils.degToRad(camera.fov);
      // close enough that the glass more than fills the viewport
      const d = Math.min(screen.h / 2 / Math.tan(vfov / 2), screen.w / 2 / (Math.tan(vfov / 2) * camera.aspect)) * 0.82;
      gsap.to(camera.position, { x: c.x, y: c.y, z: c.z + d, duration: 1.15, ease: 'power3.inOut' });
      gsap.to(look, { x: c.x, y: c.y, z: c.z, duration: 1.0, ease: 'power3.inOut' });
      gsap.to(screenUI.state, { flash: 1, duration: 0.35, delay: 0.85, ease: 'power2.in' });
    }, 0.25);
    tl.to({}, { duration: 1.35 });
    return tl;
  }
  function diveOut() {
    const tl = gsap.timeline({ onComplete: () => { st.dive = 0; } });
    tl.to(screenUI.state, { flash: 0, duration: 0.5, ease: 'power2.out' }, 0);
    tl.to(camera.position, { x: home.pos.x, y: home.pos.y, z: home.pos.z, duration: 1.4, ease: 'expo.out' }, 0);
    tl.to(look, { x: home.look.x, y: home.look.y, z: home.look.z, duration: 1.4, ease: 'expo.out' }, 0);
    tl.to(st, { bob: 1, yaw: IDLE_YAW, duration: 1.6, ease: 'expo.out' }, 0.1);
    return tl;
  }

  // ---------- visibility ----------
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 });
  io.observe(canvas);
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(fitHome, 120); });

  return {
    intro, diveIn, diveOut,
    setChannel(i) { screenUI.state.ch = i; },
    pause() { running = false; }, resume() { running = true; },
    debug: { st, camera, scene, renderer },
  };
}

async function loadWithRetry(loader, url, tries) {
  for (let i = 0; ; i++) {
    try { return await loader.loadAsync(url); } catch (e) { if (i >= tries) throw e; await new Promise((r) => setTimeout(r, 600 * (i + 1))); }
  }
}

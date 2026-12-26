// The shelf: nineteen CD jewel cases in three.js. Each case is built from parts (tray, disc, hub,
// clear lid with hinge and tabs, printed booklet, spine card), and its print is drawn on canvases
// from the site's own screenshots. The focused case opens its lid and spins its disc.
import * as THREE from 'three';
import { loadCover } from './lazy.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import gsap from 'gsap';
import { TIERS } from './data.js';
import { bakeAll } from './bake.js';

const W = 1.42, H = 1.25, T = 0.104;     // a real jewel case: 142 x 125 x 10.4 mm
const HINGE_X = -W / 2 + 0.012;
const DISC_R = 0.6, DISC_X = 0.045;
const pad = (n) => String(n).padStart(2, '0');
// additive light that leaves canvas alpha alone, so glows sit over the page text behind the canvas
const ADD = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

export { pickTier } from './tier.js';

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
  g.save();
  if (g.letterSpacing !== undefined) g.letterSpacing = `${-fs * 0.05}px`;
  // a tall accent (Å, Î) needs more room than plain capitals, so it never touches the rule above
  const top = g.measureText(name).actualBoundingBoxAscent;
  g.translate(p - fs * 0.04, Math.max(ih + S * 0.06 + fs * 0.78, ih + S * 0.053 + top));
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

function canvasTex(w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex };
}

// ---------- a dark studio for the glass lids to reflect ----------
// Only thin emissive lines on black, none of them straight in front of the cases (a frontal light
// leaves a hot spot on the lid) and nothing broad: a wide or soft source reflects as a milky veil
// across the whole cover as soon as the case tilts. Two slim diagonal bars up and left, a hairline
// softbox edge to the upper left, a hairline overhead, a thin cool line to the right and a floor line.
// The strips are not baked into an environment map any more: a hairline only a texel or two wide in
// a cube map came out stair-stepped on the lid (Đạt, 2026-12-17: "the glare line looks really
// jagged"). Instead the shine shader ray-traces the reflected view ray against these rectangles,
// with edges antialiased per pixel, so a glint stays smooth at any zoom, tilt or pixel ratio.
const STRIPS = 6;
function glassStudio(look) {
  const warm = look === 'light' ? [1, 0.97, 0.92] : [1, 0.9, 0.78], cool = [0.8, 0.88, 1];
  const list = [
    [0.1, 7, warm, 6, [-4.2, 2.2, 3.2], 0],          // hairline softbox edge, upper left
    // two slim diagonal bars up and to the left of straight on: the classic double glint that
    // crosses a corner of a jewel case
    [0.1, 9, [1, 1, 1], 3, [-2.4, 2.2, 7.4], 0.62],
    [0.04, 9, [1, 1, 1], 3, [-3.1, 2.6, 7.0], 0.62],
    [7, 0.08, [1, 1, 1], 5, [0.5, 4.4, 1.2], 0],     // hairline overhead
    [0.08, 6, cool, 4, [4.4, 0.6, 1.6], 0],         // thin cool line, right
    [14, 0.05, [1, 1, 1], 2.5, [0, -1.6, 4], 0],     // a thin floor-line glint along the lower edge
  ];
  const o = new THREE.Object3D(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
  const out = { n: [], ax: [], ay: [], off: [], col: [] };
  for (const [w, h, rgb, k, pos, roll] of list) {
    o.position.set(...pos); o.rotation.set(0, 0, 0); o.lookAt(0, 0, 0); o.rotateZ(roll); o.updateMatrix();
    o.matrix.extractBasis(x, y, z);
    // what the shader would otherwise work out again for every pixel: the strip's normal with the distance
    // to its plane, and where its centre falls along its own two axes
    const nrm = new THREE.Vector3().crossVectors(x, y);
    out.n.push(new THREE.Vector4(nrm.x, nrm.y, nrm.z, o.position.dot(nrm))); out.off.push(new THREE.Vector2(o.position.dot(x), o.position.dot(y)));
    out.ax.push(new THREE.Vector4(x.x, x.y, x.z, w / 2)); out.ay.push(new THREE.Vector4(y.x, y.y, y.z, h / 2));
    out.col.push(new THREE.Color(rgb[0] * k, rgb[1] * k, rgb[2] * k));
  }
  return out;
}

// ---------- shared materials and geometry ----------
function sharedParts(maps) {
  const black = new THREE.MeshPhysicalMaterial({ color: 0x111113, roughness: 0.42, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.22,
    normalMap: maps.plasticNormal, normalScale: new THREE.Vector2(0.35, 0.35), clearcoatRoughnessMap: maps.scratchRough });
  const hubMat = new THREE.MeshPhysicalMaterial({ color: 0x1c1c20, roughness: 0.3, clearcoat: 0.5 });
  // the clear lid is glass-like and two layers: a faint tinted body whose edges thicken at
  // grazing angles (like the green-grey edge of real glass), plus a reflection-only layer added on
  // top. The reflection layer sees its own dark studio (glassStudio) with a few sharp light strips
  // off to the sides and above, so the lid shows crisp streaks that slide as the cases move, while
  // straight on it stays dark and the cover art reads through it.
  // Both lid layers are UNLIT (Đạt, 2026-12-17: the plastic covers must not be affected by lighting
  // at all): the tint is a fixed colour whose alpha thickens only at grazing angles, with no light,
  // environment or tone mapping in it, so no light position, theme or tilt changes how it looks.
  const clear = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { uTint: { value: new THREE.Color(0x0c1112) } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uTint; varying vec3 vN; varying vec3 vV;
      void main(){ float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
        gl_FragColor = vec4(uTint, clamp(fr * 0.5, 0.0, 0.75));
        #include <colorspace_fragment>
      }`,
  });
  // the reflection layer: glass (ior 1.52, Schlick fresnel) reflecting only the strips of its studio,
  // traced analytically (see glassStudio). Unlit: no light, environment or tone mapping touches it.
  // Glints only, never a veil: anything below a threshold is cut to black, what is left is capped
  // low so a glint brightens the print without bleaching it, and the fresnel rim lights only the
  // grazing edges.
  const shine = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, ...ADD,
    uniforms: {
      uK: { value: 1 },
      uN: { value: Array.from({ length: STRIPS }, () => new THREE.Vector4()) },
      uOff: { value: Array.from({ length: STRIPS }, () => new THREE.Vector2()) },
      uAx: { value: Array.from({ length: STRIPS }, () => new THREE.Vector4()) },
      uAy: { value: Array.from({ length: STRIPS }, () => new THREE.Vector4()) },
      uCol: { value: Array.from({ length: STRIPS }, () => new THREE.Color()) },
    },
    vertexShader: `varying vec3 vWN; varying vec3 vWP; varying vec3 vN; varying vec3 vV;
      void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vec4 mv = viewMatrix * wp;
        vWP = wp.xyz; vWN = mat3(modelMatrix) * normal; vN = normalMatrix * normal; vV = -mv.xyz;
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `#define STRIPS ${STRIPS}
      uniform float uK; uniform vec4 uN[STRIPS]; uniform vec2 uOff[STRIPS]; uniform vec4 uAx[STRIPS]; uniform vec4 uAy[STRIPS]; uniform vec3 uCol[STRIPS];
      varying vec3 vWN; varying vec3 vWP; varying vec3 vN; varying vec3 vV;
      // coverage of a strip across one axis: 1 inside, 0 outside, with an edge one screen pixel soft
      // (fwidth) plus a hair of blur that stands in for the glass's slight roughness
      // (a box filter, so a strip thinner than a pixel fades instead of breaking into dashes)
      float band(float d, float hw, float t){
        float s = max(fwidth(d), 0.004 * t);
        return clamp((d + hw) / s + 0.5, 0.0, 1.0) - clamp((d - hw) / s + 0.5, 0.0, 1.0);
      }
      void main(){
        vec3 V = normalize(cameraPosition - vWP); vec3 N = normalize(vWN);
        if (dot(N, V) < 0.0) N = -N;
        vec3 R = reflect(-V, N);
        vec3 L = vec3(0.0);
        for (int i = 0; i < STRIPS; i++) {
          float dn = dot(R, uN[i].xyz);
          float t = uN[i].w / (abs(dn) < 1e-4 ? 1e-4 : dn);
          vec2 q = vec2(dot(R, uAx[i].xyz), dot(R, uAy[i].xyz)) * t - uOff[i];
          L += uCol[i] * step(0.0, t) * band(q.x, uAx[i].w, t) * band(q.y, uAy[i].w, t);
        }
        float nv = clamp(dot(N, V), 0.0, 1.0);
        float F = 0.0426 + 0.9574 * pow(1.0 - nv, 5.0);
        gl_FragColor = vec4(L * F * uK, 1.0);
        #include <colorspace_fragment>
        float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 6.0);
        vec3 g = max(gl_FragColor.rgb - 0.06, 0.0);
        g = g / (1.0 + g * 4.0) * 0.9;
        gl_FragColor = vec4(g + vec3(0.55, 0.6, 0.66) * fr * 0.3, 1.0);
      }`,
  });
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
    // the cover art is unlit too: its true print colours, whatever the lights, theme or tilt
    new THREE.MeshBasicMaterial({ map: cover.tex, toneMapped: false }), parts.ink];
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
    group, body, lid, discG, cover, disc, c, i, solid: [lidMesh, booklet, tray, discMesh],
    st: { open: 0, out: 0, dx: 0, dy: 0, dz: 0, ry: 0, rx: 0, s: 1, hov: 0 },
    // the cover is what the first view needs; the disc hides inside the case, so it can wait
    async paintCover(loadImg) {
      const a = await loadImg(c.shots[0]);
      if (a) { drawCover(cover.cv, c, i, n, a); cover.tex.needsUpdate = true; }
    },
    async paintDisc(loadImg) {
      const b = await loadImg(c.shots[1] || c.shots[0]);
      if (b) { drawDisc(disc.cv, c, b); disc.tex.needsUpdate = true; }
    },
  };
}

// procedural textures: baked in a worker (ImageBitmaps, already flipped) or inline as canvases
function texturesFrom(baked, level) {
  const src = baked || bakeAll(level), bitmap = !!baked;
  const tex = (img, { srgb = false, rx = 1, ry = 1, aniso = 8 } = {}) => {
    const t = bitmap ? new THREE.Texture(img) : new THREE.CanvasTexture(img);
    if (bitmap) { t.flipY = false; t.needsUpdate = true; }
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = aniso;
    return t;
  };
  const S = src.surf;
  return {
    maps: { plasticNormal: tex(S.plasticNormal, { rx: 3, ry: 3 }), scratchRough: tex(S.scratchRough), grooveRough: tex(S.grooveRough),
      paperRough: tex(S.paperRough, { rx: 2, ry: 2 }), paperNormal: tex(S.paperNormal, { rx: 2, ry: 2 }) },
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
export async function createShelf({ canvas, items, tier, baked, theme = 'dark', onReady, idle = Promise.resolve(), onFocus, onPick, onHover }) {
  const n = items.length;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(tier.dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  // Not PCFSoftShadowMap: three.js swaps it for this one on the first draw, and every shader is then built twice.
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);
  renderer.debug.checkShaderErrors = import.meta.env.DEV; // the check stalls the page once per shader
  // Solid parts are drawn nearest first. three.js sorts by material before distance, so every tray and
  // disc was shaded in full and then painted over by the cover in front of it: half the shelf's cost.
  // Drawn after the cover, the graphics card skips their hidden pixels; the picture is identical.
  renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
  const look = new THREE.Vector3();

  // light: the warm key sits BEHIND the shelf, up and to the left, so it rims the tops and left
  // edges of the cases and throws their shadows forward toward the viewer. The covers face away
  // from it, so a soft frontal fill (diffuse only: the lid shine ignores direct lights, see
  // sharedParts) keeps the art readable without any hot spot, plus a cool rim from the back right.
  const hemi = new THREE.HemisphereLight(0x3a3430, 0x0b0a09, 0.4); scene.add(hemi);
  const key = new THREE.SpotLight(0xffb46b, 125, 24, 0.5, 0.75, 1.5);
  key.position.set(-4.4, 5.6, -5.2); key.target.position.set(0.2, -0.6, 0.8);
  key.castShadow = true; key.shadow.mapSize.set(tier.shadow, tier.shadow);
  key.shadow.bias = -0.0003; key.shadow.normalBias = 0.015; key.shadow.camera.near = 2; key.shadow.camera.far = 16;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0x8fa9e8, 0.9); rim.position.set(4, 2.5, -3); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xfff1e0, 1.4); fill.position.set(-2.5, 1.8, 8); scene.add(fill);

  const FLOOR_Y = -0.98;
  const tx = texturesFrom(await (baked || null), tier.level);
  const ray = makeRay(key.position.clone(), new THREE.Vector3(-0.4, FLOOR_Y, -0.6), 2.4); scene.add(ray);

  let motes = null;
  if (tier.motes) {
    const m = tier.motes, pos = new Float32Array(m * 3), seed = new Float32Array(m);
    const end = new THREE.Vector3(-0.4, FLOOR_Y, -0.6);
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
  const parts = sharedParts(tx.maps);
  const yieldNow = () => (globalThis.scheduler?.yield ? scheduler.yield() : new Promise((r) => setTimeout(r, 0)));
  const cases = [];
  for (let i = 0; i < n; i++) { cases.push(buildCase(parts, items[i], i, n, tier.cover)); if (i % 3 === 2) await yieldNow(); }
  const shelf = new THREE.Group(); cases.forEach((k) => shelf.add(k.group)); scene.add(shelf);
  const shadowBlobs = cases.map(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.9), new THREE.MeshBasicMaterial({ map: radialTexture('rgba(0,0,0,0.7)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = FLOOR_Y + 0.002; scene.add(m); return m;
  });

  // ---------- themes: the dark scene is the original look; light is daylight on paper ----------
  // light: a soft warm sky fill, a paler key, a gentle blue rim, no visible beam or motes
  // (additive glow vanishes on paper), and warm brown floor shadows at lower strength
  const THEMES = {
    dark: { hemi: [0x3a3430, 0x0b0a09, 0.4], env: 0.32, key: [0xffb46b, 170], rim: [0x8fa9e8, 0.9], fill: [0xffe8d0, 0.95], beam: 1, blob: [0x000000, 1], exp: 1.0, glass: 1 },
    light: { hemi: [0xfff3e2, 0x8c7f6e, 1.5], env: 0.75, key: [0xffe3c4, 130], rim: [0xb8c8f0, 0.55], fill: [0xfff4e6, 1.3], beam: 0, blob: [0x3a2a18, 0.62], exp: 1.05, glass: 0.85 },
  };
  const glass = {};
  let look3 = THEMES[theme] || THEMES.dark;
  function applyTheme(name) {
    look3 = THEMES[name] || THEMES.dark;
    hemi.color.setHex(look3.hemi[0]); hemi.groundColor.setHex(look3.hemi[1]); hemi.intensity = look3.hemi[2];
    scene.environmentIntensity = look3.env;
    key.color.setHex(look3.key[0]); key.intensity = look3.key[1];
    rim.color.setHex(look3.rim[0]); rim.intensity = look3.rim[1];
    fill.color.setHex(look3.fill[0]); fill.intensity = look3.fill[1];
    renderer.toneMappingExposure = look3.exp;
    ray.visible = look3.beam > 0; if (motes) motes.visible = look3.beam > 0;
    shadowBlobs.forEach((m) => m.material.color.setHex(look3.blob[0]));
    const g = THEMES[name] ? name : 'dark';
    glass[g] ||= glassStudio(g);
    const u = parts.shine.uniforms; u.uK.value = look3.glass;
    for (let i = 0; i < STRIPS; i++) { u.uN.value[i].copy(glass[g].n[i]); u.uOff.value[i].copy(glass[g].off[i]); u.uAx.value[i].copy(glass[g].ax[i]); u.uAy.value[i].copy(glass[g].ay[i]); u.uCol.value[i].copy(glass[g].col[i]); }
  }
  applyTheme(theme);

  // ---------- layout ----------
  const st = { f: 0, beam: 0, spread: 1, bob: 1, intro: 0 };
  const home = { pos: new THREE.Vector3(), look: new THREE.Vector3(), sx: 0 };
  const OPEN = 0.36; // how far the front case's lid stands open
  let bank = 0;      // how far the cases lean into a move
  let narrow = false, cw = 1, ch = 1; // the canvas's size on the page, read here and never per frame
  function fit() {
    const w = cw = canvas.clientWidth, h = ch = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    narrow = camera.aspect < 0.9;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const dH = H / (narrow ? 0.3 : 0.36) / (2 * tan);
    const dW = W / (narrow ? 0.62 : 0.3) / (2 * tan * camera.aspect);
    home.sx = 0;
    home.look.set(home.sx, narrow ? -0.02 : -0.1, 0);
    clearFoot(Math.max(dH, dW));
    camera.position.copy(home.pos); look.copy(home.look);
  }
  // Keeps every case above the text and buttons at the foot of the shelf, in any window and at any zoom.
  // The picture first moves up into the free room under the nav; if that is not enough the camera steps
  // back until the cases fit. Large windows need neither and keep the plain view.
  const FOOT_GAP = 8;
  function clearFoot(d) {
    const foot = canvas.parentElement.querySelector('.hero__foot'), nav = document.querySelector('.nav');
    const floor = foot ? foot.offsetTop - FOOT_GAP : ch, right = foot ? foot.offsetLeft + foot.offsetWidth + FOOT_GAP : 0;
    const roof = nav ? nav.offsetHeight : 0, pts = reach(), p = new THREE.Vector3();
    let up = 0;
    camera.clearViewOffset(); camera.updateProjectionMatrix();
    for (let k = 0; k < 60; k++, d *= 1.025) {
      home.pos.set(home.sx, 0.42, d);
      camera.position.copy(home.pos); camera.lookAt(home.look); camera.updateMatrixWorld();
      let low = 0, top = ch;
      for (const q of pts) {
        p.copy(q.at).project(camera);
        const y = (0.5 - p.y * 0.5) * ch;
        if (y > low && (p.x * 0.5 + 0.5) * cw < right) low = y; // only what passes over the foot counts
        if (q.rest && y < top) top = y;
      }
      up = Math.max(0, low - floor);
      if (up <= Math.max(0, top - roof)) break;
    }
    if (up) camera.setViewOffset(cw, ch, 0, up, cw, ch);
  }
  // every place a case's corners get to while the shelf slides one whole step (which then repeats): resting,
  // leaning into the move either way, lifted by the mouse, with the front lid open
  const reached = {};
  function reach() {
    const key = narrow ? 'narrow' : 'wide';
    if (reached[key]) return reached[key];
    const out = reached[key] = [], was = { ...st }, leant = bank, kept = cases.map((k) => ({ ...k.st }));
    st.spread = 1; st.bob = 0;
    for (let s = 0; s < 8; s++) for (const lean of [-1.5, 0, 1.5]) for (const hov of [0, 1]) {
      st.f = s / 8; bank = lean;
      for (const k of cases) {
        const front = Math.abs(offset(k.i)) < 1, rest = !hov && !lean;
        Object.assign(k.st, { dx: 0, dy: 0, dz: 0, rx: 0, ry: 0, s: 1, out: 0, hov, open: front ? OPEN : 0 });
        place(k, 0);
        if (!k.group.visible) continue;
        k.group.updateMatrixWorld(true);
        for (const x of [-W / 2, W / 2]) for (const y of [-H / 2, H / 2]) {
          for (const z of [-T / 2, T / 2]) out.push({ at: k.body.localToWorld(new THREE.Vector3(x, y, z)), rest });
          if (front && x > 0) out.push({ at: k.lid.localToWorld(new THREE.Vector3(W, y, 0)), rest });
        }
      }
    }
    bank = leant; Object.assign(st, was);
    cases.forEach((k, i) => { Object.assign(k.st, kept[i]); place(k, 0); });
    return out;
  }

  const wrap = (i) => ((Math.round(i) % n) + n) % n;
  const offset = (i) => { const d = i - st.f; return d - n * Math.round(d / n); }; // nearest way round the loop
  // x stations and sizes by distance from the centre: the middle three are large, the centre largest
  const XS = { wide: [0, 2.45, 4.3, 5.55, 6.8, 8.05], narrow: [0, 1.8, 3.1, 4.2, 5.3, 6.4] };
  const SC = [1.5, 1.1, 0.84, 0.8, 0.78, 0.76];
  const SIDE_DY = 0.1;
  const lerpTab = (tab, ad) => { const k = Math.min(Math.floor(ad), tab.length - 2), f = Math.min(1, ad - k); return tab[k] + (tab[k + 1] - tab[k]) * f; };
  function place(k, t, dt = 0) {
    const d = offset(k.i), ad = Math.abs(d), sg = Math.sign(d);
    const x = sg * lerpTab(narrow ? XS.narrow : XS.wide, ad) * st.spread;
    const sc = lerpTab(SC, ad) * (narrow ? 0.92 : 1);
    const g = k.group;
    // left neighbours (d < 0) sit a touch lower, right ones (d > 0) a touch higher; eases to 0 at the centre
    const gy = Math.max(-1, Math.min(1, d)) * SIDE_DY;
    g.position.set(x, gy, -Math.min(ad, 4) * 0.8 + Math.max(0, 1 - ad) * 0.45);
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
    if (s.out > 0.01) k.discG.rotation.z -= 1.2 * dt * s.out;
    const blob = shadowBlobs[k.i];
    blob.visible = g.visible && s.s > 0.5;
    blob.position.x = x + 0.12 * sc; blob.position.z = g.position.z + 0.45; blob.scale.setScalar(sc);
    const lift = gy + (b.position.y + 1.02 - H / 2) * sc + 0.4 * (1 - s.s);
    blob.material.opacity = Math.max(0, 0.8 - lift * 0.5) * st.intro * look3.blob[1];
  }

  fit();

  // ---------- loop (paused when off screen) ----------
  // Three things keep it light. While nothing but the slow bobbing moves it draws at most ~80 times a
  // second on fast screens. On a machine that cannot hold a smooth frame rate (`calm`, set by the watcher
  // below) that drops to ~30, and while the page itself is scrolling the resting shelf is not redrawn at
  // all, so the scroll gets the whole frame. Anything you move, open or hover still draws every frame.
  let running = true, visible = true, calm = false;
  let lastF = 0, lastT = 0, clock = 0, drawnAt = 0, pose = 0, scrolledAt = -1e4;
  addEventListener('scroll', () => { scrolledAt = performance.now(); }, { passive: true });
  function poseSum() {
    let s = st.f * 3 + st.beam + st.intro;
    for (const k of cases) { const q = k.st; s += (q.open + q.out * 1.3 + q.dx + q.dy * 1.7 + q.dz + q.ry + q.rx * 1.1 + q.s + q.hov * 2.3) * (1 + k.i * 0.37); }
    return s;
  }
  function frame(time) {
    if (!running || !visible || document.hidden) return;
    watch(time);
    const now = poseSum(), rest = now === pose && Math.abs(bank) < 0.002 && !drag;
    if (rest && time - drawnAt < (calm ? 0.031 : 0.0125)) return;
    if (rest && calm && performance.now() - scrolledAt < 140) return;
    pose = now; drawnAt = time;
    const dt = Math.min(0.1, Math.max(0.001, time - lastT)); lastT = time;
    clock += Math.min(dt, 0.05); // the bobbing keeps its own time, so it picks up where it stopped
    const vel = Math.max(-4, Math.min(4, (st.f - lastF) / dt)); lastF = st.f;
    bank += (vel * 0.5 - bank) * Math.min(1, dt * 6);
    for (const k of cases) place(k, clock, Math.min(dt, 0.05));
    ray.material.uniforms.uStrength.value = 0.15 * st.beam;
    if (motes) { motes.material.uniforms.uTime.value = clock; motes.material.uniforms.uStrength.value = 0.9 * st.beam; }
    camera.lookAt(look);
    renderer.render(scene, camera);
  }
  gsap.ticker.add(frame);

  // frame-time watcher, one step at a time. Under ~45 fps the shelf calms down (see above); if the page
  // still runs under ~28 fps the pixel ratio drops by a fifth (floor 0.75) so a weak GPU recovers by
  // itself. Neither ever goes back up, and both are off with ?quality=.
  const pinned = new URLSearchParams(location.search).has('quality');
  let wN = 0, wSum = 0, wSkip = 150, wDpr = tier.dpr, wLast = 0;
  function watch(time) {
    const dt = time - wLast; wLast = time;
    if (pinned || (calm && wDpr <= 0.75)) return;
    if (dt > 0.6) { wN = wSum = 0; wSkip = 30; return; }    // a pause or a resume, not steady load
    if (wSkip > 0) { wSkip--; return; }                      // let the intro and first compile settle
    wSum += dt; wN++;
    if (wN < 60) return;
    const avg = wSum / wN; wN = wSum = 0;
    if (!calm) { if (avg > 0.022) { calm = true; wSkip = 30; } return; }
    if (avg > 0.036) {
      wDpr = Math.max(0.75, +(wDpr * 0.8).toFixed(2));
      renderer.setPixelRatio(wDpr);
      if (motes) motes.material.uniforms.uPx.value = wDpr;
      wSkip = 60;
    }
  }

  // where a case stands on screen (the check scripts in scripts/ aim the mouse with it)
  const v = new THREE.Vector3();
  function toScreen(obj, x, y, z) {
    v.set(x, y, z); obj.localToWorld(v); v.project(camera);
    return { x: (v.x * 0.5 + 0.5) * cw, y: (-v.y * 0.5 + 0.5) * ch };
  }
  function anchors(i = cur) {
    const k = cases[i]; if (!k) return null;
    k.group.updateMatrixWorld(true);
    const corners = [[-W / 2, H / 2, T / 2], [W / 2, H / 2, T / 2], [-W / 2, -H / 2, T / 2], [W / 2, -H / 2, T / 2], [-W / 2, H / 2, -T / 2], [-W / 2, -H / 2, -T / 2]].map(([x, y, z]) => toScreen(k.body, x, y, z));
    const xs = corners.map((p) => p.x), ys = corners.map((p) => p.y);
    const rect = { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) };
    rect.cx = (rect.l + rect.r) / 2; rect.cy = (rect.t + rect.b) / 2; rect.w = rect.r - rect.l; rect.h = rect.b - rect.t;
    return { rect };
  }

  // ---------- focus (st.f runs freely; the shelf wraps) ----------
  let cur = 0, tgt = 0, focusTween = null;
  const nearest = (i) => { const base = Math.round(st.f); let d = wrap(i) - wrap(base); d -= n * Math.round(d / n); return base + d; };
  function closeOthers(i) {
    cases.forEach((k) => { if (k.i !== i && (k.st.open > 0 || k.st.out > 0)) gsap.to(k.st, { open: 0, out: 0, duration: 0.6, ease: 'power2.inOut', overwrite: 'auto' }); });
  }
  function setCur(i) { if (i !== cur) { cur = i; onFocus?.(i); closeOthers(i); } }
  function focusTo(v, { instant = false } = {}) {
    tgt = v; const i = wrap(v);
    setCur(i); closeOthers(i);
    focusTween?.kill();
    const dist = Math.abs(st.f - v);
    const done = () => {
      gsap.to(cases[i].st, { open: OPEN, duration: 1.1, ease: 'power3.inOut', overwrite: 'auto' });
      gsap.to(cases[i].st, { out: 1, duration: 1.5, ease: 'power3.inOut', delay: 0.2 });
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
    // the lid, cover, tray and disc of the cases on show: the small parts sit inside their outline
    const hit = ray3.intersectObjects(cases.flatMap((k) => (k.group.visible ? k.solid : [])), false)[0];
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
  // a mouse can report several moves per frame; only the last one is worth a look at the 3D scene
  let mouse = null, mouseRaf = 0;
  function lookUnder() {
    mouseRaf = 0; if (drag || !mouse) return;
    const h = !locked && mouse.over ? pickAt(mouse.x, mouse.y) : -1;
    if (mouse.over) canvas.style.cursor = h >= 0 ? 'pointer' : 'grab';
    setHover(h);
  }
  addEventListener('pointermove', (e) => {
    if (!drag) {
      if (e.pointerType !== 'mouse') return;
      const over = e.target === canvas;
      if (!over && hovI < 0) { mouse = null; return; }
      mouse = { x: e.clientX, y: e.clientY, over };
      mouseRaf ||= requestAnimationFrame(lookUnder);
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 8) {
      drag.moved = true; drag.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      focusTween?.kill(); canvas.setPointerCapture?.(e.pointerId); canvas.style.cursor = 'grabbing'; setHover(-1);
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
  document.addEventListener('pointerleave', () => { mouse = null; setHover(-1); });

  // ---------- while a project page is open the shelf sits still under it and ignores input ----------
  function lock(on) {
    locked = on;
    if (on) { setHover(-1); drag = null; }
  }

  // ---------- intro: the cases drop in from above, one after another, and settle into place ----------
  let landed; const introDone = new Promise((r) => { landed = r; });
  function intro() {
    const tl = gsap.timeline({ onComplete: () => { landed(); focus(cur, { instant: true }); } });
    tl.to(st, { beam: 1, duration: 1.6, ease: 'power2.out' }, 0);
    tl.to(st, { intro: 1, duration: 1.2 }, 0.2);
    cases.forEach((k) => {
      const d = Math.abs(offset(k.i));
      gsap.set(k.st, { dy: 3.4 + d * 0.25, ry: 0.5, rx: -0.35, s: 1 });
      tl.to(k.st, { dy: 0, ry: 0, rx: 0, duration: 1.5, ease: 'back.out(1.15)' }, 0.15 + Math.min(d, 5) * 0.08);
    });
    return tl;
  }
  cases.forEach((k) => gsap.set(k.st, { dy: 4 }));

  // textures: the focused case and its neighbours first
  // Before the welcome cover lifts only the covers in view (the focused case and two on each side)
  // download, so the first screen is not sharing a slow connection with 19 other pictures. The rest
  // of the covers, then every disc, follow once `idle` resolves (the cover lifting).
  let allIn; const settled = new Promise((r) => { allIn = r; }); // every cover and disc is in
  const loadImg = (src) => loadCover(src);
  const loadLow = (src) => loadCover(src, { low: true });
  const order = cases.map((k) => k.i).sort((a, b) => Math.abs(offset(a)) - Math.abs(offset(b)));
  const first = Promise.all(order.slice(0, 5).map((i) => cases[i].paintCover(loadImg)));
  await Promise.race([first, new Promise((r) => setTimeout(r, 2500))]);
  // Pictures download three at a time, but are drawn and sent to the graphics card one by one with a
  // pause between them, so none of it lands on a moving frame.
  const gap = () => new Promise((r) => ('requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 250 }) : setTimeout(r, 40)));
  async function feed(list, src, paint, tex) {
    list.slice(0, 3).forEach((i) => loadLow(src(i)));
    for (let q = 0; q < list.length; q++) {
      if (list[q + 3] !== undefined) loadLow(src(list[q + 3]));
      const k = cases[list[q]];
      await loadLow(src(list[q])); await gap();
      await paint(k); renderer.initTexture(tex(k));
    }
  }
  const coverSrc = (i) => items[i].shots[0], discSrc = (i) => items[i].shots[1] || items[i].shots[0];
  (async () => {
    await idle;
    // the front case's disc (it slides out when the cases have landed) and the last covers in view first
    await Promise.all([feed(order.slice(0, 1), discSrc, (k) => k.paintDisc(loadLow), (k) => k.disc.tex),
      feed(order.slice(5, 9), coverSrc, (k) => k.paintCover(loadLow), (k) => k.cover.tex)]);
    await Promise.race([introDone, new Promise((r) => setTimeout(r, 4000))]);
    await feed(order.slice(9), coverSrc, (k) => k.paintCover(loadLow), (k) => k.cover.tex);
    await feed(order.slice(1), discSrc, (k) => k.paintDisc(loadLow), (k) => k.disc.tex);
    allIn();
  })();

  await renderer.compileAsync?.(scene, camera).catch(() => {});
  const texs = new Set();
  scene.traverse((o) => { if (!o.material) return; [].concat(o.material).forEach((m) => Object.values(m).forEach((v) => { if (v?.isTexture) texs.add(v); })); });
  for (const t of texs) { renderer.initTexture(t); await yieldNow(); }
  cases.forEach((k) => place(k, 0));
  renderer.render(scene, camera);
  onReady?.();

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 });
  io.observe(canvas);
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(fit, 140); });

  return {
    intro, focus, lock, anchors, settled,
    cover: (i) => cases[i]?.cover.cv,
    next: () => step(1), prev: () => step(-1), wheel,
    get index() { return cur; }, get locked() { return locked; }, get narrow() { return narrow; },
    pause() { running = false; }, resume() { running = true; },
    setTheme(name) { applyTheme(name); cases.forEach((k) => place(k, clock)); camera.lookAt(look); renderer.render(scene, camera); },
    debug: { st, camera, scene, renderer, cases },
  };
}

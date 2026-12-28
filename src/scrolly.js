// Scroll set pieces, after two reference videos: fly-through, stepped transition, scatter type,
// colour sweep and expanding card. Each one is tied to the scroll position and only writes
// transforms, a clip inset or the few letters that are changing, so scrolling stays cheap.
// Nothing here runs with reduced motion; the CSS then shows every section in its finished state.
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const NIGHT = '#0b0a09';
const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (t) => t * t * (3 - 2 * t);
const outCubic = (t) => 1 - (1 - t) ** 3;

// Runs `apply(char, t, i)` along a line of letters as `trigger` scrolls by. t goes 0 to 1 for each
// letter in turn, `spread` letters at a time; letters that did not change are left alone.
function alongLetters(chars, scroll, spread, apply) {
  const last = new Float32Array(chars.length).fill(-1);
  const update = (p) => {
    const head = p * (chars.length + spread);
    for (let i = 0; i < chars.length; i++) {
      const t = clamp((head - i) / spread);
      if (t !== last[i]) { last[i] = t; apply(chars[i], t, i); }
    }
  };
  update(0);
  ScrollTrigger.create({ ...scroll, onUpdate: (st) => update(st.progress), onRefresh: (st) => update(st.progress) });
}

// ---------- colour sweep: a warm band runs through the paragraph and leaves it inked ----------
export function colorSweep(el, chars) {
  alongLetters(chars, { trigger: el, start: 'top 82%', end: 'bottom 45%' }, Math.min(46, chars.length / 2), (c, t) => {
    c.style.opacity = t >= 1 ? '' : (0.16 + 0.84 * clamp(t / 0.35)).toFixed(3);
    if (c.classList.contains('em-a')) return; // accent words are already warm and stay so
    const warm = Math.round(100 * (1 - smooth(clamp((t - 0.45) / 0.55))));
    c.style.color = t >= 1 || t <= 0 ? '' : `color-mix(in srgb, var(--hi) ${warm}%, var(--ink))`;
  });
}

// ---------- scatter type: letters drop in from above and below, and settle left to right ----------
export function scatterType(el, chars) {
  alongLetters(chars, { trigger: el, start: 'top 96%', end: 'top 48%' }, 14, (c, t, i) => {
    if (t >= 1) { c.style.transform = c.style.opacity = ''; return; }
    const k = 1 - outCubic(t), side = i % 2 ? 1 : -1;
    const far = 0.7 + ((i * 7) % 5) * 0.16, turn = 14 + ((i * 11) % 7) * 5; // uneven, but the same every visit
    c.style.transform = `translateY(${(side * far * k).toFixed(3)}em) rotate(${(side * turn * k).toFixed(1)}deg)`;
    c.style.opacity = clamp(t * 4).toFixed(2);
  });
}

// ---------- fly-through: the camera goes into a letter, and its ink becomes the next section ----------
// Drawn on one viewport-sized canvas. Scaling a DOM headline this far would need a texture
// thousands of pixels wide, or a blurry one; a canvas redraws the letter shapes sharp at any size.
export function flyThrough(section, { text, letter }) {
  const canvas = section.querySelector('canvas'), ctx = canvas.getContext('2d');
  let w = 0, h = 0, dpr = 1, size = 100, focusX = 0, focusY = 0, left = 0, zoom = 1, p = 0, drawn = -1;
  const font = (px) => `400 ${px}px ${getComputedStyle(section).fontFamily}`;

  // the middle of the letter's upright, found by looking at its pixels: [centre x, width] in ems
  function stem() {
    const S = 400, c = document.createElement('canvas'); c.width = S; c.height = S;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.font = font(S); g.fillText(text[letter], 40, 340);
    const cap = g.measureText('I').actualBoundingBoxAscent, y = Math.round(340 - cap / 2);
    const row = g.getImageData(0, y, S, 1).data;
    let best = [0, 0], from = -1;
    for (let x = 0; x <= S; x++) {
      const ink = x < S && row[x * 4 + 3] > 200;
      if (ink && from < 0) from = x;
      if (!ink && from >= 0) { if (x - from > best[1] - best[0]) best = [from, x]; from = -1; }
    }
    return { x: ((best[0] + best[1]) / 2 - 40) / S, w: (best[1] - best[0]) / S, cap: cap / S };
  }

  function measure() {
    w = canvas.clientWidth; h = canvas.clientHeight; dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.font = font(100);
    size = Math.min(100 * (w * 0.86) / ctx.measureText(text).width, h * 0.5);
    ctx.font = font(size);
    const s = stem(), total = ctx.measureText(text).width;
    left = (w - total) / 2;
    focusX = left + ctx.measureText(text.slice(0, letter)).width + s.x * size;
    focusY = h / 2; // the line is centred on the middle of its capitals
    canvas._base = h / 2 + (s.cap * size) / 2;
    // far enough in that the upright alone is wider than the screen, with room to spare
    zoom = Math.max((w * 1.25) / (s.w * size), (h * 1.6) / (s.cap * size));
    drawn = -1; draw();
  }

  function draw() {
    if (!w || p === drawn) return;
    drawn = p;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = NIGHT;
    const t = clamp((p - 0.06) / 0.82);
    if (t >= 1) { ctx.fillRect(0, 0, canvas.width, canvas.height); return; }
    const k = Math.exp(Math.log(zoom) * t ** 1.35); // even-feeling zoom: each step multiplies the size
    const cx = focusX + (w / 2 - focusX) * smooth(clamp(t * 1.6));
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (cx - focusX * k), dpr * (h / 2 - focusY * k));
    ctx.font = font(size);
    ctx.fillText(text, left, canvas._base);
  }

  document.fonts.ready.then(measure);
  new ResizeObserver(measure).observe(canvas);
  ScrollTrigger.create({ trigger: section, start: 'top top', end: 'bottom bottom',
    onUpdate: (st) => { p = st.progress; draw(); }, onRefresh: (st) => { p = st.progress; draw(); } });
}

// ---------- stepped transition: the night lifts off the page as a staircase, warm edge first ----------
export function steps(el, n = 8) {
  el.innerHTML = ['warm', 'night'].map((c) => Array.from({ length: n }, (_, i) => `<i class="steps__${c}" style="--i:${i};--n:${n}"></i>`).join('')).join('');
  const cols = (c) => [...el.querySelectorAll(`.steps__${c}`)], night = cols('night'), warm = cols('warm');
  const lift = (list, p, lag) => list.forEach((s, i) => {
    const t = clamp((p - lag - (i / n) * 0.5) / 0.38);
    s.style.transform = `scaleY(${(1 - smooth(t)).toFixed(4)})`;
  });
  const update = (st) => { lift(night, st.progress, 0); lift(warm, st.progress, 0.1); };
  ScrollTrigger.create({ trigger: el, start: 'top 92%', end: 'bottom 38%', onUpdate: update, onRefresh: update });
}

// ---------- expanding card: a small window on the contact page grows until it is the page ----------
export function expandingCard(zone, card) {
  const words = card.querySelector('.contact__big');
  card.classList.add('is-card'); // the invitation waits until the window has opened far enough to show it whole
  // the window opens in the middle of the screen with the words in it; as it grows they rise to their
  // own place and leave room for the invitation. Measured on refresh, not per frame
  const line = words.firstElementChild;
  let h = 0, rise = 0;
  const measure = () => { h = card.clientHeight; rise = h / 2 - (words.offsetTop + words.offsetHeight / 2); };
  const update = (st) => {
    const t = smooth(clamp(st.progress / 0.88)), k = 1 - t;
    // once the card is behind the nav, the nav takes the card's ink (its difference blend goes murky on orange)
    document.documentElement.classList.toggle('on-card', k < 0.05);
    card.classList.toggle('is-open', k < 0.3);
    line.style.transform = k ? `translateY(${(rise * k).toFixed(1)}px)` : '';
    if (k === 0) { card.style.clipPath = 'none'; return; }
    const w = innerWidth, cw = Math.min(w * 0.5, h * 0.36), ch = cw * 0.92; // a CD case's shape
    card.style.clipPath = `inset(${((h - ch) / 2 * k).toFixed(1)}px ${((w - cw) / 2 * k).toFixed(1)}px round ${(8 * k).toFixed(1)}px)`;
  };
  ScrollTrigger.create({ trigger: zone, start: 'top top', end: 'bottom bottom', onUpdate: update, onRefresh: (st) => { measure(); update(st); } });
}

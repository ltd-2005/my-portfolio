// Text that types itself in through a few random characters
const GLYPHS = '!<>-_\\/[]{}—=+*^?#01';

export function scrambleTo(el, text, delay = 0) {
  const len = text.length; let f = 0;
  clearInterval(el._scr);
  el.textContent = '';
  setTimeout(() => {
    clearInterval(el._scr);
    el._scr = setInterval(() => {
      f++;
      el.textContent = [...text].map((ch, i) => (ch === ' ' || i < f / 1.5 ? ch : i < f ? GLYPHS[(Math.random() * GLYPHS.length) | 0] : '')).join('');
      if (f / 1.5 >= len) { clearInterval(el._scr); el.textContent = text; }
    }, 26);
  }, delay);
}

// Titles: the letter under the mouse flickers through a few wrong characters and lands back on
// itself, so a sweep across a headline leaves a short trail. The wrong character is drawn on top of
// the real one (.is-flick in style.css), which keeps its place: nothing moves and screen readers
// never see it. Works on any title whose letters have their own spans.
const SIGNS = '0123456789+*#<>=?/%&', UPPER = 'ABCDEFGHKLMNPQRSTUVXYZ', LOWER = 'abcdefghkmnopqrstuvxyz';
const LETTERS = '.m > span, .kt, .lt';
const TITLES = '[data-chars], .hero__title, .gal__title, .pj__title, .contact__big';
const STEP = 45, TIMES = 6;

export function flickerTitles(under) {
  if (!matchMedia('(pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = document.createElement('canvas').getContext('2d'), widths = new Map();
  // only characters about as wide as the real one, so they never run into the neighbours
  const poolFor = (font, ch) => {
    const key = font + ch;
    if (!widths.has(key)) {
      ctx.font = font;
      const w = ctx.measureText(ch).width, near = [...(ch === ch.toUpperCase() ? UPPER : LOWER) + SIGNS].map((g) => [g, ctx.measureText(g).width / w]);
      const fit = near.filter(([g, r]) => g !== ch && r > 0.6 && r < 1.15).map(([g]) => g);
      widths.set(key, fit.length > 3 ? fit : near.sort((a, b) => Math.abs(a[1] - 1) - Math.abs(b[1] - 1)).slice(0, 6).map(([g]) => g));
    }
    return widths.get(key);
  };
  const flick = (el) => {
    const raw = el.textContent;
    if (el._flick || [...raw].length !== 1 || raw === ' ') return;
    const cs = getComputedStyle(el), ch = cs.textTransform === 'uppercase' ? raw.toUpperCase() : raw;
    const pool = poolFor(`${cs.fontWeight} 100px ${cs.fontFamily}`, ch);
    let n = 0, last = '';
    const step = () => {
      if (n++ === TIMES) { clearInterval(el._flick); el._flick = 0; el.classList.remove('is-flick'); delete el.dataset.g; return; }
      let g; do { g = pool[(Math.random() * pool.length) | 0]; } while (g === last && pool.length > 1);
      el.dataset.g = last = g;
    };
    el._flick = setInterval(step, STEP);
    el.classList.add('is-flick'); step();
  };
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse' || !e.target.closest?.(TITLES)) return;
    const el = e.target.closest(LETTERS) ?? (e.target.matches('.m') ? e.target.firstElementChild : null);
    if (el) flick(el);
  });
  // a title that lies underneath something else (MY sits behind the shelf's canvas) is found by position
  let raf = 0, x = 0, y = 0, on = null;
  under?.cover.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons) return;
    x = e.clientX; y = e.clientY;
    raf ||= requestAnimationFrame(() => {
      raf = 0;
      const hit = [...under.title.querySelectorAll(LETTERS)].find((l) => { const r = l.getBoundingClientRect(); return x >= r.left && x < r.right && y >= r.top && y < r.bottom; }) ?? null;
      if (hit && hit !== on) flick(hit);
      on = hit;
    });
  }, { passive: true });
}

// gives each letter of a title its own span (words stay whole when the line wraps), leaving the markup around the words as it is
export function letterSpans(root) {
  const texts = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) texts.push(walk.currentNode);
  texts.forEach((t) => {
    const out = document.createDocumentFragment();
    t.data.split(/(\s+)/).filter(Boolean).forEach((word) => {
      if (/\s/.test(word)) { out.append(word); return; }
      const w = document.createElement('span'); w.className = 'lw';
      [...word].forEach((ch) => { const s = document.createElement('span'); s.className = 'lt'; s.textContent = ch; w.append(s); });
      out.append(w);
    });
    t.replaceWith(out);
  });
}

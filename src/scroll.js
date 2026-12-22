// Đạt's Daybook scrolling, ported from the Daybook app (React) to plain JS for this site:
// the smooth wheel glide, section jumps on the app's one curve, and a scroll spy.
// The shelf is moved by drag, the arrow keys and its buttons, so the wheel always scrolls the page; this glide only
// moves real scrollers: the page itself and the project page.
// Never add CSS `scroll-behavior: smooth`: it fights both the glide and the jumps.

/** One dial for how fast everything moves. 1 = original pace; 1.5 = 50% faster. */
export const SPEED = 1.5;
/** Milliseconds, scaled by SPEED. */
export const ms = (millis) => Math.round(millis / SPEED);

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- 1. smooth wheel ----------
// Pace of the glide: fraction of the remaining distance per 60Hz frame, applied by elapsed time.
// 0.1 settles in about three quarters of a second, with a long soft tail (0.15 = half a second, snappier) and moves on the very first frame (no ease-in).
const LERP = 0.1;

function isWheelNotch(e) {
  if (e.deltaMode !== 0) return true; // lines or pages: always a real wheel
  // Mouse wheels send big whole-number steps with no sideways part; trackpads send small fractional ones.
  if (e.deltaX !== 0 || Math.abs(e.deltaY) < 40) return false;
  // Display scaling (125%, 150%) makes a wheel notch fractional, so go by the legacy delta, which stays a multiple of 120 for a wheel.
  const w = e.wheelDeltaY;
  if (w && w % 120 === 0) return true;
  return Number.isInteger(e.deltaY);
}

function canScroll(el, dir) {
  const root = el === document.scrollingElement;
  if (!root) {
    const oy = getComputedStyle(el).overflowY;
    if (oy !== 'auto' && oy !== 'scroll' && oy !== 'overlay') return false;
  } else if (getComputedStyle(document.documentElement).overflowY === 'hidden' || getComputedStyle(document.body).overflowY === 'hidden') {
    return false;
  }
  if (el.scrollHeight <= el.clientHeight + 1) return false;
  return dir > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0;
}

// Pop-ups mark their root with data-scroll-contain: the wheel scrolls inside them but never leaks out.
const CONTAINED = 'contained';

function scrollerFor(target, dir) {
  let el = target instanceof Element ? target : null;
  while (el && el !== document.body && el !== document.documentElement) {
    if (canScroll(el, dir)) return el;
    if (el.hasAttribute('data-scroll-contain')) return CONTAINED;
    el = el.parentElement;
  }
  const root = document.scrollingElement;
  return root && canScroll(root, dir) ? root : null;
}

/** Call once, after any wheel handler that should win (the shelf's), so `defaultPrevented` is set first. */
export function smoothWheel() {
  // No reduced-motion bail here: many Windows setups report it by default and the glide is the site's feel; jumps still honour it.

  let el = null;
  let pos = 0, to = 0, last = 0, lastPos = 0, raf = 0, lastWheel = 0, moved = false;

  const stop = () => { cancelAnimationFrame(raf); raf = 0; el = null; };

  const frame = (now) => {
    raf = 0;
    // The panel closed or was swapped out mid-glide: let go.
    if (!el || !el.isConnected) return stop();
    // Someone else moved it (scrollbar drag, keyboard, a jump): let go.
    if (Math.abs(el.scrollTop - lastPos) > 2) return stop();
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    pos += (to - pos) * (1 - Math.exp(-60 * LERP * dt));
    const done = Math.abs(to - pos) < 0.25;
    if (done) pos = to;
    el.scrollTo({ top: pos, behavior: 'instant' });
    lastPos = el.scrollTop;
    if (done) stop();
    else raf = requestAnimationFrame(frame);
  };

  const onWheel = (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (!isWheelNotch(e)) {
      // Trackpads scroll natively, except through a pop-up's edge to the page behind.
      if (e.deltaY && scrollerFor(e.target, Math.sign(e.deltaY)) === CONTAINED) e.preventDefault();
      return;
    }
    const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
    const dir = Math.sign(delta);
    const now = performance.now();
    const found = scrollerFor(e.target, dir);
    if (found === CONTAINED) { e.preventDefault(); return; }
    let target = found;
    // While you keep spinning with the mouse held still, keep scrolling what you started on.
    if (!moved && el && raf && now - lastWheel < 300 && Math.sign(to - pos) === dir && canScroll(el, dir)) target = el;
    lastWheel = now;
    moved = false;
    if (!target) return;
    e.preventDefault();

    const max = target.scrollHeight - target.clientHeight;
    if (el !== target || !raf) {
      // Switching scrollers mid-glide: clear the old loop fully, or the new one never starts.
      cancelAnimationFrame(raf);
      raf = 0;
      el = target;
      pos = to = target.scrollTop;
      // Count the first frame as a full frame, so the very next paint already moves.
      last = performance.now() - 1000 / 60;
    }
    // Mid-glide notches add onto where we're heading, not where we are.
    to = Math.max(0, Math.min(max, to + delta));
    lastPos = target.scrollTop;
    if (!raf) raf = requestAnimationFrame(frame);
  };

  const cancel = () => el && stop();
  let mx = -1, my = -1;
  const onMove = (e) => {
    if (e.pointerType !== 'mouse') return;
    if (Math.abs(e.clientX - mx) + Math.abs(e.clientY - my) > 3) moved = true;
    mx = e.clientX; my = e.clientY;
  };
  addEventListener('wheel', onWheel, { passive: false });
  addEventListener('pointerdown', cancel, true);
  addEventListener('pointermove', onMove, { passive: true, capture: true });
  addEventListener('touchstart', cancel, { passive: true, capture: true });
  addEventListener('keydown', cancel, true);
  return () => {
    stop();
    removeEventListener('wheel', onWheel);
    removeEventListener('pointerdown', cancel, true);
    removeEventListener('pointermove', onMove, true);
    removeEventListener('touchstart', cancel, true);
    removeEventListener('keydown', cancel, true);
  };
}

// ---------- 2. section jump ----------
// The app's one curve, cubic-bezier(0.65, 0, 0.35, 1), solved for y at time x.
function ease(x) {
  const [x1, y1, x2, y2] = [0.5, 0, 0.1, 1]; // leaves briskly, then a long soft landing
  const bx = (t) => 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
  const by = (t) => 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
  let lo = 0, hi = 1, t = x;
  for (let i = 0; i < 24; i++) { t = (lo + hi) / 2; if (bx(t) < x) lo = t; else hi = t; }
  return by(t);
}

/** Where `scroller` has to be for `el` to sit `offset` px below its top (null or 0 = the very top). */
const isRoot = (s) => s === document.scrollingElement || s === document.documentElement;
const boxTop = (s) => (isRoot(s) ? 0 : s.getBoundingClientRect().top);
export function sectionTop(scroller, el, offset = 0) {
  const max = scroller.scrollHeight - scroller.clientHeight;
  if (!el) return 0;
  const top = el.getBoundingClientRect().top - boxTop(scroller) + scroller.scrollTop - offset;
  return Math.max(0, Math.min(max, top));
}

/** While a jump is gliding, the spy holds the highlight on where you're going. */
export let jumping = null;
let jumpRaf = 0, stopJump = null;

export function scrollToSection(scroller, el, { offset = 0, instant = false, onEnd } = {}) {
  stopJump?.();
  const from = scroller.scrollTop;
  if (instant || reduced() || Math.abs(sectionTop(scroller, el, offset) - from) < 2) {
    scroller.scrollTo({ top: sectionTop(scroller, el, offset), behavior: 'instant' });
    onEnd?.();
    return;
  }
  // Longer trips take a little longer, but never drag: 0.55s to 0.95s at 1x, through the speed dial.
  const dist = Math.abs(sectionTop(scroller, el, offset) - from);
  const dur = ms(Math.min(950, 550 + dist * 0.05));
  const start = performance.now();
  jumping = el;
  const end = () => {
    cancelAnimationFrame(jumpRaf);
    jumping = null; stopJump = null;
    removeEventListener('wheel', end);
    removeEventListener('touchstart', end);
    removeEventListener('keydown', end);
    dispatchEvent(new Event('daybook:jumped'));
    onEnd?.();
  };
  stopJump = end;
  // Any wheel, touch or key from you takes over straight away.
  addEventListener('wheel', end, { passive: true });
  addEventListener('touchstart', end, { passive: true });
  addEventListener('keydown', end);
  const frame = (now) => {
    const p = Math.min(1, (now - start) / dur);
    // Re-measure every frame, in case something above the section is still settling in.
    const to = sectionTop(scroller, el, offset);
    scroller.scrollTo({ top: from + (to - from) * ease(p), behavior: 'instant' });
    if (p < 1) jumpRaf = requestAnimationFrame(frame);
    else end();
  };
  jumpRaf = requestAnimationFrame(frame);
}

// ---------- 3. scroll spy ----------
/** Follows which of `sections` (ordered; a null id = the top) is on screen in `scroller`; calls onChange(id). */
export function scrollSpy(scroller, sections, { top = 0, onChange }) {
  let raf = 0, current;
  const spy = () => {
    raf = 0;
    let id;
    if (jumping) id = jumping.id || null;
    else {
      const line = boxTop(scroller) + top + (scroller.clientHeight - top) * 0.35; // 35% down the visible area
      const atEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
      id = null;
      for (const el of sections) if (el.getBoundingClientRect().top <= line) id = el.id;
      if (scroller.scrollTop < 4) id = null; // the very top is always the first section
      else if (atEnd) id = sections[sections.length - 1].id; // the very bottom is always the last
    }
    if (id !== current) { current = id; onChange(id); }
  };
  const on = () => { if (!raf) raf = requestAnimationFrame(spy); };
  const ro = new ResizeObserver(on);
  ro.observe(isRoot(scroller) ? document.body : scroller.firstElementChild || scroller);
  (isRoot(scroller) ? window : scroller).addEventListener('scroll', on, { passive: true });
  addEventListener('resize', on);
  addEventListener('daybook:jumped', on);
  return { refresh: () => { current = undefined; spy(); } };
}

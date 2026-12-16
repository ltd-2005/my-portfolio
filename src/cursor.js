// Custom cursor: a small dot that sits exactly on the pointer (no lag, no trail) and morphs
// into a solid pill reading "VIEW"
// over anything that can be clicked. Fine pointers only; touch keeps the system cursor.
const CLICKABLE = 'a[href], button:not([disabled]), [role="button"], label[for], summary, [data-cursor]';

export function createCursor() {
  if (!matchMedia('(pointer: fine)').matches) return { setCase() {} };
  const el = document.createElement('div');
  el.className = 'cursor'; el.setAttribute('aria-hidden', 'true');
  document.body.appendChild(el);
  document.documentElement.classList.add('has-cursor');
  let overCase = false, target = null;

  const update = () => {
    const hit = overCase || !!target?.closest?.(CLICKABLE);
    el.classList.toggle('is-pill', hit && !target?.closest?.('[aria-disabled="true"]'));
  };
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    el.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
    el.classList.add('is-on');
    if (e.target !== target) { target = e.target; update(); }
  }, { passive: true });
  addEventListener('pointerdown', () => el.classList.add('is-down'));
  addEventListener('pointerup', () => el.classList.remove('is-down'));
  document.addEventListener('pointerleave', () => el.classList.remove('is-on'));
  // content swaps under a still pointer (panels opening, pages changing) need a fresh check
  new MutationObserver(() => { if (target && !target.isConnected) { target = null; update(); } })
    .observe(document.body, { childList: true, subtree: true });

  return { setCase(on) { overCase = on; update(); } };
}

// One custom scrollbar for the whole site. It lives outside every page and panel, so it never
// unmounts: it follows the page scroll on the shelf and the project page's own scroll while a
// case is open, and stays through the swipe between them. The native bars are hidden in CSS.
export function createScrollbar() {
  const bar = document.createElement('div');
  bar.className = 'sbar';
  bar.setAttribute('aria-hidden', 'true');
  bar.innerHTML = '<div class="sbar__thumb"></div>';
  document.body.append(bar);
  const thumb = bar.firstChild;
  const html = document.documentElement;
  const page = document.scrollingElement || html;
  const MIN = 36;
  let drag = null, last = '';

  const target = () => (html.classList.contains('is-sleeve') ? document.querySelector('.sleeve__body') || page : page);

  function frame() {
    const el = target();
    const track = bar.clientHeight;
    const max = el.scrollHeight - el.clientHeight;
    const size = Math.min(track, Math.max(MIN, track * (el.clientHeight / Math.max(el.scrollHeight, 1))));
    const y = max > 1 ? (el.scrollTop / max) * (track - size) : 0;
    const key = size.toFixed(1) + ':' + y.toFixed(1);
    if (key !== last) {
      last = key;
      thumb.style.height = size + 'px';
      thumb.style.transform = `translate3d(0,${y}px,0)`;
    }
  }

  // Event-driven: reading scrollTop / scrollHeight every animation frame forced a layout flush each
  // frame. Now it updates on scroll, on resize of the page or the project body, and on class changes.
  let queued = 0;
  const queue = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; frame(); }); };
  addEventListener('scroll', queue, { passive: true });
  document.addEventListener('scroll', queue, { passive: true, capture: true });
  addEventListener('resize', queue);
  const ro = new ResizeObserver(queue);
  ro.observe(document.body);
  const watchBody = () => { const b = document.querySelector('.sleeve__body'); if (b) ro.observe(b); };
  watchBody();
  new MutationObserver(() => { watchBody(); queue(); }).observe(html, { attributes: true, attributeFilter: ['class'] });

  thumb.addEventListener('pointerdown', (e) => {
    const el = target();
    drag = { el, y: e.clientY, top: el.scrollTop };
    thumb.setPointerCapture(e.pointerId);
    bar.classList.add('is-drag');
    e.preventDefault();
  });
  thumb.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const { el } = drag;
    const track = bar.clientHeight - thumb.offsetHeight;
    if (track <= 0) return;
    el.scrollTop = drag.top + ((e.clientY - drag.y) / track) * (el.scrollHeight - el.clientHeight);
  });
  const end = () => { drag = null; bar.classList.remove('is-drag'); };
  thumb.addEventListener('pointerup', end);
  thumb.addEventListener('pointercancel', end);
  // a click on the track jumps a page toward it
  bar.addEventListener('pointerdown', (e) => {
    if (e.target !== bar) return;
    const el = target();
    const dir = e.clientY < thumb.getBoundingClientRect().top ? -1 : 1;
    el.scrollBy({ top: dir * el.clientHeight * 0.9, behavior: 'smooth' });
  });

  queue();
  return bar;
}

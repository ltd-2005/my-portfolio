// The gallery: the best frame from each showcase site, scattered down the page. It scrolls
// vertically with the rest of the page (no pin, no sideways track). Each card sits at its own
// column, width and drop, and rises and unmasks as it arrives. Hovering a card opens it up;
// clicking opens the project. Frames are always shown whole, never cropped. With reduced motion
// there is no scroll animation and no pointer drift; the layout and hover stay.
import gsap from 'gsap';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// A hand-placed "random" scatter (fixed, so every visit is the same and nothing jumps on resize):
// first column, column span (of 12), row, and a drop below the row's top in vh. Featured sites come
// first and are big (5 to 8 columns); the rest follow, small (3 to 4 columns). Rows are left uneven
// on purpose, some with two cards and some with one.
const FEATURED = [[1, 7, 1, 0], [8, 5, 1, 12], [4, 7, 2, 0], [1, 6, 3, 0], [7, 6, 3, 10], [1, 5, 4, 10], [6, 7, 4, 0], [2, 7, 5, 0]];
const REST = [[1, 4, 6, 0], [6, 3, 6, 10], [10, 3, 6, 2], [3, 4, 7, 4], [8, 4, 7, 0]];
const END_ROW = 8;
const ARROW = '<svg class="gal__arrow" viewBox="0 0 40 40" aria-hidden="true"><path d="M5 20h29M23 8l12 12-12 12"/></svg>';

export function createGallery(host, { items, reduce, onOpen, onAll }) {
  const nFeat = items.filter((it) => it.feat).length;
  host.innerHTML = `<div class="gal__head grid">
      <h2 class="gal__title" aria-label="Frames from the sites I am proudest of"><span class="m" aria-hidden="true"><span>Frames from the</span></span><br><span class="m" aria-hidden="true"><span><span class="em-b em-a">sites</span> I am <span class="em-b">proudest</span> of</span></span></h2>
      <p class="gal__lede">The <b>featured sites</b> come first and biggest, then five more. Every frame is shown <b>whole and uncropped</b>. Hover a card to open it up, click to read the project.</p>
    </div>
    <ul class="gal__field grid">${items.map((it, k) => { const [c, sp, r, dy] = (it.feat ? FEATURED[k % FEATURED.length] : REST[(k - nFeat) % REST.length]); return `<li class="gal__item${it.feat ? ' gal__item--f' : ''}" style="--c:${c};--sp:${sp};--r:${r};--dy:${dy}vh">
        <button type="button" class="gal__card" data-depth-g="${[9, 14, 19][k % 3]}" aria-label="Open ${esc(it.name)}">
          <span class="gal__frame" style="--ar:${it.w}/${it.h}"><img data-src="${esc(it.sm)}" data-srcset="${esc(it.sm)} 720w, ${esc(it.src)} ${it.w}w" sizes="(max-width: 700px) 90vw, ${it.feat ? 58 : 32}vw" alt="" width="${it.w}" height="${it.h}" decoding="async"></span>
          <span class="gal__cap"><b>${esc(it.name)}</b><span>${esc(it.kind)}</span></span>
        </button></li>`; }).join('')}
      <li class="gal__item gal__item--end" style="--r:${END_ROW}"><button type="button" class="gal__card gal__card--end"><span class="gal__all"><span class="hl">All the work</span></span>${ARROW}</button></li>
    </ul>`;
  const $ = (s) => host.querySelector(s), $$ = (s) => [...host.querySelectorAll(s)];
  $$('.gal__card:not(.gal__card--end)').forEach((b, k) => b.addEventListener('click', () => onOpen(items[k].i)));
  $('.gal__card--end').addEventListener('click', onAll);
  if (reduce) return { host };

  // headline: each line slides up from behind its mask, once; the paragraph fades up
  gsap.fromTo($$('.gal__title .m > span'), { yPercent: 105 }, { yPercent: 0, duration: 1.3, ease: 'expo.out', stagger: 0.085,
    scrollTrigger: { trigger: '.gal__title', start: 'top 90%', once: true } });
  gsap.fromTo($('.gal__lede'), { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 1, ease: 'power2.out', scrollTrigger: { trigger: '.gal__lede', start: 'top 92%', once: true } });

  // each card rises and unmasks from the bottom as it comes into view
  $$('.gal__item').forEach((el) => {
    const f = el.querySelector('.gal__frame, .gal__all');
    gsap.timeline({ defaults: { ease: 'power2.out', duration: 1.1 }, scrollTrigger: { trigger: el, start: 'top 90%', once: true } })
      .fromTo(el, { yPercent: 12, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1 }, 0)
      .fromTo(f, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', onComplete: () => gsap.set(f, { clearProps: 'clipPath' }) }, 0);
  });

  // pointer drift (mouse only): every card moves a little against the pointer, by its own depth
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const move = $$('.gal__card').map((el) => ({ x: gsap.quickTo(el, 'x', { duration: 1.2, ease: 'power3.out' }), d: +(el.dataset.depthG || 14) }));
    host.addEventListener('pointermove', (e) => { const nx = e.clientX / innerWidth - 0.5; move.forEach((m) => m.x(-nx * 2 * m.d)); }, { passive: true });
    host.addEventListener('pointerleave', () => move.forEach((m) => m.x(0)));
  }
  return { host };
}

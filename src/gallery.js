// The gallery: a horizontal walk along the best frame from each showcase site. On a laptop the
// section pins and the wheel moves the track sideways (the scroll distance equals how far the
// track overhangs, so the cards stop the moment the pin lets go). On phones, screens narrower
// than 700px and with reduced motion there is no pin and no scroll animation: the track is a
// plain row you swipe. Frames are always shown whole (never cropped), so the scatter is of landscape cards at several sizes, at different heights and sizes along the track.
import gsap from 'gsap';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ARROW = '<svg class="gal__arrow" viewBox="0 0 40 40" aria-hidden="true"><path d="M5 20h29M23 8l12 12-12 12"/></svg>';

// A hand-placed "random" scatter (fixed, so every visit is the same and nothing jumps on resize):
// width in vw, drop from the top of the field as a share of its height, and the gap before the card.
// Big cards get small drops so nothing ever runs past the foot of the field.
const SCATTER = [[30, 0.05, 0], [21, 0.38, 46], [26, 0.14, 18], [19, 0.46, 58], [32, 0.02, 24], [22, 0.32, 40], [27, 0.18, 14], [20, 0.44, 52]];

export function createGallery(host, { items, reduce, onOpen, onAll }) {
  host.innerHTML = `<div class="gal__pin">
    <div class="gal__head grid">
      <h2 class="gal__title" aria-label="Frames from the sites I am proudest of"><span class="m" aria-hidden="true"><span>Frames from the</span></span><br><span class="m" aria-hidden="true"><span><span class="em-b em-a">sites</span> I am <span class="em-b">proudest</span> of</span></span></h2>
      <p class="gal__lede">One frame from each of eight sites, <b>whole and uncropped</b>. Hover a card to open it up, click to read the project.</p>
    </div>
    <div class="gal__view">
      <ul class="gal__track">${items.map((it, k) => `<li class="gal__item" style="--w:${SCATTER[k % SCATTER.length][0]};--dy:${SCATTER[k % SCATTER.length][1]};--gap:${SCATTER[k % SCATTER.length][2]}px">
        <button type="button" class="gal__card" data-depth-g="${[9, 14, 19][k % 3]}" aria-label="Open ${esc(it.name)}">
          <span class="gal__frame" style="--ar:${it.w}/${it.h}"><img src="${esc(it.sm)}" srcset="${esc(it.sm)} 720w, ${esc(it.src)} ${it.w}w" sizes="(max-width: 700px) 70vw, 30vw" alt="" width="${it.w}" height="${it.h}" loading="lazy" decoding="async"></span>
          <span class="gal__cap"><b>${esc(it.name)}</b><span>${esc(it.kind)}</span></span>
        </button></li>`).join('')}
        <li class="gal__item gal__item--end"><button type="button" class="gal__card gal__card--end"><span class="gal__all">All the work</span>${ARROW}</button></li>
      </ul>
    </div>
    <div class="gal__bar" aria-hidden="true"><i></i></div>
  </div>`;
  const $ = (s) => host.querySelector(s), $$ = (s) => [...host.querySelectorAll(s)];
  const view = $('.gal__view'), track = $('.gal__track'), fill = $('.gal__bar i');
  $$('.gal__card:not(.gal__card--end)').forEach((b, k) => b.addEventListener('click', () => onOpen(items[k].i)));
  $('.gal__card--end').addEventListener('click', onAll);

  // phones and reduced motion: a swipeable row, the bar follows its scroll
  const sync = () => { const max = view.scrollWidth - view.clientWidth; fill.style.transform = `scaleX(${max > 0 ? Math.min(1, view.scrollLeft / max) : 0})`; };
  view.addEventListener('scroll', sync, { passive: true });
  sync();
  if (reduce) return { host };

  const mm = gsap.matchMedia();
  mm.add('(min-width: 700px)', () => {
    host.classList.add('is-pinned');
    view.scrollLeft = 0;
    const cards = $$('.gal__item'), frames = $$('.gal__frame'), bar = $('.gal__bar');
    const dist = () => Math.max(0, track.scrollWidth - innerWidth);

    // pin: vertical scroll moves the track 1:1 and the bar fills in step. No scrub lag, so the
    // cards stop exactly when the pin releases.
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: host, start: 'top top', end: () => '+=' + dist(), pin: true, scrub: true, anticipatePin: 1, invalidateOnRefresh: true } })
      .to(track, { x: () => -dist() }, 0)
      .fromTo(fill, { scaleX: 0 }, { scaleX: 1 }, 0);

    // entrance, scrubbed before the pin: cards rise and unmask from the bottom, one after another
    gsap.timeline({ defaults: { ease: 'power2.out' }, scrollTrigger: { trigger: host, start: 'top bottom', end: 'top 25%', scrub: 0.4 } })
      .fromTo(cards, { yPercent: 28 }, { yPercent: 0, stagger: 0.12, duration: 1 }, 0)
      .fromTo(frames, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', stagger: 0.12, duration: 1 }, 0)
      .fromTo($('.gal__lede'), { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 1 }, 0)
      .fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: 1 }, 0);

    // headline: each line slides up from behind its mask, once
    gsap.fromTo($$('.gal__title .m > span'), { yPercent: 105 }, { yPercent: 0, duration: 1.3, ease: 'expo.out', stagger: 0.085,
      scrollTrigger: { trigger: '.gal__title', start: 'top 90%', once: true } });

    // pointer parallax (mouse only): every card drifts against the pointer by its own depth
    let off = () => {};
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const move = $$('.gal__card').map((el) => ({ x: gsap.quickTo(el, 'x', { duration: 1.2, ease: 'power3.out' }), d: +(el.dataset.depthG || 14) }));
      const on = (e) => { const nx = e.clientX / innerWidth - 0.5; move.forEach((m) => m.x(-nx * 2 * m.d)); };
      const out = () => move.forEach((m) => m.x(0));
      host.addEventListener('pointermove', on, { passive: true }); host.addEventListener('pointerleave', out);
      off = () => { host.removeEventListener('pointermove', on); host.removeEventListener('pointerleave', out); };
    }
    return () => { off(); host.classList.remove('is-pinned'); };
  });
  return { host, mm };
}

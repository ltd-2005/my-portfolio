// The project page that opens from the shelf: title, a ruled spec sheet, the link, and annotated
// screenshots. Opening it, moving to another project and going back all use the same full-screen swipe.
import gsap from 'gsap';
import { TIERS } from './data.js';
import SIZES from './shot-sizes.json';
import { scrambleTo, scribblePath } from './callouts.js';
import { richText, createMarquee, mouseParallax, staticBurst } from './fx.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const FIG = ['First screen', 'Further down', 'A closer look'];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createSleeve({ root, items, onClose, onChange, coverOf }) {
  const page = root.querySelector('.sleeve__page');
  const body = root.querySelector('.sleeve__body');
  // full-screen swipe between projects: a panel sweeps across, the next project is rendered under it
  const wipe = document.createElement('div');
  wipe.className = 'sleeve__wipe'; wipe.setAttribute('aria-hidden', 'true');
  wipe.innerHTML = '<span class="sleeve__wn"></span><span class="sleeve__wt"></span>';
  root.appendChild(wipe);
  const wn = wipe.querySelector('.sleeve__wn'), wt = wipe.querySelector('.sleeve__wt');
  const num = root.querySelector('[data-num]');
  const dial = root.querySelector('.sleeve__dial');
  let cur = 0, open = false, busy = false, io = null;

  dial.innerHTML = items.map((c, i) => `<button type="button" data-go="${i}" aria-label="${pad(i + 1)}: ${esc(c.name)}">${pad(i + 1)}</button>`).join('');

  function shotsHTML(c) {
    const spans = ['full', 'half', 'half'];
    // each frame takes its screenshot's exact pixel shape up front, so nothing is cropped or letterboxed
    return c.shots.map((src, k) => { const [w, h] = SIZES[src] || [1372, 887]; return `<figure class="shot shot--${spans[k % spans.length]}" data-fig>
      <div class="shot__frame" style="aspect-ratio: ${w} / ${h}"><div class="shot__clip">
        <img src="${esc(src)}" srcset="${esc(src.replace('.webp', '-sm.webp'))} 720w, ${esc(src)} ${w}w"
          sizes="${k ? '(max-width: 640px) 100vw, 50vw' : '100vw'}" width="${w}" height="${h}"
          alt="${esc(c.name)}, screenshot ${k + 1}" decoding="async" ${k ? 'loading="lazy"' : ''}></div>
        <i class="x x--tl"></i><i class="x x--tr"></i><i class="x x--bl"></i><i class="x x--br"></i>
      </div>
      <figcaption class="fig"><svg class="fig__svg" aria-hidden="true"><path pathLength="1" d=""/><circle r="3.5"/></svg>
        <span class="fig__n">Fig. ${pad(k + 1)}</span><span class="fig__t">${esc(FIG[k] || 'Detail')}</span></figcaption>
    </figure>`; }).join('');
  }

  function render(i) {
    const c = items[i], nx = items[(i + 1) % items.length];
    num.textContent = `Nº ${pad(i + 1)} / ${pad(items.length)}`;
    dial.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-current', k === i ? 'true' : 'false'));
    const host = (c.url || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
    const visit = c.url
      ? `<a class="btn" href="${esc(c.url)}" target="_blank" rel="noopener"><span class="btn__roll"><span class="btn__in" data-t="Visit site ↗">Visit site ↗</span></span></a>`
      : `<span class="btn btn--off" aria-disabled="true"><span class="btn__roll"><span class="btn__in" data-t="Link coming">Link coming</span></span></span>`;
    body.innerHTML = `<article class="pj" style="--tone:${esc(c.tone)}">
      <p class="pj__kicker"><span>Nº ${pad(i + 1)}</span><span>${esc(TIERS[c.tier])}</span></p>
      <div class="pj__head" data-depth="12">
        <h2 class="pj__title" aria-label="${esc(c.name)}" style="--fit:${Math.max(...c.name.split(' ').map((w) => w.length))}">${c.name.split(' ').map((w) => `<span class="w" aria-hidden="true">${[...w].map((ch) => `<span class="m"><span class="c">${esc(ch)}</span></span>`).join('')}</span>`).join(' ')}</h2>
        <svg class="pj__scribble" aria-hidden="true" viewBox="0 0 400 40" preserveAspectRatio="none"><path pathLength="1" d="M4 26 C 70 14, 140 32, 210 20 S 330 12, 396 22"/></svg>
      </div>
      <dl class="pj__spec">
        <div><dt>Client</dt><dd data-v="${esc(c.kind)}"></dd></div>
        <div><dt>Place</dt><dd data-v="${esc(c.place)}"></dd></div>
        <div><dt>Shelf</dt><dd data-v="${esc(TIERS[c.tier])}"></dd></div>
        <div><dt>Role</dt><dd data-v="Design and development"></dd></div>
        <div><dt>Address</dt><dd>${c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener" data-v="${esc(host)}"></a>` : '<span data-v="Coming"></span>'}</dd></div>
      </dl>
      <div class="pj__about">
        <p class="pj__blurb" data-blurb></p>
        <div class="pj__cta">${visit}</div>
      </div>
      <div class="pj__shots">${shotsHTML(c)}</div>
      <div class="mq pj__mq" aria-hidden="true" data-pjmq></div>
      <section class="pj__go" data-go-cta>
        <div class="pj__gorow">
          <svg class="pj__arrow pj__arrow--l" viewBox="0 0 160 70" aria-hidden="true"><path pathLength="1" d="M6 18 C 40 6, 80 52, 118 40 C 130 36, 140 33, 150 34"/><path pathLength="1" d="M136 22 L 151 34 L 135 45"/></svg>
          <div class="pj__gobtn">${visit}</div>
          <svg class="pj__arrow pj__arrow--r" viewBox="0 0 160 70" aria-hidden="true"><path pathLength="1" d="M6 18 C 40 6, 80 52, 118 40 C 130 36, 140 33, 150 34"/><path pathLength="1" d="M136 22 L 151 34 L 135 45"/></svg>
        </div>
        <p class="pj__gonote">… and see for <b>yourself!</b></p>
      </section>
      <section class="pj__next" data-nextwrap>
        <button type="button" class="pj__nx" data-next aria-label="Next on the shelf: ${esc(nx.name)}">
          <span class="pj__nk">Next on the shelf</span>
          <span class="pj__nn">${esc(nx.name)} <span aria-hidden="true">→</span></span>
          <span class="pj__nm"><span>Nº ${pad(((i + 1) % items.length) + 1)}</span><span>${esc(nx.kind)}</span></span>
          <span class="pj__case" aria-hidden="true"><span class="pj__spine"></span><span class="pj__cover"><img src="${esc(nx.shots[0].replace('.webp', '-sm.webp'))}" alt="" decoding="async"></span><i class="pj__lid"></i></span>
        </button>
      </section>
    </article>`;
    // the first sentence of the blurb carries the accent; the rest stays plain
    const m = c.blurb.match(/^(.+?[.!?])(\s|$)(.*)$/s);
    richText(body.querySelector('[data-blurb]'), m ? `_${m[1]}_ ${m[3]}` : c.blurb);
    // a marquee of this site's name, details and screenshots
    const words = [c.name, c.kind, c.place, TIERS[c.tier]], shots = c.shots.map((s) => ({ src: s.replace('.webp', '-sm.webp') }));
    createMarquee(body.querySelector('[data-pjmq]'), words.flatMap((w, k) => [{ text: w }, shots[k % shots.length]]), { speed: 0.04 });
    const src = coverOf?.((i + 1) % items.length);
    if (src?.width) {
      const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height;
      cv.getContext('2d').drawImage(src, 0, 0);
      body.querySelector('.pj__cover').replaceChildren(cv);
    }
    body.scrollTop = 0;
    animateIn();
  }

  function animateIn() {
    const art = body.querySelector('.pj');
    if (reduce) { art.querySelectorAll('[data-v]').forEach((el) => { el.textContent = el.dataset.v; }); return; }
    gsap.fromTo(art.querySelectorAll('.pj__title .c'), { yPercent: 118 }, { yPercent: 0, duration: 0.8, ease: 'expo.out', stagger: 0.025, delay: 0.05 });
    gsap.fromTo(art.querySelector('.pj__scribble path'), { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.9, ease: 'power2.inOut', delay: 0.45 });
    gsap.fromTo(art.querySelectorAll('.pj__kicker span'), { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'expo.out', stagger: 0.06 });
    const rows = art.querySelectorAll('.pj__spec > div');
    gsap.fromTo(rows, { '--rule': 0 }, { '--rule': 1, duration: 0.9, ease: 'expo.out', stagger: 0.07, delay: 0.2 });
    rows.forEach((r, k) => { const v = r.querySelector('[data-v]'); setTimeout(() => scrambleTo(v, v.dataset.v), 320 + k * 70); });
    gsap.fromTo(art.querySelectorAll('.pj__about > *'), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'expo.out', stagger: 0.08, delay: 0.35 });
    // screenshots unmask and get annotated as they scroll into view
    io?.disconnect();
    io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      if ('nextwrap' in e.target.dataset || 'goCta' in e.target.dataset) e.target.classList.add('is-in'); else revealFig(e.target);
    }), { root: body, threshold: 0.25 });
    const nw = art.querySelector('[data-nextwrap]');
    if (nw) io.observe(nw);
    const gc = art.querySelector('[data-go-cta]');
    if (gc) io.observe(gc);
    art.querySelectorAll('.shot__frame img').forEach((im) => {
      const fit = () => { if (im.naturalWidth) im.closest('.shot__frame').style.aspectRatio = `${im.naturalWidth} / ${im.naturalHeight}`; };
      if (im.complete) fit(); else im.addEventListener('load', fit, { once: true });
    });
    art.querySelectorAll('[data-fig]').forEach((f) => { gsap.set(f.querySelector('.shot__frame'), { clipPath: 'inset(18% 18% 18% 18%)' }); gsap.set(f.querySelectorAll('.x, .fig > span'), { autoAlpha: 0 }); io.observe(f); });
  }

  mouseParallax(root);

  function revealFig(f) {
    const frame = f.querySelector('.shot__frame');
    gsap.to(frame, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.out' });
    gsap.fromTo(frame.querySelector('img'), { scale: 1.18 }, { scale: 1, duration: 1.6, ease: 'expo.out' });
    gsap.to(f.querySelectorAll('.x'), { autoAlpha: 1, duration: 0.3, stagger: 0.05, delay: 0.5 });
    // leader line from a point on the screenshot out to the caption
    const svg = f.querySelector('.fig__svg'), path = svg.querySelector('path'), dot = svg.querySelector('circle');
    const fr = f.getBoundingClientRect(), cap = f.querySelector('.fig').getBoundingClientRect();
    const ax = fr.width * 0.14, ay = fr.height * 0.18;
    const ox = cap.left - fr.left, oy = cap.top - fr.top;
    svg.setAttribute('viewBox', `0 0 ${fr.width} ${fr.height}`);
    svg.style.cssText = `left:${-ox}px; top:${-oy}px; width:${fr.width}px; height:${fr.height}px;`;
    const capY = oy + cap.height - 2;
    path.setAttribute('d', `M${ax.toFixed(1)} ${ay.toFixed(1)} L${(ox + 0).toFixed(1)} ${capY.toFixed(1)} L${(ox + cap.width).toFixed(1)} ${capY.toFixed(1)}`);
    dot.setAttribute('cx', ax.toFixed(1)); dot.setAttribute('cy', ay.toFixed(1));
    gsap.fromTo(dot, { scale: 0, transformOrigin: 'center', transformBox: 'fill-box' }, { scale: 1, duration: 0.4, ease: 'back.out(3)', delay: 0.6 });
    gsap.fromTo(path, { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.8, ease: 'power3.inOut', delay: 0.65 });
    const [n, t] = f.querySelectorAll('.fig > span');
    gsap.to([n, t], { autoAlpha: 1, duration: 0.2, delay: 1.1 });
    gsap.delayedCall(1.1, () => { scrambleTo(n, n.textContent); scrambleTo(t, t.textContent, 60); });
  }

  // The swipe: a warm panel sweeps across carrying a label and a big title, `swap` runs while the
  // screen is covered, then the panel carries on out the other side. dir +1 sweeps right to left
  // (next, open), -1 left to right (previous, back).
  function sweep(dir, label, title, swap, done) {
    busy = true;
    if (reduce) {
      gsap.timeline({ onComplete: () => { busy = false; done?.(); } })
        .to(root, { autoAlpha: 0, duration: 0.15 }).add(swap).to(root, { autoAlpha: () => (open ? 1 : 0), duration: 0.25 });
      return;
    }
    staticBurst();
    wn.textContent = label; wt.textContent = title;
    gsap.timeline({ onComplete: () => { busy = false; gsap.set(wipe, { visibility: 'hidden' }); gsap.set(page, { clearProps: 'transform' }); done?.(); } })
      .set(wipe, { visibility: 'visible', xPercent: 100 * dir })
      .set([wn, wt], { xPercent: 0, autoAlpha: 1 })
      .to(wipe, { xPercent: 0, duration: 0.62, ease: 'expo.inOut' }, 0)
      .to(page, { xPercent: -14 * dir, duration: 0.62, ease: 'expo.inOut' }, 0)
      .fromTo([wn, wt], { x: 120 * dir }, { x: 0, duration: 0.8, ease: 'expo.out', stagger: 0.05 }, 0.18)
      .add(swap)
      .set(page, { xPercent: 14 * dir })
      .to(wipe, { xPercent: -100 * dir, duration: 0.7, ease: 'expo.inOut' }, '+=0.12')
      .to([wn, wt], { x: -80 * dir, duration: 0.7, ease: 'expo.inOut' }, '<')
      .to(page, { xPercent: 0, duration: 0.7, ease: 'expo.inOut' }, '<');
  }
  const label = (i) => `Nº ${pad(i + 1)} / ${pad(items.length)}`;

  function go(i, dir) {
    if (busy) return;
    const n = items.length;
    i = (i + n) % n;
    if (i === cur && open) return;
    dir = dir || ((i - cur + n) % n <= n / 2 ? 1 : -1);
    cur = i;
    sweep(dir, label(i), items[i].name, () => { render(i); onChange?.(i); history.replaceState(null, '', `#cd-${i + 1}`); });
  }

  // open from the shelf: the swipe comes in over the shelf and leaves the project page behind it.
  // `covered` runs once the shelf is hidden (the shelf can stop drawing then).
  function show(i, covered) {
    if (open || busy) return;
    open = true; cur = i;
    gsap.set(page, { autoAlpha: 0 });
    gsap.set(root, { autoAlpha: 1 });
    root.hidden = false;
    sweep(1, label(i), items[i].name, () => {
      render(i);
      gsap.set(page, { autoAlpha: 1 });
      document.documentElement.classList.add('is-sleeve');
      history.replaceState(null, '', `#cd-${i + 1}`);
      covered?.();
    }, () => body.focus({ preventScroll: true }));
  }

  // back to the shelf: the same swipe in reverse, the shelf is waiting under it
  function hide() {
    if (!open || busy) return;
    io?.disconnect();
    sweep(-1, 'Back to the shelf', 'My works', () => {
      open = false; body.innerHTML = '';
      gsap.set(page, { autoAlpha: 0 });
      document.documentElement.classList.remove('is-sleeve');
      history.replaceState(null, '', location.pathname + location.search);
      onClose?.(cur);
    }, () => { root.hidden = true; gsap.set(page, { autoAlpha: 1 }); });
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.go) go(+b.dataset.go);
    else if ('next' in b.dataset) go(cur + 1, 1);
    else if ('prev' in b.dataset) go(cur - 1, -1);
    else if ('close' in b.dataset) hide();
  });
  addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); hide(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1, 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1, -1); }
  });

  return { show, hide, get open() { return open; }, get current() { return cur; } };
}

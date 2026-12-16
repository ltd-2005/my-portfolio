// Inside the TV: every website is a channel. Power on/off, channel flips with a static burst.
import gsap from 'gsap';
import { TIERS } from './data.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');

export function createCRT({ root, channels, onClose }) {
  const glass = root.querySelector('.crt__glass');
  const body = root.querySelector('.crt__body');
  const num = root.querySelector('[data-crt-num]');
  const dial = root.querySelector('.crt__dial');
  const stat = root.querySelector('.crt__static');
  const sg = stat.getContext('2d');
  let cur = 0, open = false, busy = false;

  dial.innerHTML = channels.map((c, i) => `<button type="button" data-ch="${i}" aria-label="Channel ${i + 1}: ${esc(c.name)}">${pad(i + 1)}</button>`).join('');

  function shotsHTML(c) {
    const spans = ['full', 'half', 'half'];
    return c.shots.map((src, k) => `<figure class="shot shot--${spans[k % spans.length]}">
      <img src="${esc(src)}" srcset="${esc(src.replace('.webp', '-sm.webp'))} 720w, ${esc(src)} 1372w"
        sizes="${k ? '(max-width: 640px) 100vw, 50vw' : '100vw'}" width="1372" height="858"
        alt="${esc(c.name)}, screenshot ${k + 1}" decoding="async" ${k ? 'loading="lazy"' : ''}>
    </figure>`).join('');
  }

  function render(i) {
    const c = channels[i];
    num.textContent = `CH ${pad(i + 1)} / ${pad(channels.length)}`;
    dial.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-current', k === i ? 'true' : 'false'));
    const visit = c.url
      ? `<a class="btn" href="${esc(c.url)}" target="_blank" rel="noopener"><span class="btn__roll"><span class="btn__in" data-t="Visit site ↗">Visit site ↗</span></span></a>`
      : `<span class="btn btn--off" aria-disabled="true"><span class="btn__roll"><span class="btn__in" data-t="Link coming">Link coming</span></span></span>`;
    body.innerHTML = `<article class="ch">
      <h2 class="ch__title" aria-label="${esc(c.name)}" style="--fit:${Math.max(...c.name.split(' ').map((w) => w.length))}">${c.name.split(' ').map((w) => `<span class="w" aria-hidden="true">${[...w].map((ch) => `<span class="m"><span class="c">${esc(ch)}</span></span>`).join('')}</span>`).join(' ')}</h2>
      <div class="ch__meta">
        <dl><dt>Client</dt><dd>${esc(c.kind)}</dd><dt>Place</dt><dd>${esc(c.place)}</dd><dt>Shelf</dt><dd>${esc(TIERS[c.tier])}</dd><dt>Role</dt><dd>Design and development</dd></dl>
        <p class="ch__blurb">${esc(c.blurb)}</p>
        <div class="ch__cta">${visit}</div>
      </div>
      <div class="ch__shots">${shotsHTML(c)}</div>
      <div class="ch__next"><button type="button" data-next>Next channel ▸ <b>${esc(channels[(i + 1) % channels.length].name)}</b></button></div>
    </article>`;
    body.scrollTop = 0;
    gsap.fromTo(body.querySelectorAll('.ch__title .c'), { yPercent: 115 }, { yPercent: 0, duration: 0.7, ease: 'power3.out', stagger: 0.025, delay: 0.05 });
    gsap.fromTo(body.querySelectorAll('.ch__meta > *, .shot'), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'expo.out', stagger: 0.06, delay: 0.15 });
  }

  function staticBurst(dur = 0.32) {
    stat.width = 160; stat.height = 100;
    const st = { a: 1 };
    let raf;
    const draw = () => {
      const d = sg.createImageData(160, 100);
      for (let p = 0; p < d.data.length; p += 4) { const v = Math.random() * 255; d.data[p] = d.data[p + 1] = d.data[p + 2] = v; d.data[p + 3] = 255; }
      sg.putImageData(d, 0, 0); stat.style.opacity = st.a; raf = requestAnimationFrame(draw);
    };
    draw();
    return gsap.to(st, { a: 0, duration: dur, ease: 'power2.in', delay: 0.12, onComplete: () => { cancelAnimationFrame(raf); stat.style.opacity = 0; } });
  }

  function go(i) {
    if (busy) return;
    i = (i + channels.length) % channels.length;
    if (i === cur && open) return;
    cur = i; render(i); staticBurst();
    history.replaceState(null, '', `#ch-${i + 1}`);
  }

  function powerOn(i) {
    open = true; busy = true; cur = i;
    root.hidden = false; render(i);
    document.documentElement.classList.add('is-crt');
    gsap.timeline({ onComplete: () => { busy = false; body.focus({ preventScroll: true }); } })
      .fromTo(glass, { scaleX: 0.02, scaleY: 0.003, filter: 'brightness(4)' }, { scaleX: 1, duration: 0.22, ease: 'power2.out' })
      .to(glass, { scaleY: 1, duration: 0.32, ease: 'expo.out' })
      .to(glass, { filter: 'brightness(1)', duration: 0.5, ease: 'power2.out' }, '<');
    history.replaceState(null, '', `#ch-${i + 1}`);
  }

  function powerOff() {
    if (!open || busy) return;
    busy = true;
    gsap.timeline({ onComplete: () => {
        root.hidden = true; open = false; busy = false; body.innerHTML = '';
        document.documentElement.classList.remove('is-crt');
        history.replaceState(null, '', location.pathname + location.search);
        onClose?.();
      } })
      .to(glass, { scaleY: 0.004, filter: 'brightness(3)', duration: 0.22, ease: 'power3.in' })
      .to(glass, { scaleX: 0.0, duration: 0.2, ease: 'power3.in' });
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.ch) go(+b.dataset.ch);
    else if ('next' in b.dataset) go(cur + 1);
    else if ('prev' in b.dataset) go(cur - 1);
    else if ('power' in b.dataset) powerOff();
  });
  addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); powerOff(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
    else if (/^[1-9]$/.test(e.key) && +e.key <= channels.length) go(+e.key - 1);
  });

  return { powerOn, powerOff, get open() { return open; }, get current() { return cur; } };
}

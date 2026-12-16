import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { PROFILE, CHANNELS, TIERS, STATEMENT, MARQUEE, PRINCIPLES, CREDITS } from './data.js';
import { createCRT } from './channels.js';

gsap.registerPlugin(ScrollTrigger);
gsap.config({ force3D: 'auto' });
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);

// ---------- one scroll clock: GSAP ticker drives Lenis and ScrollTrigger ----------
const lenis = new Lenis({ duration: 1.15, easing: (t) => 1 - Math.pow(1 - t, 4), smoothWheel: !reduce });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((t) => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);
lenis.stop();
window.__lenis = lenis;

// ---------- content from data ----------
$('[data-hero-back]').textContent = PROFILE.heroBack;
$('[data-hero-front]').textContent = PROFILE.heroFront;
$('.statement__text').textContent = STATEMENT;
$('.about__text').textContent = `${PROFILE.name} designs and builds motion-rich websites from a reference, a brief and a lot of measuring. Every site here started as a study of something great and ended as its own thing, tuned until it scrolls like glass on a laptop and a phone.`;
$('[data-credit]').textContent = CREDITS;
$('.contact__links').innerHTML = PROFILE.links.map((l) => `<li><a href="${esc(l.href)}"${l.decoy ? '' : ' target="_blank" rel="noopener"'}>${esc(l.label)} ↗</a></li>`).join('');
$('.principles__list').innerHTML = PRINCIPLES.map((p, i) => `<li><span class="n">${pad(i + 1)}</span><p class="t">${esc(p.t)}</p><span class="k">${esc(p.k)}</span></li>`).join('');
$('.work__list').innerHTML = [1, 2, 3].map((t) => `<li class="work__tier">${esc(TIERS[t])}</li>` + CHANNELS.map((c, i) => c.tier !== t ? '' :
  `<li><button type="button" data-watch="${i}"><span>CH ${pad(i + 1)}</span><span>${esc(c.name)}</span><span>${esc(c.kind)}</span></button></li>`).join('')).join('');
const mItems = MARQUEE.map((w) => `<span class="marquee__item">${esc(w)}<span class="marquee__star">✳</span></span>`).join('');
$('.marquee__track').innerHTML = mItems + mItems;

if (matchMedia('(pointer: coarse)').matches) $('.hero__hint').textContent = 'or tap the TV';

// ---------- clock ----------
function tick() {
  const t = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: PROFILE.tz }).format(new Date());
  $$('[data-clock]').forEach((el) => { el.textContent = `${PROFILE.town.toUpperCase()} ${t}`; });
}
tick(); setInterval(tick, 20000);

// ---------- welcome: black cover until fonts and the TV are ready ----------
const welcome = $('#welcome');
const fontsReady = document.fonts.ready.then(() => new Promise((r) => setTimeout(r, 700)));
fontsReady.then(() => welcome.classList.add('show-mark'));
let heroReady;
const heroReadyP = new Promise((r) => { heroReady = r; });
const cap = new Promise((r) => setTimeout(r, 4500));

// ---------- TV ----------
let tv = null;
const crt = createCRT({
  root: $('#crt'), channels: CHANNELS,
  onClose: () => { tv?.resume(); tv?.diveOut(); lenis.start(); },
});

async function bootTV() {
  try {
    const { createTV, pickTier } = await import('./tv.js');
    tv = await createTV({ canvas: $('.hero__canvas'), channels: CHANNELS, tier: pickTier(), onReady: heroReady });
    window.__tv = tv;
  } catch (e) {
    console.warn('TV unavailable, showing the page without 3D', e);
    heroReady();
  }
}
bootTV();

Promise.race([Promise.all([fontsReady, heroReadyP]), cap]).then(() => {
  setTimeout(() => {
    welcome.classList.add('out');
    lenis.start();
    tv?.intro();
    heroIntro();
    const m = location.hash.match(/^#ch-(\d+)$/);
    if (m) setTimeout(() => openChannel(Math.min(CHANNELS.length, +m[1]) - 1), 900);
  }, 350);
});

let opening = false;
function openChannel(i = 0) {
  if (opening || crt.open) return;
  opening = true;
  const go = () => {
    lenis.stop();
    tv?.setChannel(i);
    if (tv && !reduce) tv.diveIn(() => { tv.pause(); crt.powerOn(i); opening = false; });
    else { crt.powerOn(i); opening = false; }
  };
  if (lenis.scroll > 4) lenis.scrollTo(0, { duration: 1.1, onComplete: () => setTimeout(go, 60) });
  else go();
}

$('[data-power-on]').addEventListener('click', () => openChannel(0));
$('.hero__canvas').addEventListener('click', () => openChannel(0));
addEventListener('keydown', (e) => {
  if (crt.open || opening || e.metaKey || e.ctrlKey || e.altKey) return;
  if (['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'PageDown', 'PageUp', 'Home', 'End', 'ArrowDown', 'ArrowUp', ' '].includes(e.key)) return;
  if (e.target.closest?.('a,button,input,textarea')) { if (e.key === 'Enter') return; }
  if (lenis.scroll > innerHeight * 0.6) return; // "any key" only while the TV is on screen
  e.preventDefault();
  openChannel(/^[1-9]$/.test(e.key) && +e.key <= CHANNELS.length ? +e.key - 1 : 0);
});

// ---------- work list drives the preview ----------
let workIdx = 0;
function setWork(i) {
  workIdx = i; const c = CHANNELS[i];
  const scr = $('.work__screen');
  scr.style.backgroundColor = c.tone;
  const img = new Image(); img.src = c.shots[0].replace('.webp', '-sm.webp'); img.alt = ''; img.decoding = 'async';
  img.decode().catch(() => {}).then(() => {
    if (workIdx !== i) return;
    const old = [...scr.querySelectorAll('img')];
    scr.appendChild(img);
    gsap.fromTo(img, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35, onComplete: () => old.forEach((o) => o.parentNode && o.parentNode.removeChild(o)) });
  });
  $('.work__label').innerHTML = `<span>${esc(c.name)}</span><small>CH ${pad(i + 1)} · ${esc(c.place)}</small>`;
  $$('.work__list button').forEach((b, k) => b.setAttribute('aria-current', k === i ? 'true' : 'false'));
}
setWork(0);
$$('.work__list button').forEach((b) => {
  b.addEventListener('mouseenter', () => setWork(+b.dataset.watch));
  b.addEventListener('focus', () => setWork(+b.dataset.watch));
  b.addEventListener('click', () => openChannel(+b.dataset.watch));
});
$('.work__preview').addEventListener('click', () => openChannel(workIdx));

// ---------- text helpers ----------
function splitChars(el, cls = 'c') {
  const text = el.textContent; el.setAttribute('aria-label', text); el.textContent = '';
  text.split(' ').forEach((word, wi, arr) => {
    const w = document.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true');
    [...word].forEach((ch) => { const s = document.createElement('span'); s.className = cls; s.textContent = ch; w.appendChild(s); });
    el.appendChild(w); if (wi < arr.length - 1) el.appendChild(document.createTextNode(' '));
  });
  return $$('.' + cls, el);
}
function maskChars(el) {
  const text = el.textContent; el.setAttribute('aria-label', text); el.textContent = '';
  const out = [];
  text.split(' ').forEach((word, wi, arr) => {
    const w = document.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true'); w.style.whiteSpace = 'nowrap';
    [...word].forEach((ch) => { const m = document.createElement('span'); m.className = 'm'; const c = document.createElement('span'); c.textContent = ch; m.appendChild(c); w.appendChild(m); out.push(c); });
    el.appendChild(w); if (wi < arr.length - 1) el.appendChild(document.createTextNode(' '));
  });
  return out;
}

// scramble mono labels like a signal tuning in
const GLYPHS = '!<>-_\\/[]{}—=+*^?#01';
function scramble(el) {
  const final = el.dataset.final ?? (el.dataset.final = el.innerHTML);
  if (final.includes('<')) return; // keep markup-bearing labels as they are
  const len = final.length; let f = 0;
  const id = setInterval(() => {
    f++;
    el.textContent = [...final].map((ch, i) => (ch === ' ' || i < f / 1.6 ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join('');
    if (f / 1.6 >= len) { clearInterval(id); el.textContent = final; }
  }, 28);
}

function heroIntro() {
  if (reduce) return;
  const back = maskChars($('[data-hero-back]'));
  const front = maskChars($('[data-hero-front]'));
  gsap.fromTo(back, { yPercent: 110 }, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.06, delay: 0.25, onComplete: () => back.forEach((c) => c.parentNode.classList.add('done')) });
  gsap.fromTo(front, { yPercent: -110 }, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.06, delay: 0.55, onComplete: () => front.forEach((c) => c.parentNode.classList.add('done')) });
  gsap.from('.hero__foot > *', { autoAlpha: 0, y: 16, duration: 0.9, ease: 'expo.out', stagger: 0.08, delay: 0.9 });
  $$('.nav [data-scramble], .hero__role').forEach((el, i) => setTimeout(() => scramble(el), 600 + i * 90));
}

// ---------- reveals ----------
if (!reduce) {
  $$('[data-fill]').forEach((el) => {
    const chars = splitChars(el, 'fc');
    gsap.to(chars, { color: '#ede9e3', stagger: 0.02, ease: 'none',
      scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true } });
  });
  $$('[data-chars]').forEach((el) => {
    const chars = maskChars(el);
    gsap.fromTo(chars, { yPercent: 110 }, { yPercent: 0, duration: 0.9, ease: 'power3.out', stagger: 0.03,
      scrollTrigger: { trigger: el, start: 'top 85%' }, onComplete: () => chars.forEach((c) => c.parentNode.classList.add('done')) });
  });
  $$('.principles__list li, .work__list li, .contact__links li').forEach((el) => {
    gsap.from(el, { autoAlpha: 0, y: 30, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 92%' } });
  });
  gsap.from('.work__preview', { clipPath: 'inset(22% 22% 22% 22%)', duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.work__preview', start: 'top 85%' } });
  gsap.from('.contact__big > .m > span', { yPercent: 110, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.contact__big', start: 'top 88%' } });

  // marquee: steady drift, nudged by scroll speed (eased), never changes width
  const track = $('.marquee__track'); let x = 0, boost = 0;
  gsap.ticker.add((t, dt) => {
    const half = track.scrollWidth / 2; if (!half) return;
    boost += (Math.min(Math.abs(lenis.velocity || 0), 40) * 0.08 - boost) * 0.08;
    x -= (0.045 + boost * 0.02) * dt; if (-x >= half) x += half;
    track.style.transform = `translate3d(${x}px,0,0)`;
  });

  // end of page: everything but the wordmark slides to its nearest edge
  const exits = $$('[data-exit]');
  gsap.timeline({ scrollTrigger: { trigger: '.foot', start: 'top 70%', end: 'bottom bottom', scrub: true } })
    .to(exits, { x: (i, el) => (el.dataset.exit === 'left' ? -innerWidth * 0.6 : el.dataset.exit === 'right' ? innerWidth * 0.6 : 0),
      y: (i, el) => (el.dataset.exit === 'bottom' ? 160 : 0), autoAlpha: 0, ease: 'power2.in', stagger: 0.04 }, 0.5)
    .from('.foot__mark', { yPercent: 40, ease: 'none' }, 0);
}

// debug seek for screenshots: ?debug
if (params.has('debug')) window.__debug = { openChannel, crt, lenis };

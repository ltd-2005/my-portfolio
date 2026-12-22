import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import SHOT_SIZES from './shot-sizes.json';
import { PROFILE, CHANNELS, GALLERY, TIERS, STATEMENT, ABOUT, INLINE_SHOTS, MARQUEE, MARQUEE2, PRINCIPLES } from './data.js';
import { createSleeve } from './sleeve.js';
import { createCursor } from './cursor.js';
import { pickTier, startBake } from './tier.js';
import { createCallouts, scrambleTo } from './callouts.js';
import { createGallery } from './gallery.js';
import { lazyImages, openLazy, loadCover } from './lazy.js';
import { pixelIn, grain, staticOverlay, fpsCounter, richText, sprinkle, createMarquee, kinetic, mouseParallax } from './fx.js';
import { smoothWheel, scrollToSection, scrollSpy } from './scroll.js';

grain();

// ---------- theme: light by default (set before paint in index.html), dark is the original night scene ----------
const html = document.documentElement;
const themeBtn = document.querySelector('[data-theme-toggle]');
function paintThemeBtn() {
  const next = html.dataset.theme === 'light' ? 'Dark' : 'Light';
  themeBtn.querySelector('[data-theme-label]').textContent = next;
  themeBtn.querySelector('.theme__t').dataset.t = next;
  themeBtn.setAttribute('aria-label', `Switch to ${next.toLowerCase()} mode`);
}
paintThemeBtn();
let fadeT;
themeBtn.addEventListener('click', () => {
  const t = html.dataset.theme === 'light' ? 'dark' : 'light';
  html.classList.add('theme-fade'); clearTimeout(fadeT); fadeT = setTimeout(() => html.classList.remove('theme-fade'), 600);
  html.dataset.theme = t;
  try { localStorage.setItem('theme', t); } catch (e) { /* private mode: the choice lasts this visit */ }
  paintThemeBtn();
  shelf?.setTheme?.(t);
  paintDusk();
});

gsap.registerPlugin(ScrollTrigger);
const night = { '--bg': '#0b0a09', '--ink': '#ede9e3', '--hi': '#ffb46b' }, paper = { '--bg': '#ebe5da', '--ink': '#16130f', '--hi': '#b5531c' };
let dusk = false;
gsap.config({ force3D: 'auto' });
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);

// ---------- one page: the shelf first, About below it, then the rest ----------
// The page scrolls natively; Daybook's wheel glide (src/scroll.js) smooths mouse-wheel notches,
// trackpads and touch keep their own momentum. GSAP's ticker reads the page's speed for the marquees.
const page = $('#page'), root = document.scrollingElement;
gsap.ticker.lagSmoothing(0);
let panelV = 0, panelLast = 0;
gsap.ticker.add(() => { const y = root.scrollTop; panelV = y - panelLast; panelLast = y; });
const NAV_OFFSET = 60; // the contact block lands just under the nav
const OFFSETS = { about: 0, shelf: 0, work: NAV_OFFSET, contact: NAV_OFFSET };
function goTo(id, instant = false) {
  const el = id === 'top' ? null : $(`#${id}`);
  scrollToSection(root, el, { offset: OFFSETS[id] ?? 0, instant });
}

// ---------- content from data ----------
$('[data-hero-back]').textContent = PROFILE.heroBack;
$('[data-hero-front]').textContent = PROFILE.heroFront;
const fillChars = new Map();
richText($('.statement__text'), STATEMENT, { chars: true, cls: 'fc' });
fillChars.set($('.about__text'), richText($('.about__text'), ABOUT, { chars: true, cls: 'fc' }));
$('.contact__links').innerHTML = PROFILE.links.map((l) => `<li><a href="${esc(l.href)}"${l.decoy ? '' : ' target="_blank" rel="noopener"'}>${esc(l.label)} ↗</a></li>`).join('');
$('.principles__list').innerHTML = PRINCIPLES.map((p, i) => `<li><span class="n">${pad(i + 1)}</span><p class="t">${esc(p.t)}</p><span class="k"><span class="tag" data-scr>${esc(p.k)}</span></span></li>`).join('');
// the index: one big centred serif row per site. A pill screenshot opens between two of the words on
// hover (after the name when it is a single word); it starts pixelated and sharpens in a blink.
const splitName = (n) => { const w = n.split(' '); return [w[0], w.slice(1).join(' ')]; };
$('.work__list').innerHTML = [1, 2, 3].map((t) => `<li class="work__tier"><span class="tag" data-scr>${esc(TIERS[t])}</span></li>` + CHANNELS.map((c, i) => {
  if (c.tier !== t) return '';
  const [a, b] = splitName(c.name);
  const sz = SHOT_SIZES[c.shots[0]];
  return `<li><button type="button" data-watch="${i}"><span class="wr__n" data-scr>Nº ${pad(i + 1)}</span>`
    + `<span class="wr__name" aria-label="${esc(c.name)}"><span aria-hidden="true">${esc(a)}<span class="wr__slot"><span class="wr__pill"><img data-src="${esc(c.shots[0].replace('.webp', '-sm.webp'))}" alt="" width="${sz[0]}" height="${sz[1]}" decoding="async"></span></span>${b ? ' ' + esc(b) : ''}</span></span>`
    + `<span class="wr__k" data-scr>${esc(c.kind)}</span></button></li>`;
}).join('')).join('');
// the panel's paragraphs get screenshots set between their words; the fills then reveal the
// pictures in reading order along with the letters
$$('.principles__list .t').forEach((el, i) => richText(el, PRINCIPLES[i].t));
$('.about__text').setAttribute('data-plain', ''); // About reads clean, no pictures in the line
sprinkle([$('.statement__text'), $('.about__text')], INLINE_SHOTS);
const charsOf = (el) => [...el.querySelectorAll('.fc, .ip')];
fillChars.forEach((chars, el) => fillChars.set(el, charsOf(el)));
const leadAll = charsOf($('.statement__text'));
// two marquees in the panel: words only
createMarquee($('[data-marquee="a"]'), MARQUEE.map((text) => ({ text })), { velocity: () => panelV });
createMarquee($('[data-marquee="b"]'), MARQUEE2.map((text) => ({ text })), { dir: 1, speed: 0.035, velocity: () => panelV });


// ---------- welcome: black cover until fonts and the shelf are ready ----------
const welcome = $('#welcome');
const fontsReady = document.fonts.ready.then(() => new Promise((r) => setTimeout(r, 700)));
fontsReady.then(() => welcome.classList.add('show-mark'));
let heroReady;
const heroReadyP = new Promise((r) => { heroReady = r; });
const cap = new Promise((r) => setTimeout(r, 4500));
let gateOpen;
const gateP = new Promise((r) => { gateOpen = r; });
// the covers the first view shows (the shelf opens on case 0, with 1 and 2 to its right and the last
// two to its left) start downloading the moment the three.js chunk has arrived, not before: until
// then every byte of a slow connection belongs to the script, fonts and styles that gate the page
const primeCovers = () => [0, 1, CHANNELS.length - 1, 2, CHANNELS.length - 2].forEach((i) => loadCover(CHANNELS[i].shots[0]));

// ---------- the shelf of cases ----------
let shelf = null, callouts = null;
const cursor = createCursor();

// the name of the case in focus, up in the free space beside MY: the old name rolls up and out,
// the new one rolls in from below
// Fast browsing used to restart the roll on every step, so the name spent most of its time
// hidden or half out of its mask, and could even land on the wrong title. Now the roll-out
// runs once, the name swaps to whatever case is in focus when it is out of view, and rolls in.
let nowTl = null, nowWant = -1, nowOut = false;
function setNow(i, animate = true) {
  const t = $('[data-now-name]'), n = $('[data-now-num]');
  const put = (k) => { t.textContent = CHANNELS[k].name; n.textContent = pad(k + 1); };
  if (i === nowWant) return;
  nowWant = i;
  if (!animate || reduce) { nowTl?.kill(); nowOut = false; put(i); gsap.set(t, { yPercent: 0 }); return; }
  if (nowOut) return; // already rolling out: it will pick up nowWant
  nowTl?.kill(); nowOut = true;
  nowTl = gsap.to(t, { yPercent: -120, duration: 0.2, ease: 'power2.in', onComplete: () => {
    nowOut = false; put(nowWant);
    nowTl = gsap.fromTo(t, { yPercent: 120 }, { yPercent: 0, duration: 0.5, ease: 'power3.out' });
  } });
}

function setSpec(i, animate = true) {
  setNow(i, animate);
  const c = CHANNELS[i];
  const vals = { num: `${pad(i + 1)} / ${pad(CHANNELS.length)}`, name: c.name, kind: c.kind, place: c.place };
  $$('[data-spec]').forEach((el, k) => {
    const v = vals[el.dataset.spec];
    if (animate && !reduce) setTimeout(() => scrambleTo(el, v), k * 50); else el.textContent = v;
  });
}

const sleeve = createSleeve({
  root: $('#sleeve'), items: CHANNELS, coverOf: (i) => shelf?.cover(i),
  onChange: (i) => { shelf?.focus(i, { instant: true }); setSpec(i, false); },
  onClose: (i) => {
    shelf?.resume(); shelf?.lock(false);
    shelf?.focus(i, { instant: true });
    setSpec(i, false);
  },
});

// the texture bake starts now, in a worker, while the three.js chunk downloads
const tier = pickTier(), baked = startBake(tier.level);
staticOverlay(tier.level);
fpsCounter();
async function bootShelf() {
  try {
    const { createShelf } = await import('./cds.js'); primeCovers();
    shelf = await createShelf({
      canvas: $('.hero__canvas'), items: CHANNELS, tier, baked, theme: html.dataset.theme, onReady: heroReady, idle: gateP,
      onFocus: (i) => { callouts?.hide(); setSpec(i); },
      onSettle: (i) => { if (!sleeve.open && !shelf.locked) callouts?.show(i); },
      onPick: (i) => openCase(i),
      onHover: (i) => { callouts?.hover(i); cursor.setCase(i >= 0); },
    });
    callouts = createCallouts({ root: $('.callouts'), shelf, items: CHANNELS, tiers: TIERS, avoidEl: $('.hero__foot'), specEl: $('.hero__foot .spec') });
    window.__shelf = shelf;
  } catch (e) {
    console.warn('3D unavailable, showing the page without it', e);
    heroReady();
  }
}
setSpec(0, false);
const bootP = bootShelf();

// the cases drop in, and MY WORKS rolls in, the first time the shelf comes into view
let welcomeOut = false, shelfSeen = false, shelfIntroDone = false, shelfInView = false;
function tryShelfIntro() {
  if (shelfIntroDone || !welcomeOut || !shelfSeen) return;
  shelfIntroDone = true;
  bootP.then(() => { shelf?.intro(); heroIntro(); });
}
new IntersectionObserver(([e]) => { shelfInView = e.intersectionRatio > 0.5; if (e.isIntersecting) { shelfSeen = true; tryShelfIntro(); } }, { threshold: [0, 0.5] }).observe($('#shelf'));
// the first words of the page fade up letter by letter as the welcome cover lifts
let leadSeen = false, leadDone = false;
function tryLeadIntro() {
  if (leadDone || !leadSeen || !welcomeOut) return;
  leadDone = true;
  if (reduce) return;
  gsap.fromTo(leadAll, { opacity: 0.16 }, { opacity: 1, duration: 0.5, ease: 'none', stagger: 0.012, delay: 0.3 });
}

new IntersectionObserver(([e]) => { if (e.isIntersecting) { leadSeen = true; tryLeadIntro(); } }).observe($('.statement'));

lazyImages();
Promise.race([Promise.all([fontsReady, heroReadyP]), cap]).then(() => {
  setTimeout(() => {
    welcome.classList.add('out');
    openLazy(); gateOpen();
    welcomeOut = true; tryShelfIntro(); tryLeadIntro();
    const m = location.hash.match(/^#(?:cd|ch)-(\d+)$/);
    if (m) setTimeout(() => openCase(Math.min(CHANNELS.length, +m[1]) - 1), 1400);
    else fromHash(true);
    setTimeout(() => ScrollTrigger.refresh(), 200);
  }, 350);
});

let opening = false;
function openCase(i = shelf ? shelf.index : 0) {
  if (opening || sleeve.open) return;
  opening = true;
  // the same full-screen swipe as moving between projects; the shelf stops drawing once covered
  const wipe = () => {
    callouts?.hide(true); shelf?.lock(true);
    sleeve.show(i, () => { opening = false; shelf?.pause(); });
  };
  if (shelf && shelf.index !== i) {
    // from the index (shelf off screen) the case just takes its place; on the shelf it glides there first
    if (shelfInView) { shelf.focus(i); setTimeout(wipe, 900); } else { shelf.focus(i, { instant: true }); setSpec(i, false); wipe(); }
  } else wipe();
}

// the wheel scrolls the page; only a sideways swipe over the shelf moves along it
$('#shelf').addEventListener('wheel', (e) => {
  if (sleeve.open || opening || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
  e.preventDefault();
  shelf?.wheel(e.deltaX);
}, { passive: false });
smoothWheel();
$('[data-shelf-prev]').addEventListener('click', () => shelf?.prev());
$('[data-shelf-next]').addEventListener('click', () => shelf?.next());
$$('.nav a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault();
  a.blur();
  goTo(a.getAttribute('href').slice(1));
}));

// scroll spy: the nav highlight and the address bar follow the section on screen
const SECTIONS = ['shelf', 'about', 'work', 'contact'];
const NAV_OF = { about: 'about', shelf: 'shelf', work: 'shelf', contact: 'contact' };
let navHash = location.hash.replace(/^#/, '');
function markNav(id) {
  const want = id || '';
  $$('.nav__links a').forEach((a) => {
    if (NAV_OF[want] === a.getAttribute('href').slice(1)) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  });
  if (want !== navHash && !/^cd-/.test(location.hash.slice(1))) {
    navHash = want;
    history.replaceState(history.state, '', want ? `#${want}` : location.pathname + location.search);
  }
}
scrollSpy(root, SECTIONS.map((id) => $(`#${id}`)), { top: 0, onChange: markNav });
// a #about, #shelf, #work or #contact address scrolls there; typing a new one glides there
function fromHash(instant = false) {
  const id = location.hash.replace(/^#/, '');
  if (SECTIONS.includes(id) && !sleeve.open && !opening) { navHash = id; goTo(id, instant === true); }
}
addEventListener('hashchange', () => fromHash());
addEventListener('keydown', (e) => {
  if (sleeve.open || opening || e.metaKey || e.ctrlKey || e.altKey || !shelfInView) return;
  if (e.target.closest?.('a,button,input,textarea') && (e.key === 'Enter' || e.key === ' ')) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); shelf?.next(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); shelf?.prev(); }
  else if (e.key === 'Enter') { e.preventDefault(); openCase(); }
  else if (/^[1-9]$/.test(e.key) && +e.key <= CHANNELS.length) shelf?.focus(+e.key - 1);
});

// ---------- index rows: hover opens the pill screenshot ----------
$$('.work__list button').forEach((b) => {
  const pill = b.querySelector('.wr__pill'), img = pill.querySelector('img');
  const on = () => { if (b.classList.contains('is-on')) return; b.classList.add('is-on'); if (!reduce) pixelIn(pill, img); };
  const off = () => b.classList.remove('is-on');
  b.addEventListener('mouseenter', on); b.addEventListener('mouseleave', off);
  b.addEventListener('focus', on); b.addEventListener('blur', off);
  b.addEventListener('click', () => openCase(+b.dataset.watch));
});

// ---------- text helpers ----------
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
  if (el.children.length) return; // keep markup-bearing labels as they are
  const final = el.dataset.final ?? (el.dataset.final = el.textContent);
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
  $$('.nav [data-scramble]').forEach((el, i) => setTimeout(() => scramble(el), 600 + i * 90));
}

// ---------- reveals ----------
if (reduce) { $$('[data-scr]').forEach((e) => e.classList.add('in')); $$('.ip').forEach((e) => e.classList.remove('px-on')); }
if (!reduce) {
  fillChars.forEach((chars, el) => {
    gsap.fromTo(chars, { opacity: 0.16 }, { opacity: 1, stagger: 0.02, ease: 'none',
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
  gsap.from('.contact__big > .m > span', { yPercent: 110, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.contact__big', start: 'top 88%' } });

  // small labels tune in like a signal when they scroll into view
  $$('[data-scr]').forEach((el) => {
    const final = el.textContent;
    ScrollTrigger.create({ trigger: el, start: 'top 94%', once: true, onEnter: () => { el.classList.add('in'); scrambleTo(el, final); } });
  });
  // inline pills sharpen from pixels as the text reaches them
  $$('.ip').forEach((el) => ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => pixelIn(el, el.querySelector('img')) }));

  // scroll parallax: backgrounds drift slower than the page around them
  $$('[data-speed]').forEach((el) => gsap.fromTo(el, { yPercent: -+el.dataset.speed }, { yPercent: +el.dataset.speed, ease: 'none',
    scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));

  // one dark section: the page's paper turns to night as the index arrives, and back after it
  ScrollTrigger.create({ trigger: '#work', start: 'top 65%', end: 'bottom 35%', onToggle: (st) => { dusk = st.isActive; paintDusk(); } });
}

const gallery = createGallery($('#gallery'), {
  items: GALLERY.map(([slug, n]) => { const i = CHANNELS.findIndex((c) => c.slug === slug), c = CHANNELS[i], f = `shots/${slug}-${n}`; return { i, name: c.name, kind: c.kind, place: c.place, src: `${f}.webp`, sm: `${f}-sm.webp`, w: SHOT_SIZES[`${f}.webp`][0], h: SHOT_SIZES[`${f}.webp`][1] }; }),
  reduce, onOpen: (i) => openCase(i), onAll: () => goTo('work'),
});

kinetic($('.contact__big .m > span'));
mouseParallax(page);

// the page's colours: paper by day, night in dark mode, and night while the index is on screen
function paintDusk(animate = true) {
  const to = dusk || html.dataset.theme === 'dark' ? night : paper;
  gsap.to(page, { ...to, duration: animate && !reduce ? 0.9 : 0, ease: 'power2.inOut', overwrite: 'auto' });
}
paintDusk(false);

// debug seek for screenshots: ?debug
if (params.has('debug')) window.__debug = { openCase, sleeve, root, get shelf() { return shelf; } };

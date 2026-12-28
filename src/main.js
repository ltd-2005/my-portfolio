import './style.css';
import './scrolly.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import SHOT_SIZES from './shot-sizes.json';
import { PROFILE, CHANNELS, GALLERY, TIERS, STATEMENT, ABOUT, INLINE_SHOTS, MARQUEE, MARQUEE2, PRINCIPLES } from './data.js';
import { createSleeve } from './sleeve.js';
import { createScrollbar } from './scrollbar.js';
import { createCursor } from './cursor.js';
import { pickTier, startBake } from './tier.js';
import { scrambleTo, flickerTitles, letterSpans } from './scramble.js';
import { createGallery } from './gallery.js';
import { lazyImages, openLazy, loadAhead, slowNet, loadCover } from './lazy.js';
import { pixelIn, grain, staticOverlay, fpsCounter, richText, sprinkle, createMarquee, kinetic, mouseParallax } from './fx.js';
import { colorSweep, scatterType, flyThrough, steps, expandingCard } from './scrolly.js';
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
  shelf?.setTheme?.(t); floaters?.setTheme(t);
  paintPage();
});

gsap.registerPlugin(ScrollTrigger);
const night = { '--bg': '#0b0a09', '--ink': '#ede9e3', '--hi': '#ffb46b' }, paper = { '--bg': '#ebe5da', '--ink': '#16130f', '--hi': '#b5531c' };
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
createScrollbar();
const page = $('#page'), root = document.scrollingElement;
gsap.ticker.lagSmoothing(0);
let panelV = 0, panelLast = 0, panelY = root.scrollTop;
// scrollTop is read on scroll events, not every tick: reading it per frame forced a layout flush each time
addEventListener('scroll', () => { panelY = root.scrollTop; }, { passive: true });
gsap.ticker.add(() => { panelV = panelY - panelLast; panelLast = panelY; });
const OFFSETS = { about: 0, shelf: 0, work: 0, contact: 0 };
function goTo(id, instant = false) {
  const el = id === 'top' ? null : $(`#${id}`);
  scrollToSection(root, el, { offset: OFFSETS[id] ?? 0, instant });
}

// ---------- content from data ----------
$('[data-hero-back]').textContent = PROFILE.heroBack;
$('[data-hero-front]').textContent = PROFILE.heroFront;
$('[data-hello]').textContent = PROFILE.hello;
$('[data-hello-name]').textContent = `${PROFILE.name}.`;
$('.hello').setAttribute('aria-label', `${PROFILE.hello} ${PROFILE.name}.`);
const fillChars = new Map();
richText($('.statement__text'), STATEMENT, { chars: true, cls: 'fc' });
fillChars.set($('.about__text'), richText($('.about__text'), ABOUT, { chars: true, cls: 'fc' }));
const mail = PROFILE.email ? `mailto:${PROFILE.email}` : '#contact';
$('[data-contact]').href = mail;
$('.contact__say').innerHTML = PROFILE.invite.map((t) => `<p>${esc(t).replace('{next}', pad(CHANNELS.length + 1))
  .replace(/\[(.+?)\]/, (_, w) => `<a class="hl is-marked" href="${esc(mail)}">${w}</a>`).replace(/\*(.+?)\*/, '<b>$1</b>')}</p>`).join('');
$('.contact__find').textContent = PROFILE.linksTitle;
$('.contact__links').innerHTML = PROFILE.links.map((l) => `<li><a class="hl" href="${esc(l.email ? mail : l.href)}"${l.decoy || l.email ? '' : ' target="_blank" rel="noopener"'}>${esc(l.label)} ↗</a></li>`).join('');
$('.principles__list').innerHTML = PRINCIPLES.map((p, i) => `<li><span class="n">${pad(i + 1)}</span><p class="t">${esc(p.t)}</p><span class="k"><span class="tag" data-scr>${esc(p.k)}</span></span></li>`).join('');
// the index: one big centred serif row per site. A pill screenshot opens between two of the words on
// hover (after the name when it is a single word); it starts pixelated and sharpens in a blink.
const splitName = (n) => { const w = n.split(' '); return [w[0], w.slice(1).join(' ')]; };
$('.work__list').innerHTML = [1, 2, 3].map((t) => `<li class="work__tier"><span class="tag" data-scr>${esc(TIERS[t])}</span></li>` + CHANNELS.map((c, i) => {
  if (c.tier !== t) return '';
  const [a, b] = splitName(c.name);
  const sz = SHOT_SIZES[c.shots[0]];
  return `<li class="wr--t${t}"><button type="button" data-watch="${i}"><span class="wr__n" data-scr>Nº ${pad(i + 1)}</span>`
    + `<span class="wr__name" aria-label="${esc(c.name)}"><span aria-hidden="true">${esc(a)}<span class="wr__slot"><span class="wr__pill"><img data-src="${esc(c.shots[0].replace('.webp', '-sm.webp'))}" alt="" width="${sz[0]}" height="${sz[1]}" decoding="async"></span></span>${b ? ' ' + esc(b) : ''}</span></span>`
    + `<span class="wr__k" data-scr>${esc(c.kind)}</span></button></li>`;
}).join('')).join('');
// the panel's paragraphs get screenshots set between their words; the fills then reveal the
// pictures in reading order along with the letters
$$('.principles__list .t').forEach((el, i) => richText(el, PRINCIPLES[i].t, { chars: true, cls: 'sc' }));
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
const fontsReady = document.fonts.ready.then(() => { welcome.classList.add('show-mark'); return new Promise((r) => setTimeout(r, 400)); });
let heroReady;
const heroReadyP = new Promise((r) => { heroReady = r; });
const cap = new Promise((r) => setTimeout(r, 4500));
let gateOpen;
const gateP = new Promise((r) => { gateOpen = r; });
// the covers the first view shows (the shelf opens on case 0, with 1 and 2 to its right and the last
// two to its left) start downloading the moment the three.js chunk has arrived, not before: until
// then every byte of a slow connection belongs to the script, fonts and styles that gate the page
$('[data-count]').textContent = CHANNELS.length;
const primeCovers = () => [0, 1, CHANNELS.length - 1, 2, CHANNELS.length - 2].forEach((i) => loadCover(CHANNELS[i].shots[0]));

// ---------- the shelf of cases ----------
let shelf = null, floaters = null;
const cursor = createCursor();

function setSpec(i, animate = true) {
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
    shelf?.resume(); shelf?.lock(false); floaters?.wake();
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
      onFocus: (i) => setSpec(i),
      onPick: (i) => openCase(i),
      onHover: (i) => cursor.setCase(i >= 0),
    });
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

// the floating objects beside the sections: loaded when the page has settled, so they never compete
// with the shelf for the first view (?floaters=0 leaves them out)
function bootFloaters() {
  if (params.get('floaters') === '0' || tier.level === 0) return;
  const go = () => import('./floaters.js').then(({ createFloaters }) => createFloaters({ tier, baked, theme: html.dataset.theme, reduce, paused: () => sleeve.open })).then((f) => {
    floaters = f; f.setTheme(html.dataset.theme);
    window.__floaters = floaters;
  }).catch((e) => console.warn('floating objects unavailable', e));
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 2500 }); else setTimeout(go, 1200);
}

lazyImages();
Promise.race([Promise.all([fontsReady, heroReadyP]), cap]).then(() => {
  setTimeout(() => {
    welcome.classList.add('out');
    openLazy(); gateOpen();
    welcomeOut = true; tryShelfIntro(); tryLeadIntro();
    bootP.then(() => setTimeout(bootFloaters, 1500));
    const m = location.hash.match(/^#(?:cd|ch)-(\d+)$/);
    if (m) setTimeout(() => openCase(Math.min(CHANNELS.length, +m[1]) - 1), 1400);
    else fromHash(true);
    setTimeout(() => ScrollTrigger.refresh(), 200);
    // the front covers first, then the pictures down the page, then the copies kept for the next visit
    bootP.then(() => Promise.race([shelf?.settled, new Promise((r) => setTimeout(r, 5000))])).then(() => { loadAhead(); keepForNextVisit(); });
  }, 120);
});

// Repeat visits: GitHub Pages lets the browser keep files for ten minutes only, so a small worker
// (public/sw.js) holds on to the scripts, fonts and screenshots. ?nosw leaves it out.
function keepForNextVisit() {
  if (!import.meta.env.PROD || params.has('nosw') || slowNet || window.top !== window || !navigator.serviceWorker) return;
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then((reg) => {
    // what this first visit already downloaded, so the very next one starts from the copy
    const files = performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.startsWith(new URL('assets/', reg.scope).href));
    reg.active?.postMessage({ keep: [...new Set(files)] });
  }).catch(() => {});
}

let opening = false;
function openCase(i = shelf ? shelf.index : 0) {
  if (opening || sleeve.open) return;
  opening = true;
  // the same full-screen swipe as moving between projects; the shelf stops drawing once covered
  const wipe = () => {
    shelf?.lock(true);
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
  gsap.from('.hero__foot > *', { autoAlpha: 0, y: 16, duration: 0.9, ease: 'expo.out', stagger: 0.08, delay: 1.5 }); // once the cases have bounced
  $$('.nav [data-scramble]').forEach((el, i) => setTimeout(() => scramble(el), 600 + i * 90));
}

// ---------- reveals ----------
if (reduce) { $$('[data-scr]').forEach((e) => e.classList.add('in')); $$('.ip').forEach((e) => e.classList.remove('px-on')); ScrollTrigger.create({ trigger: '.cardzone', start: 'top 24px', toggleClass: { targets: html, className: 'on-card' } }); }
if (!reduce) {
  fillChars.forEach((chars, el) => colorSweep(el, chars));
  $$('.principles__list .t').forEach((el) => scatterType(el, $$('.sc', el)));
  flyThrough($('.fly'), { text: 'Step inside', letter: 9 });
  steps($('.steps'));
  expandingCard($('.cardzone'), $('.contact'));
  $$('[data-chars]').forEach((el) => {
    const chars = maskChars(el);
    gsap.fromTo(chars, { yPercent: 110 }, { yPercent: 0, duration: 0.9, ease: 'power3.out', stagger: 0.03,
      scrollTrigger: { trigger: el, start: 'top 85%' }, onComplete: () => chars.forEach((c) => c.parentNode.classList.add('done')) });
  });
  $$('.work__list li').forEach((el) => {
    gsap.from(el, { autoAlpha: 0, y: 30, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 92%' } });
  });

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
}

const gallery = createGallery($('#gallery'), {
  items: GALLERY.map(([slug, n]) => { const i = CHANNELS.findIndex((c) => c.slug === slug), c = CHANNELS[i], f = `shots/${slug}-${n}`; return { i, feat: c.tier === 1, name: c.name, kind: c.kind, place: c.place, src: `${f}.webp`, sm: `${f}-sm.webp`, w: SHOT_SIZES[`${f}.webp`][0], h: SHOT_SIZES[`${f}.webp`][1] }; }),
  reduce, onOpen: (i) => openCase(i), onAll: () => goTo('work'),
});

kinetic($('.contact__big .m > span'));
letterSpans($('.gal__title'));
flickerTitles({ cover: $('.hero__canvas'), title: $('.hero__back') });
mouseParallax(page);

// the page's colours: paper by day, night in dark mode (the index is always night, in scrolly.css)
function paintPage(animate = true) {
  const to = html.dataset.theme === 'dark' ? night : paper;
  // Tweening the colour variables restyled and repainted the whole 8000px page on every frame of the fade, while
  // scrolling. Instead the new colours are applied once and the browser cross-fades two snapshots of the
  // page on the compositor (View Transitions). Browsers without it just switch.
  gsap.killTweensOf(page);
  if (!animate || reduce || !document.startViewTransition) { gsap.set(page, to); return; }
  if (page.style.getPropertyValue('--bg') === to['--bg']) return;
  document.startViewTransition(() => { gsap.set(page, to); });
}
paintPage(false);

// debug seek for screenshots: ?debug
if (params.has('debug')) window.__debug = { openCase, sleeve, root, get shelf() { return shelf; } };

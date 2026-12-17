import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { PROFILE, CHANNELS, TIERS, STATEMENT, ABOUT, INLINE_SHOTS, MARQUEE, MARQUEE2, PRINCIPLES } from './data.js';
import { createSleeve } from './sleeve.js';
import { createCursor } from './cursor.js';
import { pickTier, startBake } from './tier.js';
import { createCallouts, scrambleTo } from './callouts.js';
import { grain, staticOverlay, fpsCounter, richText, sprinkle, createMarquee, kinetic, mouseParallax } from './fx.js';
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
});

gsap.registerPlugin(ScrollTrigger);
gsap.config({ force3D: 'auto' });
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);

// ---------- the page is just the hero; everything else scrolls inside a panel ----------
// the panel scrolls natively; Daybook's wheel glide (src/scroll.js) smooths mouse-wheel notches,
// trackpads and touch keep their own momentum. GSAP's ticker reads the panel's speed for the marquees.
const moreEl = $('#more'), moreScroll = $('.more__scroll');
ScrollTrigger.defaults({ scroller: moreScroll });
gsap.ticker.lagSmoothing(0);
let panelV = 0, panelLast = 0;
gsap.ticker.add(() => { const y = moreScroll.scrollTop; panelV = y - panelLast; panelLast = y; });
const NAV_OFFSET = 60; // sections land just under the nav

let moreOpen = false, moreBusy = false;
function openMore(target) {
  if (moreBusy) return;
  const go = () => scrollToSection(moreScroll, target, { offset: NAV_OFFSET, instant: true });
  if (moreOpen) { scrollToSection(moreScroll, target, { offset: NAV_OFFSET }); return; }
  moreOpen = true; moreBusy = true;
  moreEl.removeAttribute('inert'); moreEl.setAttribute('aria-hidden', 'false');
  document.documentElement.classList.add('is-more');
  callouts?.hide(true); shelf?.pause?.();
  ScrollTrigger.refresh(); go(); spy.refresh();
  gsap.fromTo(moreEl, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: reduce ? 0.01 : 1.0, ease: 'expo.inOut',
    onComplete: () => { moreBusy = false; moreScroll.focus({ preventScroll: true }); ScrollTrigger.refresh(); } });
}
function closeMore() {
  if (!moreOpen || moreBusy) return Promise.resolve();
  moreBusy = true;
  shelf?.resume?.();
  return new Promise((res) => gsap.to(moreEl, { clipPath: 'inset(0% 0% 100% 0%)', duration: reduce ? 0.01 : 0.9, ease: 'expo.inOut', onComplete: () => {
    moreOpen = false; moreBusy = false;
    moreEl.setAttribute('inert', ''); moreEl.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('is-more');
    markNav(null);
    if (shelf && !sleeve.open) callouts?.show(shelf.index);
    res();
  } }));
}

// ---------- content from data ----------
$('[data-hero-back]').textContent = PROFILE.heroBack;
$('[data-hero-front]').textContent = PROFILE.heroFront;
const fillChars = new Map();
fillChars.set($('.statement__text'), richText($('.statement__text'), STATEMENT, { chars: true, cls: 'fc' }));
fillChars.set($('.about__text'), richText($('.about__text'), ABOUT, { chars: true, cls: 'fc' }));
$('.contact__links').innerHTML = PROFILE.links.map((l) => `<li><a href="${esc(l.href)}"${l.decoy ? '' : ' target="_blank" rel="noopener"'}>${esc(l.label)} ↗</a></li>`).join('');
$('.principles__list').innerHTML = PRINCIPLES.map((p, i) => `<li><span class="n">${pad(i + 1)}</span><p class="t">${esc(p.t)}</p><span class="k">${esc(p.k)}</span></li>`).join('');
$('.work__list').innerHTML = [1, 2, 3].map((t) => `<li class="work__tier">${esc(TIERS[t])}</li>` + CHANNELS.map((c, i) => c.tier !== t ? '' :
  `<li><button type="button" data-watch="${i}"><span>Nº ${pad(i + 1)}</span><span>${esc(c.name)}</span><span>${esc(c.kind)}</span></button></li>`).join('')).join('');
// the panel's paragraphs get screenshots set between their words; the fills then reveal the
// pictures in reading order along with the letters
$$('.principles__list .t').forEach((el, i) => richText(el, PRINCIPLES[i].t));
sprinkle([$('.statement__text'), ...$$('.principles__list .t'), $('.about__text')], INLINE_SHOTS);
fillChars.forEach((chars, el) => fillChars.set(el, [...el.querySelectorAll('.fc, .ip')]));
// two marquees in the panel: words only
createMarquee($('[data-marquee="a"]'), MARQUEE.map((text) => ({ text })), { velocity: () => panelV });
createMarquee($('[data-marquee="b"]'), MARQUEE2.map((text) => ({ text })), { dir: 1, speed: 0.035, velocity: () => panelV });

if (matchMedia('(pointer: coarse)').matches) $('.hero__hint').textContent = 'Swipe to browse. Tap a case to open.';

// ---------- clock ----------
function tick() {
  const t = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: PROFILE.tz }).format(new Date());
  $$('[data-clock]').forEach((el) => { el.textContent = `${t} GMT+7`; });
}
tick(); setInterval(tick, 20000);

// ---------- welcome: black cover until fonts and the shelf are ready ----------
const welcome = $('#welcome');
const fontsReady = document.fonts.ready.then(() => new Promise((r) => setTimeout(r, 700)));
fontsReady.then(() => welcome.classList.add('show-mark'));
let heroReady;
const heroReadyP = new Promise((r) => { heroReady = r; });
const cap = new Promise((r) => setTimeout(r, 4500));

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
    const { createShelf } = await import('./cds.js');
    shelf = await createShelf({
      canvas: $('.hero__canvas'), items: CHANNELS, tier, baked, theme: html.dataset.theme, onReady: heroReady,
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
bootShelf();

Promise.race([Promise.all([fontsReady, heroReadyP]), cap]).then(() => {
  setTimeout(() => {
    welcome.classList.add('out');
    shelf?.intro();
    heroIntro();
    const m = location.hash.match(/^#(?:cd|ch)-(\d+)$/);
    if (m) setTimeout(() => openCase(Math.min(CHANNELS.length, +m[1]) - 1), 1400);
    else setTimeout(fromHash, 900);
  }, 350);
});

let opening = false;
function openCase(i = shelf ? shelf.index : 0) {
  if (opening || sleeve.open) return;
  opening = true;
  const go = () => {
    // the same full-screen swipe as moving between projects; the shelf stops drawing once covered
    const wipe = () => {
      callouts?.hide(true); shelf?.lock(true);
      sleeve.show(i, () => { opening = false; shelf?.pause(); });
    };
    if (shelf && shelf.index !== i) { shelf.focus(i); setTimeout(wipe, 900); } else wipe();
  };
  if (moreOpen) closeMore().then(() => setTimeout(go, 120));
  else go();
}

// the mouse wheel moves along the shelf: there is nothing below the hero to scroll to
addEventListener('wheel', (e) => {
  if (moreOpen || sleeve.open || opening) return;
  e.preventDefault();
  const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
  shelf?.wheel(e.deltaMode === 1 ? d * 40 : d);
}, { passive: false });
// registered after the shelf's wheel, so on the hero the shelf's preventDefault wins
smoothWheel();
$('[data-more-open]').addEventListener('click', () => openMore());
$$('[data-more-close]').forEach((b) => b.addEventListener('click', () => closeMore()));
$$('.nav a[href^="#"], .menu a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault();
  a.blur();
  if (menuIsOpen()) closeMenu(false);
  const id = a.getAttribute('href');
  if (id === '#top') { closeMore(); return; }
  openMore($(id));
}));

// ---------- the one nav button: Work, About and Contact in a small drop-down list ----------
const menuBtn = $('[data-menu-btn]'), menuEl = $('#menu'), menuLabel = $('[data-menu-label]');
const menuLinks = $$('.menu a');
const menuIsOpen = () => !menuEl.hidden;
function placeMenu() {
  const r = menuBtn.getBoundingClientRect(), w = menuEl.offsetWidth;
  const x = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2));
  menuEl.style.left = `${x}px`; menuEl.style.top = `${r.bottom + 10}px`;
}
function setMenuLabel(t) { menuLabel.firstChild.textContent = t; menuLabel.dataset.t = t; }
function openMenu(focusFirst) {
  menuEl.hidden = false; placeMenu();
  menuBtn.setAttribute('aria-expanded', 'true'); setMenuLabel('Close');
  gsap.fromTo(menuEl, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: reduce ? 0.01 : 0.38, ease: 'expo.out' });
  gsap.fromTo(menuEl.querySelectorAll('li'), { opacity: 0 }, { opacity: 1, duration: reduce ? 0.01 : 0.3, stagger: 0.04, ease: 'power2.out' });
  if (focusFirst) (menuEl.querySelector('a[aria-current]') || menuLinks[0]).focus();
}
function closeMenu(refocus) {
  if (!menuIsOpen()) return;
  menuBtn.setAttribute('aria-expanded', 'false'); setMenuLabel('Menu');
  gsap.killTweensOf(menuEl);
  gsap.to(menuEl, { clipPath: 'inset(0% 0% 100% 0%)', duration: reduce ? 0.01 : 0.22, ease: 'power2.in', onComplete: () => { menuEl.hidden = true; } });
  if (refocus) menuBtn.focus();
}
// keyboard opens it with focus on the first item; a mouse click leaves focus where it is
menuBtn.addEventListener('click', (e) => (menuIsOpen() ? closeMenu(false) : openMenu(e.detail === 0)));
menuBtn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); openMenu(true); } });
menuEl.addEventListener('keydown', (e) => {
  const i = menuLinks.indexOf(document.activeElement);
  if (e.key === 'Escape') { e.preventDefault(); closeMenu(true); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); menuLinks[(i + 1) % menuLinks.length].focus(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); menuLinks[(i - 1 + menuLinks.length) % menuLinks.length].focus(); }
  else if (e.key === 'Tab' && ((e.shiftKey && i === 0) || (!e.shiftKey && i === menuLinks.length - 1))) { e.preventDefault(); closeMenu(true); }
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuIsOpen() && !menuEl.contains(document.activeElement)) closeMenu(true); });
addEventListener('pointerdown', (e) => { if (menuIsOpen() && !menuEl.contains(e.target) && !menuBtn.contains(e.target)) closeMenu(false); });
addEventListener('resize', () => { if (menuIsOpen()) placeMenu(); });

// scroll spy: the nav highlight and the address bar follow the panel section on screen
const SECTIONS = ['work', 'about', 'contact'];
let navHash = location.hash.replace(/^#/, '');
function markNav(id) {
  $$('.menu a[href^="#"]').forEach((a) => a.toggleAttribute('aria-current', a.getAttribute('href') === `#${id}`));
  const want = id || '';
  if (want !== navHash && !/^cd-/.test(location.hash.slice(1))) {
    navHash = want;
    history.replaceState(history.state, '', want ? `#${want}` : location.pathname + location.search);
  }
}
const spy = scrollSpy(moreScroll, SECTIONS.map((id) => $(`#${id}`)), { top: NAV_OFFSET, onChange: (id) => { if (moreOpen) markNav(id); } });
// a #work, #about or #contact address opens the panel there; typing a new one glides there
function fromHash() {
  const id = location.hash.replace(/^#/, '');
  if (SECTIONS.includes(id) && !sleeve.open && !opening) { navHash = id; openMore($(`#${id}`)); }
}
addEventListener('hashchange', fromHash);
$$('.more a[href="#top"]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); closeMore(); }));
addEventListener('keydown', (e) => {
  if (sleeve.open || opening || e.metaKey || e.ctrlKey || e.altKey) return;
  if (menuIsOpen()) return; // the menu handles its own keys
  if (moreOpen) { if (e.key === 'Escape') closeMore(); return; }
  if (e.target.closest?.('a,button,input,textarea') && (e.key === 'Enter' || e.key === ' ')) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); shelf?.next(); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); shelf?.prev(); }
  else if (e.key === 'Enter') { e.preventDefault(); openCase(); }
  else if (/^[1-9]$/.test(e.key) && +e.key <= CHANNELS.length) shelf?.focus(+e.key - 1);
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
  $('.work__label').innerHTML = `<span>${esc(c.name)}</span><small><span>Nº ${pad(i + 1)}</span><span>${esc(c.place)}</span></small>`;
  $$('.work__list button').forEach((b, k) => b.setAttribute('aria-current', k === i ? 'true' : 'false'));
}
setWork(0);
$$('.work__list button').forEach((b) => {
  b.addEventListener('mouseenter', () => setWork(+b.dataset.watch));
  b.addEventListener('focus', () => setWork(+b.dataset.watch));
  b.addEventListener('click', () => openCase(+b.dataset.watch));
});
$('.work__preview').addEventListener('click', () => openCase(workIdx));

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
  gsap.from('.work__preview', { clipPath: 'inset(22% 22% 22% 22%)', duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.work__preview', start: 'top 85%' } });
  gsap.from('.contact__big > .m > span', { yPercent: 110, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.contact__big', start: 'top 88%' } });

  // scroll parallax: backgrounds drift slower than the page around them
  gsap.fromTo('.work__screen', { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: '.work__preview', start: 'top bottom', end: 'bottom top', scrub: true } });
  $$('[data-speed]').forEach((el) => gsap.fromTo(el, { yPercent: -+el.dataset.speed }, { yPercent: +el.dataset.speed, ease: 'none',
    scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));

  // one dark section: the panel's paper turns to night as the work list arrives, and back after it
  const night = { '--bg': '#0b0a09', '--ink': '#ede9e3', '--hi': '#ffb46b' }, paper = { '--bg': '#ebe5da', '--ink': '#16130f', '--hi': '#b5531c' };
  gsap.set(moreEl, paper);
  ScrollTrigger.create({ trigger: '#work', start: 'top 65%', end: 'bottom 35%',
    onToggle: (st) => gsap.to(moreEl, { ...(st.isActive ? night : paper), duration: 0.9, ease: 'power2.inOut', overwrite: 'auto' }) });

}

kinetic($('.contact__big .m > span'));
mouseParallax(moreEl);

// debug seek for screenshots: ?debug
if (params.has('debug')) window.__debug = { openCase, sleeve, moreScroll, get shelf() { return shelf; } };

// Title flicker, link marker and the contact invitation: node scripts/hover-contact.mjs <url> [outDir]
// Checks that no title or link moves on hover and that the contact card fits its screen, then saves pictures.
// SIZES=1440x900,390x844 and THEME=dark (env) narrow it down.
import { chromium } from 'playwright';
import fs from 'node:fs';
const [url = 'http://localhost:4173/', out = '/tmp/hover-contact'] = process.argv.slice(2);
const sizes = (process.env.SIZES || '1440x900,1024x600,390x844,844x390').split(',').map((s) => s.split('x').map(Number));
const themes = process.env.THEME ? [process.env.THEME] : ['light', 'dark'];
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const q = `${url}?quality=0&floaters=0&fps=0&nosw`;
let bad = 0;
const say = (ok, msg) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', msg); };

for (const theme of themes) for (const [w, h] of sizes) {
  const touch = w < 500 || h < 420, tag = `${w}x${h}-${theme}`;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
  await ctx.addInitScript((t) => localStorage.setItem('theme', t), theme);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => say(false, `${tag} pageerror ${e.message}`));
  await p.goto(q); await p.waitForFunction(() => document.querySelector('#welcome.out'), null, { timeout: 30000 });
  await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(2200);
  const fit = await p.evaluate(() => {
    const r = [...document.querySelectorAll('.contact__big, .contact__say p, .contact__find, .contact__links a')].map((e) => e.getBoundingClientRect());
    return { top: Math.min(...r.map((x) => x.top)), bottom: Math.max(...r.map((x) => x.bottom)), left: Math.min(...r.map((x) => x.left)), right: Math.max(...r.map((x) => x.right)), w: innerWidth, h: innerHeight };
  });
  say(fit.top >= 48 && fit.bottom <= fit.h - 8 && fit.left >= 0 && fit.right <= fit.w, `${tag} invitation fits ${JSON.stringify(fit, (k, v) => (typeof v === 'number' ? Math.round(v) : v))}`);
  await p.screenshot({ path: `${out}/contact-${tag}.png` });
  if (!touch) {
    const boxes = () => p.evaluate(() => [...document.querySelectorAll('.contact__links a, .contact__say p')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width].map((v) => v.toFixed(1)).join(); }).join('|'));
    const before = await boxes(), link = p.locator('.contact__links a').first();
    const clip = () => link.evaluate((e) => getComputedStyle(e, '::before').clipPath);
    const box = await link.boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const mid = []; for (let i = 0; i < 5; i++) { mid.push(await clip()); await p.waitForTimeout(50); }
    await p.waitForTimeout(400);
    say((await clip()) === 'inset(0px)' && before === await boxes(), `${tag} link marked, nothing moved; on the way: ${mid.join(' ')}`);
    await p.screenshot({ path: `${out}/link-${tag}.png`, clip: { x: 0, y: Math.max(0, box.y - 90), width: w, height: 160 } });
    for (const sel of ['.about__title', '.work__title', '.gal__title', '.principles__title', '.hero__front', '.hero__back', '.contact__find']) {
      const el = p.locator(sel);
      await p.mouse.move(w - 30, 80); // off the letters, so coming back counts as a new hover
      // the contact card is only open at the very end of the page
      await el.evaluate((e, end) => (end ? window.scrollTo(0, document.documentElement.scrollHeight) : e.scrollIntoView({ block: 'center', behavior: 'instant' })), sel === '.contact__find');
      await p.waitForTimeout(sel.startsWith('.hero') ? 3200 : 1900);
      const spots = await el.evaluate((e) => [...e.querySelectorAll('.m > span, .lt')].filter((s) => s.children.length === 0 && s.textContent.trim().length === 1).map((s) => { const r = s.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }));
      // recorded inside the page, letter positions included, so a slow machine misses nothing
      await el.evaluate((e) => {
        const letters = [...e.querySelectorAll('.m > span, .lt')].filter((s) => s.children.length === 0 && s.textContent.trim().length === 1);
        // the mouse parallax drifts whole titles, so letters are compared with the first one
        const at = () => { const r = letters.map((s) => s.getBoundingClientRect()); return r.map((q) => [q.x - r[0].x, q.width]); };
        const base = at(); window.__rec = { seen: [], moved: false };
        new MutationObserver((ms) => { ms.forEach((m) => m.target.dataset.g && window.__rec.seen.push(m.target.dataset.g)); if (at().some((r, i) => r.some((v, k) => Math.abs(v - base[i][k]) > 0.6))) window.__rec.moved = true; }).observe(e, { subtree: true, attributes: true, attributeFilter: ['data-g'] });
      });
      const [x, y, ww, hh] = spots[Math.min(1, spots.length - 1)];
      await p.mouse.move(x + ww / 2, y + hh / 2, { steps: 4 });
      await p.screenshot({ path: `${out}/title${sel.replace(/\W+/g, '-')}-${tag}.png` });
      await p.waitForTimeout(700);
      const { seen, moved } = await p.evaluate(() => window.__rec);
      const left = await el.evaluate((e) => e.querySelectorAll('.is-flick').length);
      say(seen.length > 3 && !moved && !left, `${tag} ${sel} flickered through ${seen.join(' ')}, letters ${moved ? 'MOVED' : 'still'}, left over ${left}`);
    }
  }
  await ctx.close();
}
// reduced motion: everything is there from the start and nothing flickers
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
const p = await ctx.newPage(); await p.goto(q); await p.waitForTimeout(6000);
await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(500);
const rm = await p.evaluate(() => ({ say: getComputedStyle(document.querySelector('.contact__say')).opacity, flick: document.querySelectorAll('.is-flick').length }));
say(rm.say === '1' && !rm.flick, `reduced motion ${JSON.stringify(rm)}`);
await p.screenshot({ path: `${out}/reduced.png` });
await b.close();
console.log(bad ? `${bad} failed` : 'all good'); process.exit(bad ? 1 : 0);

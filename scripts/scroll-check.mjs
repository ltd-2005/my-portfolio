// Checks the Daybook scrolling: node scripts/scroll-check.mjs <url>
// Shelf: one case per wheel notch. Panel and project page: wheel glides, trackpad stays native,
// nav jumps land on the section, spy highlights the nav and sets the hash. Reduced motion: native.
import { chromium } from 'playwright';
const [url = 'http://localhost:4173/'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ok = (name, pass, info = '') => console.log(`${pass ? 'PASS' : 'FAIL'} ${name} ${info}`);
const top = (p, sel) => p.evaluate((s) => document.querySelector(s).scrollTop, sel);

async function run(reduced) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('pageerror:', e.message));
  await p.goto(url + '?debug&quality=0'); await p.waitForFunction(() => window.__shelf, null, { timeout: 30000 }); await p.waitForTimeout(6000);
  const tag = reduced ? '[reduced]' : '';

  // shelf: one notch, one case
  await p.mouse.move(720, 450);
  const i0 = await p.evaluate(() => window.__shelf.index);
  await p.mouse.wheel(0, 100); await p.waitForTimeout(1500);
  const i1 = await p.evaluate(() => window.__shelf.index);
  ok(`${tag} shelf steps one case per notch`, (i1 - i0 + 12) % 12 === 1, `${i0}->${i1}`);

  // nav jump to Work opens the panel there
  await p.click('.nav__links a[href="#work"]'); await p.waitForTimeout(2500);
  const st = await p.evaluate(() => { const s = document.querySelector('.more__scroll'); return document.querySelector('#work').getBoundingClientRect().top - s.getBoundingClientRect().top; });
  ok(`${tag} Work lands under the nav`, Math.abs(st - 60) < 3, `top=${st.toFixed(1)}`);
  await p.waitForTimeout(300);
  ok(`${tag} spy marks Work and sets #work`, await p.evaluate(() => !!document.querySelector('.nav__links a[href="#work"][aria-current]') && location.hash === '#work'), await p.evaluate(() => location.hash));

  // jump to Contact while open glides (intermediate positions) and lands
  const before = await top(p, '.more__scroll');
  await p.click('.nav__links a[href="#contact"]');
  await p.waitForTimeout(120);
  const mid = await top(p, '.more__scroll');
  await p.waitForTimeout(1200);
  const after = await top(p, '.more__scroll');
  ok(`${tag} Contact jump ${reduced ? 'is instant' : 'glides'}`, reduced ? mid === after : mid > before && mid < after, `${before} ${mid} ${after}`);
  ok(`${tag} hash follows to #contact`, await p.evaluate(() => location.hash === '#contact'));

  // wheel notch in the panel
  await p.click('.nav__links a[href="#about"]'); await p.waitForTimeout(1500);
  await p.mouse.move(720, 500);
  const w0 = await top(p, '.more__scroll');
  await p.mouse.wheel(0, 100);
  await p.waitForTimeout(50);
  const w1 = await top(p, '.more__scroll');
  await p.waitForTimeout(900);
  const w2 = await top(p, '.more__scroll');
  ok(`${tag} panel wheel ${reduced ? 'native' : 'glides'} 100px`, Math.abs(w2 - w0 - 100) <= 1 && (reduced || (w1 > w0 && w1 < w2)), `${w0} ${w1} ${w2}`);

  // trackpad-like delta stays native
  const t0 = await top(p, '.more__scroll');
  await p.mouse.wheel(0, 12.5); await p.waitForTimeout(400);
  const t1 = await top(p, '.more__scroll');
  ok(`${tag} trackpad delta native`, t1 - t0 > 5 && t1 - t0 < 20, `${t0}->${t1}`);

  // close: hash cleared
  await p.keyboard.press('Escape'); await p.waitForTimeout(1500);
  ok(`${tag} closing clears the hash`, await p.evaluate(() => location.hash === ''), await p.evaluate(() => location.hash));

  // project page
  await p.evaluate(() => window.__debug.openCase(0)); await p.waitForTimeout(4000);
  await p.mouse.move(720, 600);
  const s0 = await top(p, '.sleeve__body');
  await p.mouse.wheel(0, 100); await p.waitForTimeout(50);
  const s1 = await top(p, '.sleeve__body');
  await p.waitForTimeout(900);
  const s2 = await top(p, '.sleeve__body');
  ok(`${tag} project page wheel ${reduced ? 'native' : 'glides'}`, Math.abs(s2 - s0 - 100) <= 1 && (reduced || s1 < s2), `${s0} ${s1} ${s2}`);
  await ctx.close();
}

async function phone() {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('pageerror:', e.message));
  await p.goto(url + '#about'); await p.waitForTimeout(10000);
  const st = await p.evaluate(() => { const s = document.querySelector('.more__scroll'); return document.querySelector('#about').getBoundingClientRect().top - s.getBoundingClientRect().top; });
  ok('[phone] #about address opens the panel at About', Math.abs(st - 60) < 3, `top=${st.toFixed(1)}`);
  await ctx.close();
}

await run(false);
await run(true);
await phone();
await b.close();

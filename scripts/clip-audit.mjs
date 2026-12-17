// Clip audit: every text run of 24px and up, in the hero, the open panel and a project page,
// checked against ancestors that clip (overflow other than visible). Reports any cut ink.
// node scripts/clip-audit.mjs <url> [w] [h]
import { chromium } from 'playwright';
const [url, w = 1440, h = 900] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
await p.addInitScript(() => { Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }); });
await p.goto(url); await p.waitForTimeout(11000);
const audit = (label) => p.evaluate((label) => {
  const bad = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    const el = n.parentElement; if (!n.textContent.trim() || !el) continue;
    const cs = getComputedStyle(el); if (parseFloat(cs.fontSize) < 24 || cs.visibility === 'hidden' || el.closest('[hidden],[inert],[aria-hidden="true"] .mq')) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    const rects = [...r.getClientRects()].filter((q) => q.width > 0);
    for (let a = el; a && a !== document.body; a = a.parentElement) {
      const acs = getComputedStyle(a);
      if (acs.overflowY === 'visible' && acs.overflowX === 'visible') continue;
      if (a.matches('.more__scroll, .sleeve__body, .mq, .mq__track, .hero, .pj__next')) continue;
      const ar = a.getBoundingClientRect();
      for (const q of rects) {
        const cut = Math.max(ar.top - q.top, q.bottom - ar.bottom, ar.left - q.left, q.right - ar.right);
        if (cut > 1.5 && q.bottom > 0 && q.top < innerHeight) bad.push(`${label}: "${n.textContent.trim().slice(0, 30)}" cut ${cut.toFixed(1)}px by ${a.className || a.tagName}`);
      }
    }
  }
  return [...new Set(bad)];
}, label);
const out = [];
out.push(...await audit('hero'));
await p.click('[data-more-open]'); await p.waitForTimeout(2500);
for (const id of ['#work', '#about', '#contact']) { await p.evaluate((id) => { const s = document.querySelector('.more__scroll'); s.scrollTop += document.querySelector(id).getBoundingClientRect().top - s.getBoundingClientRect().top - 60; }, id); await p.waitForTimeout(2500); out.push(...await audit('panel ' + id)); }
await p.evaluate(() => document.querySelector('.more__scroll').scrollTop = 99999); await p.waitForTimeout(2500); out.push(...await audit('panel end'));
console.log(out.length ? out.join('\n') : 'no clipped text');
await b.close();

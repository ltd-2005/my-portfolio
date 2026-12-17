// Share card for link previews (Open Graph / Twitter): public/og.jpg, 1200x630.
// Takes the real cover prints from the shelf (built site, light theme), then lays them out as a fan of
// jewel cases on warm paper with "MY WORKS" in the display serif, and screenshots that card.
//   npm run build && node scripts/og-image.mjs          (writes public/og.jpg; run npm run build again after)
//   URL=http://localhost:5173/ node scripts/og-image.mjs   (use a running server instead of vite preview)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const W = 1200, H = 630, OUT = 'public/og.jpg';
// left to right; the middle one sits in front
const PICK = ['saltline', 'valcourt', 'hillside-garage', 'blumeberg', 'rincon-74'];

const font = (p) => `data:font/woff2;base64,${fs.readFileSync(p).toString('base64')}`;
const SERIF = font('node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2');
const SANS = font('node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wdth-normal.woff2');

let server, url = process.env.URL;
if (!url) {
  server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4179', '--strictPort'], { stdio: 'ignore' });
  url = 'http://localhost:4179/';
  for (let k = 0; k < 50; k++) { try { await fetch(url); break; } catch { await new Promise((r) => setTimeout(r, 200)); } }
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  // 1. the cover prints, straight from the shelf's canvases
  const site = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await site.addInitScript(() => localStorage.setItem('theme', 'light'));
  await site.goto(`${url}?quality=2&static=0&fps=0`);
  await site.waitForFunction(() => window.__shelf, null, { timeout: 60000 });
  await site.waitForTimeout(8000); // every cover has its screenshot painted in by now
  const covers = await site.evaluate(async (pick) => {
    const slugs = window.__shelf.debug.cases.map((k) => k.c.slug);
    return pick.map((s) => window.__shelf.cover(slugs.indexOf(s)).toDataURL('image/jpeg', 0.9));
  }, PICK);
  await site.close();

  // 2. the card
  const n = covers.length, mid = (n - 1) / 2;
  const cases = covers.map((src, i) => {
    const d = i - mid, big = d === 0;
    const size = big ? 300 : Math.abs(d) === 1 ? 258 : 226;
    const x = 640 + d * 146 - size / 2, y = 262 - size / 2 + Math.abs(d) * 8 + (d < 0 ? 8 : -4) * Math.abs(d);
    return `<div class="case" style="left:${x}px;top:${y}px;width:${size}px;height:${size}px;transform:rotate(${d * 5.5}deg);z-index:${10 - Math.abs(d) * 2}">
      <span class="hinge"></span><img src="${src}" alt=""><span class="lid"></span></div>`;
  }).join('');
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    @font-face { font-family: 'IS'; src: url(${SERIF}) format('woff2'); }
    @font-face { font-family: 'ISans'; src: url(${SANS}) format('woff2'); font-weight: 100 900; }
    * { margin: 0; box-sizing: border-box; }
    body { width: ${W}px; height: ${H}px; overflow: hidden; position: relative; color: #16130f;
      background: repeating-linear-gradient(90deg, transparent 0 3px, rgba(22,19,15,.014) 3px 4px), radial-gradient(140% 100% at 30% 20%, #f6f1e8, #ebe5da 70%); }
    .grain { position: absolute; inset: 0; z-index: 30; pointer-events: none; mix-blend-mode: multiply; opacity: .55; }
    .word { position: absolute; font: 400 var(--fs)/0.8 'IS', serif; letter-spacing: -.012em; }
    .my { --fs: 236px; left: 54px; top: 46px; z-index: 1; }
    .works { --fs: 210px; right: 52px; bottom: 26px; z-index: 20; }
    .case { position: absolute; border-radius: 4px; background: #0e0d0c; box-shadow: 9px 11px 0 rgba(84,62,38,.2); overflow: hidden; }
    .case img { position: absolute; top: 0; bottom: 0; left: 7%; width: 93%; height: 100%; object-fit: cover; }
    .hinge { position: absolute; left: 0; top: 0; bottom: 0; width: 7%; background: repeating-linear-gradient(180deg, #2a2622 0 3px, #1b1815 3px 6px); }
    .lid { position: absolute; inset: 0; border-radius: 4px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.22);
      background: linear-gradient(118deg, transparent 0 58%, rgba(255,255,255,.12) 58% 60.5%, transparent 60.5% 64%, rgba(255,255,255,.06) 64% 65%, transparent 65%); }
    .addr { position: absolute; left: 58px; bottom: 44px; z-index: 20; font: 500 22px 'ISans', sans-serif; color: rgba(22,19,15,.68); }
  </style></head><body>
    <div class="word my">MY</div>${cases}<div class="word works">WORKS</div>
    <div class="addr">ltd-2005.github.io/my-portfolio</div>
    <svg class="grain" width="${W}" height="${H}"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .45  0 0 0 0 .4  0 0 0 -1.1 .62"/></filter><rect width="100%" height="100%" filter="url(#g)"/></svg>
  </body></html>`;
  const card = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await card.setContent(html, { waitUntil: 'load' });
  await card.evaluate(() => document.fonts.ready);
  await card.screenshot({ path: OUT, type: 'jpeg', quality: 86 });
  console.log(`${OUT}: ${W}x${H}, ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`);
} finally {
  await browser.close();
  server?.kill();
}

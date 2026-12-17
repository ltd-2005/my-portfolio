// Checks every project screenshot shows whole: node scripts/shot-fit.mjs <url>
// For each project, at several widths, after the reveal and after a theme switch: the frame's box has the
// image's natural ratio, the image fills the frame exactly (no crop, no bars), the reveal clip ends at 0,
// the frame isn't cut by a scroll container, and it overlaps no sibling element.
import { chromium } from 'playwright';
import fs from 'node:fs';
// shape of each original capture in shots-src (JPEG SOF header), to catch a crop baked into the encoded file
const jpegSize = (f) => { const d = fs.readFileSync(f); for (let o = 2; o < d.length;) { const m = d[o + 1], len = d.readUInt16BE(o + 2); if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [d.readUInt16BE(o + 7), d.readUInt16BE(o + 5)]; o += 2 + len; } };
const SRC = Object.fromEntries(fs.readdirSync('shots-src').filter((f) => f.endsWith('.jpg')).map((f) => [f.replace('.jpg', ''), jpegSize(`shots-src/${f}`)]));
const [url = 'http://localhost:4173/'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const VIEWS = (process.env.VIEWS || '1440x900,1280x800,1024x768,768x1024,390x844').split(',').map((v) => v.split('x').map(Number));
let fails = 0, checked = 0;

const audit = (SRC) => Promise.all([...document.querySelectorAll('.sleeve .shot')].map(async (f) => {
  const fr = f.querySelector('.shot__frame'), im = fr.querySelector('img');
  if (!im.complete || !im.naturalWidth) await new Promise((r) => { im.addEventListener('load', r, { once: true }); im.addEventListener('error', r, { once: true }); });
  const a = fr.getBoundingClientRect(), c = im.getBoundingClientRect(), cs = getComputedStyle(fr), ic = getComputedStyle(im);
  const nat = im.naturalWidth / im.naturalHeight, box = a.width / a.height;
  // drawn content box of the image under object-fit
  let dw = c.width, dh = c.height; if (ic.objectFit === 'contain') { if (c.width / c.height > nat) dw = c.height * nat; else dh = c.width / nat; }
  const errs = [];
  const base = im.currentSrc.split('/').pop().replace(/(-sm)?\.webp.*$/, ''), o = SRC[base];
  if (!o) errs.push('no source capture'); else if (Math.abs(im.naturalWidth / (o[0] / o[1]) - im.naturalHeight) > 1.5) errs.push(`file ${im.naturalWidth}x${im.naturalHeight} is cropped from capture ${o[0]}x${o[1]}`);
  if (Math.abs(box - nat) * a.height > 1) errs.push(`ratio frame ${box.toFixed(4)} vs image ${nat.toFixed(4)}`);
  if (Math.abs(dw - a.width) > 1 || Math.abs(dh - a.height) > 1) errs.push(`image ${dw.toFixed(1)}x${dh.toFixed(1)} in frame ${a.width.toFixed(1)}x${a.height.toFixed(1)}`);
  if (Math.abs(c.width - a.width) > 1 || Math.abs(c.height - a.height) > 1 || Math.abs(c.top - a.top) > 1) errs.push(`img box off (scale/offset) ${c.width.toFixed(1)}x${c.height.toFixed(1)}@${(c.top - a.top).toFixed(1)}`);
  if (cs.clipPath !== 'none' && !/^inset\(0(px|%)?\)$|^inset\(0(px|%)? 0(px|%)? 0(px|%)? 0(px|%)?\)$/.test(cs.clipPath)) errs.push(`clip ${cs.clipPath}`);
  const sc = f.closest('.pj__shots');
  const sib = [...sc.parentElement.children].filter((e) => e !== sc && e.getBoundingClientRect().height > 0);
  for (const e of sib) { const r = e.getBoundingClientRect(); if (r.left < a.right - 1 && r.right > a.left + 1 && r.top < a.bottom - 1 && r.bottom > a.top + 1) errs.push(`overlaps ${e.className}`); }
  for (const g of sc.children) if (g !== f) { const r = g.getBoundingClientRect(); if (r.left < a.right - 1 && r.right > a.left + 1 && r.top < a.bottom - 1 && r.bottom > a.top + 1) errs.push('overlaps another shot'); }
  return { src: im.currentSrc.split('/').pop(), nat: `${im.naturalWidth}x${im.naturalHeight}`, errs };
}));

for (const [w, h] of VIEWS) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('pageerror:', e.message));
  await p.goto(url + '?debug&quality=0&static=0'); await p.waitForFunction(() => window.__debug?.shelf, null, { timeout: 30000 }); await p.waitForTimeout(4000);
  const n = await p.evaluate(() => document.querySelectorAll('.sleeve__dial button').length);
  const reveal = async () => {
    // scroll every figure through view so its reveal runs, then let the reveal finish
    await p.evaluate(async () => { for (const f of document.querySelectorAll('.sleeve .shot')) { f.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 250)); } });
    await p.waitForTimeout(1900);
  };
  const check = async (tag) => { for (const r of await p.evaluate(audit, SRC)) { checked++; if (r.errs.length) { fails++; console.log(`FAIL ${w}x${h} ${tag} ${r.src} (${r.nat}): ${r.errs.join('; ')}`); } } };
  const toggle = async () => { await p.evaluate(() => document.querySelector('[data-theme-toggle]').click()); await p.waitForTimeout(800); };
  for (let i = 0; i < n; i++) {
    if (i === 0) { await p.evaluate(() => window.__debug.openCase(0)); await p.waitForTimeout(3500); }
    else { await p.evaluate((k) => document.querySelector(`.sleeve__dial button[data-go="${k}"]`).click(), i); await p.waitForTimeout(2600); }
    await reveal(); await check(`light #${i}`);
    await toggle(); await check(`dark #${i}`); await toggle();
  }
  console.log(`${w}x${h}: ${n} projects done`);
  await ctx.close();
}
console.log(`${checked} frame checks, ${fails} failed`);
await b.close();
process.exit(fails ? 1 : 0);

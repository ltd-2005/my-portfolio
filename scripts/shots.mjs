// Encode shots-src/<slug>-N.jpg into public/shots/<slug>-N.webp (up to 1372 wide) and -sm.webp (720 wide).
// The whole screenshot is kept: no crop, the height follows the source's own ratio.
// Each shot's pixel size goes to src/shot-sizes.json so the page can size its frame before the image loads.
import sharp from 'sharp';
import fs from 'node:fs';
fs.mkdirSync('public/shots', { recursive: true });
const sizes = {};
for (const f of fs.readdirSync('shots-src').filter((f) => f.endsWith('.jpg')).sort()) {
  const base = f.replace('.jpg', '');
  const big = await sharp(`shots-src/${f}`).resize({ width: 1372, withoutEnlargement: true }).webp({ quality: 80, effort: 6 }).toFile(`public/shots/${base}.webp`);
  const sm = await sharp(`shots-src/${f}`).resize({ width: 720 }).webp({ quality: 74, effort: 6 }).toFile(`public/shots/${base}-sm.webp`);
  sizes[`shots/${base}.webp`] = [big.width, big.height];
  // the small file must have the same shape, so the frame fits whichever one the browser picks
  if (Math.abs(sm.height / sm.width - big.height / big.width) * sm.width > 1) throw new Error(`${base}: -sm ratio differs`);
}
fs.writeFileSync('src/shot-sizes.json', JSON.stringify(sizes).replace(/,"/g, ',\n"') + '\n');
console.log(Object.keys(sizes).length, 'shots');

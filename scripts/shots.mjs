// Encode shots-src/<slug>-N.jpg into public/shots/<slug>-N.webp (1372 wide) and -sm.webp (720 wide).
import sharp from 'sharp';
import fs from 'node:fs';
fs.mkdirSync('public/shots', { recursive: true });
for (const f of fs.readdirSync('shots-src').filter((f) => f.endsWith('.jpg'))) {
  const base = f.replace('.jpg', '');
  const img = sharp(`shots-src/${f}`).resize({ width: 1372, height: 858, fit: 'cover', position: 'top' });
  await img.clone().webp({ quality: 86 }).toFile(`public/shots/${base}.webp`);
  await img.clone().resize({ width: 720 }).webp({ quality: 82 }).toFile(`public/shots/${base}-sm.webp`);
}
console.log(fs.readdirSync('public/shots').length, 'files');

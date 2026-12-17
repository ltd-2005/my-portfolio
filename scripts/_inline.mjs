import { chromium } from 'playwright';
const [url, out, w = 1440, h = 900, theme = 'light'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
await p.addInitScript((t) => localStorage.setItem('theme', t), theme);
p.on('pageerror', (e) => console.log('pageerror:', e.message));
await p.goto(url); await p.waitForTimeout(9000);
await p.click('[data-more-open]'); await p.waitForTimeout(2500);
for (const sel of ['.statement', '.principles', '.about', '.mq']) {
  await p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start' }), sel);
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${out}-${sel.slice(1)}.png` });
}
console.log(await p.evaluate(() => [...document.querySelectorAll('.ip img')].map((i) => `${i.closest('p').className.split(' ')[0]} ${i.src.split('/').pop()} ${i.naturalWidth? 'ok':'-'} ${(i.offsetWidth/i.offsetHeight).toFixed(3)} vs ${(i.width/i.height).toFixed(3)} h${i.offsetHeight}`).join('\n')));
console.log('pills', await p.evaluate(() => document.querySelectorAll('.more .mq__pill').length));
await b.close();

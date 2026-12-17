import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage();
await p.goto('http://localhost:4173/?quality=0&static=0'); await p.waitForTimeout(3000);
console.log(await p.evaluate(() => [...document.querySelectorAll('.statement__text, .principles__list .t, .about__text')].map((el) => [...el.childNodes].map((n) => n.classList?.contains('ip') ? '[' + n.querySelector('img').src.split('/').pop().replace('.webp','') + ']' : n.textContent).join('')).join('\n')));
await b.close();

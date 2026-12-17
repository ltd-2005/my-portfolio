// menu-shots: the one nav button ("Work list, about & contact"; closed, hover, open by click and keyboard, scroll spy) and the hero focal button
// node scripts/menu-shots.mjs <url> <outprefix> [w] [h] [theme]
import { chromium } from 'playwright';
const [url, out, w = 1440, h = 900, theme = 'light'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
await p.addInitScript((t) => localStorage.setItem('theme', t), theme);
p.on('pageerror', (e) => console.log('pageerror:', e.message));
await p.goto(url); await p.waitForTimeout(11000);
await p.screenshot({ path: `${out}-1-hero.png` });
await p.hover('[data-more-open]'); await p.waitForTimeout(500);
await p.screenshot({ path: `${out}-2-focal-hover.png` });
await p.hover('[data-menu-btn]'); await p.waitForTimeout(500);
await p.screenshot({ path: `${out}-3-menu-hover.png`, clip: { x: 0, y: 0, width: +w, height: 90 } });
await p.click('[data-menu-btn]'); await p.waitForTimeout(700);
await p.hover('.menu a[href="#about"]'); await p.waitForTimeout(400);
await p.screenshot({ path: `${out}-4-menu-open.png`, clip: { x: 0, y: 0, width: +w, height: 260 } });
await p.click('.menu a[href="#about"]'); await p.waitForTimeout(3000);
console.log('hash after About:', await p.evaluate(() => location.hash), 'menu hidden:', await p.evaluate(() => document.getElementById('menu').hidden));
await p.focus('[data-menu-btn]'); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
console.log('focused after keyboard open:', await p.evaluate(() => document.activeElement.textContent + ' current=' + document.activeElement.hasAttribute('aria-current')));
await p.screenshot({ path: `${out}-5-panel-menu.png`, clip: { x: 0, y: 0, width: +w, height: 260 } });
await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(2500);
console.log('hash after keyboard pick:', await p.evaluate(() => location.hash));
await p.keyboard.press('Escape'); await p.waitForTimeout(2000);
console.log('panel open after Esc:', await p.evaluate(() => document.documentElement.classList.contains('is-more')));
await b.close();

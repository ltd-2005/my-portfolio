// Button hover check: rest and hover of the hero's Open case button. node scripts/btn-shot.mjs <url> <out>
import { chromium } from 'playwright';
const [url, out] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(url); await p.waitForTimeout(9000);
const bb = await (await p.$('[data-shelf-open]')).boundingBox(); const clip = { x: bb.x - 70, y: bb.y - 20, width: bb.width + 140, height: bb.height + 40 };
await p.screenshot({ path: `${out}-rest.png`, clip });
await p.mouse.move(bb.x + 20, bb.y + 10, { steps: 2 }); await p.waitForTimeout(700);
await p.screenshot({ path: `${out}-hover.png`, clip });
await b.close();

// Close-ups of the lid glints on a tilted case, to check their edges:
// THEME=dark|light node scripts/glint-shots.mjs <url> <out-prefix> [w,h]   (writes <prefix>-<n>.png for a few tilts)
import { chromium } from 'playwright';
const [url, out, size = '1200,900'] = process.argv.slice(2);
const [w, h] = size.split(',').map(Number);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
await p.addInitScript((t) => { Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }); localStorage.setItem('theme', t); }, process.env.THEME || 'dark');
p.on('pageerror', (e) => console.log('pageerror:', e.message));
await p.goto(url); await p.waitForTimeout(10000);
await p.addStyleTag({ content: '.hero__title,.hero__now,.callouts,.hero__foot,.nav,.static,.fps{display:none!important}' });
const poses = JSON.parse(process.env.POSES || '[[-0.17,-0.14,3.2],[-0.1,-0.2,2.2],[-0.25,-0.08,1.6],[0.15,-0.25,2.6]]');
for (let i = 0; i < poses.length; i++) {
  await p.evaluate(([yaw, pitch, dist]) => {
    const { camera, cases, renderer, scene } = window.__shelf.debug; const k = cases[window.__shelf.index];
    window.__shelf.pause();
    k.lid.rotation.y = 0; k.group.updateMatrixWorld(true);
    const c = new k.group.position.constructor(); k.group.getWorldPosition(c);
    k.body.rotation.set(pitch, yaw, 0);
    camera.position.set(c.x - 0.15, c.y + 0.25, c.z + dist); camera.lookAt(c.x, c.y, c.z);
    renderer.render(scene, camera);
  }, poses[i]);
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}-${i}.png` });
}
await b.close();

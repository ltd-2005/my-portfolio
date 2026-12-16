// Close-up of the focused case with the hero words hidden: node scripts/case-closeup.mjs <url> <out.png> [open]
import { chromium } from 'playwright';
const [url, out, open = '0.62'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
await p.addInitScript(() => { Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }); });
p.on('pageerror', (e) => console.log('pageerror:', e.message));
await p.goto(url); await p.waitForTimeout(10000);
await p.addStyleTag({ content: '.hero__title,.hero__now,.callouts,.hero__foot,.nav{display:none!important}' });
await p.evaluate((o) => {
  const { camera, cases } = window.__shelf.debug; const k = cases[window.__shelf.index];
  k.st.open = +o; k.lid.rotation.y = -o; k.discG.position.x = 0.7; camera.position.set(-0.2, 0.45, 4.6); window.__shelf.pause(); window.__shelf.debug.scene.traverse((o) => { if (o.isMesh && o.material.type === 'ShaderMaterial') o.visible = false; });
  camera.lookAt(0, 0, 0); window.__shelf.debug.renderer.render(window.__shelf.debug.scene, camera);
}, open);
await p.waitForTimeout(500);
await p.screenshot({ path: out });
await b.close();

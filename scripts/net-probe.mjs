// Slow-network probe: serves dist/ gzipped (like GitHub Pages), throttles to Slow 4G
// (1.6 Mbps down, 150 ms RTT) with a cold cache and reports what is downloaded before the welcome
// cover lifts, when the cover lifts, when the shelf is ready and the total bytes after 20 s.
// node scripts/net-probe.mjs [desktop|phone] [dir=dist]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { chromium } from 'playwright';
const kind = process.argv[2] || 'desktop', dir = path.resolve(process.argv[3] || 'dist'), phone = kind === 'phone';
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.glb': 'model/gltf-binary', '.json': 'application/json' };
const srv = http.createServer((q, r) => {
  let f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!f.startsWith(dir) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  const ext = path.extname(f), h = { 'content-type': mime[ext] || 'application/octet-stream', 'cache-control': 'max-age=600' };
  let body = fs.readFileSync(f);
  if (/\.(html|js|css|svg|json)$/.test(ext) && /gzip/.test(q.headers['accept-encoding'] || '')) { body = zlib.gzipSync(body); h['content-encoding'] = 'gzip'; }
  r.writeHead(200, h); r.end(body);
}).listen(0);
const port = srv.address().port;
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: phone, hasTouch: phone, serviceWorkers: 'block' });
const p = await ctx.newPage();
const cdp = await ctx.newCDPSession(p);
await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: process.env.FAST ? 0 : 150, downloadThroughput: process.env.FAST ? -1 : 1.6e6 / 8, uploadThroughput: process.env.FAST ? -1 : 750e3 / 8 });
const reqs = new Map(); let t0 = 0;
cdp.on('Network.requestWillBeSent', (e) => reqs.set(e.requestId, { url: e.request.url.replace(/^.*:\d+\//, ''), t: e.timestamp, type: e.type }));
cdp.on('Network.loadingFinished', (e) => { const r = reqs.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; r.end = e.timestamp; } });
await p.addInitScript(() => {
  window.__m = {};
  const w = setInterval(() => { const el = document.getElementById('welcome'); if (el && el.classList.contains('out') && !__m.out) __m.out = Math.round(performance.now()); if (window.__shelf && !__m.shelf) __m.shelf = Math.round(performance.now()); if (__m.out && __m.shelf) clearInterval(w); }, 25);
});
t0 = Date.now();
await p.goto(`http://localhost:${port}/`, { waitUntil: 'commit' });
let snap = null;
for (let i = 0; i < 800 && !snap; i++) { await p.waitForTimeout(25); if (await p.evaluate(() => !!__m.out).catch(() => false)) snap = [...reqs.values()].filter((r) => r.end).map((r) => ({ ...r })); }
await p.waitForTimeout(Math.max(0, 20000 - (Date.now() - t0)));
const m = await p.evaluate(() => __m);
const kb = (a) => Math.round(a.reduce((s, r) => s + (r.bytes || 0), 0) / 1024);
const grp = (a) => { const o = {}; a.forEach((r) => { const k = /\.(webp|avif|jpg)$/.test(r.url) ? 'images' : /\.(woff2?)$/.test(r.url) ? 'fonts' : /\.js$/.test(r.url) ? 'js' : /\.css$/.test(r.url) ? 'css' : /\.glb$/.test(r.url) ? 'glb' : 'other'; o[k] = (o[k] || 0) + (r.bytes || 0); }); for (const k in o) o[k] = Math.round(o[k] / 1024); return o; };
const all = [...reqs.values()].filter((r) => r.end);
console.log(JSON.stringify({ kind, coverLiftsMs: m.out, shelfReadyMs: m.shelf, kbBeforeCoverLifts: kb(snap || []), beforeBy: grp(snap || []), kbAt20s: kb(all), at20By: grp(all), imagesBeforeLift: (snap || []).filter((r) => /\.(webp|avif)$/.test(r.url)).length }));
if (process.env.LIST) all.sort((a, b) => a.t - b.t).forEach((r) => console.log(((r.t - all[0].t) * 1000 | 0), ((r.end - all[0].t) * 1000 | 0), Math.round((r.bytes || 0) / 1024) + 'k', r.url));
await b.close(); srv.close();

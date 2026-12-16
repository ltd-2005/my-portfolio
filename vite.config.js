import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import fs from 'node:fs';
const pages = Object.fromEntries(fs.readdirSync('.').filter((f) => f.endsWith('.html')).map((f) => [f.replace('.html', ''), resolve(f)]));
// modulepreload the dynamically imported shelf chunk, so three.js downloads with the main script
const preloadShelf = { name: 'preload-shelf', apply: 'build', transformIndexHtml: { order: 'post', handler(html, { bundle }) {
  const c = Object.values(bundle || {}).find((c) => c.type === 'chunk' && c.facadeModuleId?.endsWith('/src/cds.js'));
  return c ? html.replace('</head>', `<link rel="modulepreload" crossorigin href="./${c.fileName}">\n</head>`) : html; } } };
export default defineConfig({
  base: './',
  plugins: [preloadShelf],
  build: { assetsInlineLimit: 0, rollupOptions: { input: pages } },
});

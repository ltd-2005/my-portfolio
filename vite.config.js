import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import fs from 'node:fs';
const pages = Object.fromEntries(fs.readdirSync('.').filter((f) => f.endsWith('.html')).map((f) => [f.replace('.html', ''), resolve(f)]));
// modulepreload the dynamically imported shelf chunk, so three.js downloads with the main script
const preloadShelf = { name: 'preload-shelf', apply: 'build', transformIndexHtml: { order: 'post', handler(html, { bundle }) {
  const c = Object.values(bundle || {}).find((c) => c.type === 'chunk' && c.facadeModuleId?.endsWith('/src/cds.js'));
  // the two fonts the first view uses start downloading with the page instead of after the CSS
  const fonts = Object.values(bundle || {}).filter((f) => f.type === 'asset' && /(archivo-latin-wdth-normal|instrument-serif-latin-400-normal)-.*\.woff2$/.test(f.fileName));
  const tags = fonts.map((f) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="./${f.fileName}">`).join('\n');
  // three.js sits in a chunk the shelf shares with the floating objects, so its imports are preloaded too
  const js = c ? [c.fileName, ...c.imports].filter((f) => !html.includes(`src="./${f}"`)) : [];
  return c ? html.replace('</head>', `${tags}\n${js.map((f) => `<link rel="modulepreload" crossorigin href="./${f}">`).join('\n')}\n</head>`) : html; } } };
export default defineConfig({
  base: './',
  plugins: [preloadShelf],
  build: { assetsInlineLimit: 0, rollupOptions: { input: pages } },
});

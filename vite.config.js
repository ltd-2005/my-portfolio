import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import fs from 'node:fs';
const pages = Object.fromEntries(fs.readdirSync('.').filter((f) => f.endsWith('.html')).map((f) => [f.replace('.html', ''), resolve(f)]));
export default defineConfig({
  base: './',
  build: { assetsInlineLimit: 0, rollupOptions: { input: pages } },
});

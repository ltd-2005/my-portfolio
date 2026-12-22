// Deferred pictures. Everything below the fold is written with data-src (and data-srcset), and
// nothing is fetched until the welcome cover has lifted, so the covers, fonts and scripts that the
// first view needs have the whole connection to themselves. After that an image loads once it is
// within a screen or so of the viewport. loadNow() fetches one at once (a reveal that needs the pixels).
let open = false;
const waiting = new Set();
const start = (img) => {
  io.unobserve(img); waiting.delete(img);
  if (img.dataset.srcset) { img.srcset = img.dataset.srcset; delete img.dataset.srcset; }
  if (img.dataset.src) { img.src = img.dataset.src; delete img.dataset.src; }
};
const io = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; if (open) start(e.target); else waiting.add(e.target); }), { rootMargin: '900px 0px' });
// watches the page for pictures written with data-src, now and as other scripts add them later
export function lazyImages(root = document) {
  const scan = (n) => { if (n.nodeType !== 1) return; if (n.matches('img[data-src]')) io.observe(n); n.querySelectorAll?.('img[data-src]').forEach((img) => io.observe(img)); };
  scan(root.documentElement || root);
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(scan))).observe(root.documentElement || root, { childList: true, subtree: true });
}
export function openLazy() { open = true; [...waiting].forEach(start); }
export function loadNow(img) {
  start(img);
  return img.complete && img.naturalWidth ? Promise.resolve() : new Promise((r) => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); });
}

// Covers for the shelf: started from main.js as soon as it runs, while the three.js chunk is still
// downloading, and shared with the shelf so nothing is fetched twice.
export const coverCache = new Map();
export function loadCover(src, { low = false } = {}) {
  if (!coverCache.has(src)) coverCache.set(src, new Promise((res) => {
    const im = new Image(); im.decoding = 'async'; if (low) im.fetchPriority = 'low'; im.src = src.replace('.webp', '-sm.webp');
    im.decode().then(() => res(im), () => res(null));
  }));
  return coverCache.get(src);
}

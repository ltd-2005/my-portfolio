// Quality tier for the shelf, and an early start for the texture bake (a worker), so both can run
// before the three.js chunk has even arrived.
export function pickTier() {
  const q = new URLSearchParams(location.search).get('quality');
  const touch = matchMedia('(pointer: coarse)').matches;
  const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  let level = touch || weak ? 1 : 2;
  if (q !== null) level = Math.max(0, Math.min(3, +q));
  return {
    level,
    dpr: Math.min(devicePixelRatio || 1, [0.8, touch ? 1.5 : 1.25, touch ? 1.5 : 1.75, 2][level]),
    shadow: [512, 1024, 1536, 2048][level],
    cover: level >= 2 ? 1024 : 512,
    motes: [0, 90, 200, 300][level],
  };
}

// resolves to { wood: {map, normal, rough}, surf: {...} } of ImageBitmaps (flipped), or null to bake inline
export function startBake(level) {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return Promise.resolve(null);
  return new Promise((res) => {
    let w;
    try { w = new Worker(new URL('./bake.worker.js', import.meta.url), { type: 'module' }); } catch { res(null); return; }
    const t = setTimeout(() => { w.terminate(); res(null); }, 15000);
    w.onmessage = ({ data }) => {
      clearTimeout(t); w.terminate();
      if (!data.ok) { console.warn('bake worker failed', data.err); res(null); return; }
      const o = { wood: {}, surf: {} };
      for (const [k, v] of Object.entries(data.out)) { const [a, b] = k.split('.'); o[a][b] = v; }
      res(o);
    };
    w.onerror = (e) => { console.warn('bake worker error', e.message); clearTimeout(t); res(null); };
    w.postMessage({ level });
  });
}

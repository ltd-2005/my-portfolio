// Bakes the shelf's procedural textures off the main thread and hands them back as ImageBitmaps
// (pre-flipped, because three.js can't flip an ImageBitmap on upload).
import { bakeAll } from './bake.js';

self.onmessage = async ({ data: { level } }) => {
  try {
    const { wood, surf } = bakeAll(level);
    const flat = { ...Object.fromEntries(Object.entries(wood).map(([k, v]) => ['wood.' + k, v])), ...Object.fromEntries(Object.entries(surf).map(([k, v]) => ['surf.' + k, v])) };
    const out = {};
    for (const [k, c] of Object.entries(flat)) out[k] = await createImageBitmap(c, { imageOrientation: 'flipY' });
    self.postMessage({ ok: true, out }, Object.values(out));
  } catch (e) { self.postMessage({ ok: false, err: String(e) }); }
};

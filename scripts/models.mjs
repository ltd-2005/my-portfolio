// Compress models-src/old_tv.glb into tiered copies in public/models/.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, weld, textureCompress, meshopt, center } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
for (const [tier, size, q] of [['lite', 512, 80], ['mid', 1024, 86]]) {
  const doc = await io.read('models-src/old_tv.glb');
  await doc.transform(prune(), dedup(), weld(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], quality: q }),
    meshopt({ encoder: MeshoptEncoder }));
  const out = `public/models/tv-${tier}.glb`;
  await io.write(out, doc);
  console.log(out, (fs.statSync(out).size / 1024).toFixed(0) + ' KB');
}

// Prepares the room's models from the originals in assets-src/models (both CC-BY-4.0, credits kept
// in asset.extras and in the README). Run: node scripts/prep-models.mjs
//  - le_window.glb: keeps only the closed double casement, textures to 512 px WebP.
//  - wooden_table.glb: textures to WebP.
//  - wall_photogrammetry.glb: mesh simplified to ~10%, textures to WebP.
//  - ps1_case.glb: keeps only the closed case and drops its scanned print (a real game's artwork);
//    the site paints its own prints onto the model's UV layout at runtime.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, weld, simplify, quantize, textureCompress } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

{ // window
  const doc = await io.read('assets-src/models/le_window.glb');
  // 'Null_1' is the copy with one sash swung open; 'Null' is the closed one
  const open = doc.getRoot().listNodes().find((x) => x.getName() === 'Null_1');
  const kill = (n) => { n.listChildren().forEach(kill); n.dispose(); }; kill(open);
  await doc.transform(prune(), dedup(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 86 }));
  await io.write('public/models/window.glb', doc);
}
{ // ps1 case
  const doc = await io.read('assets-src/models/ps1_case.glb');
  const open = doc.getRoot().listNodes().find((x) => x.getName() === 'front_0');
  const kill = (n) => { n.listChildren().forEach(kill); n.dispose(); }; kill(open);
  for (const p of doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())) p.setMaterial(null);
  doc.getRoot().listMaterials().forEach((m) => m.dispose());
  doc.getRoot().listTextures().forEach((t) => t.dispose());
  await doc.transform(prune(), dedup());
  await io.write('public/models/ps1-case.glb', doc);
}
{ // table: textures to WebP (colour and normal 1024 px, occlusion/roughness 512 px)
  const doc = await io.read('assets-src/models/wooden_table.glb');
  await doc.transform(prune(), dedup(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^(baseColor|normal)Texture$/, resize: [1024, 1024], quality: 88 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^(occlusion|metallicRoughness)Texture$/, resize: [512, 512], quality: 88 }));
  await io.write('public/models/table.glb', doc);
}
{ // wall: a photogrammetry scan, 119k triangles; the fine relief lives in the normal map, so the mesh is cut to ~10%
  const doc = await io.read('assets-src/models/wall_photogrammetry.glb');
  await MeshoptSimplifier.ready;
  await doc.transform(prune(), dedup(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.1, error: 0.002 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^baseColorTexture$/, resize: [1024, 1024], quality: 84 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^(normal|occlusion|metallicRoughness)Texture$/, resize: [512, 512], quality: 86 }),
    quantize());
  await io.write('public/models/wall.glb', doc);
}
console.log('done');

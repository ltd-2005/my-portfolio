import { NodeIO } from '@gltf-transform/core';
import { getBounds } from '@gltf-transform/functions';
const io = new NodeIO(); const doc = await io.read(process.argv[2]);
for (const n of doc.getRoot().listNodes()) { const m=n.getMesh(); if(!m) continue;
  const b = getBounds(n); console.log(n.getName(), m.listPrimitives()[0].getMaterial()?.getName(), b.min.map(v=>v.toFixed(1)).join(','), '|', b.max.map(v=>v.toFixed(1)).join(',')); }

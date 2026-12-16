// Procedural textures for the shelf (case plastic, lid scratches, disc grooves, paper),
// drawn with 2D canvas only (no three.js), so they can be baked in a worker while the 3D code downloads.
// Each result is a canvas (OffscreenCanvas in the worker).

const mkCanvas = (w, h) => (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }));

// tangent-space normal map from a grey height canvas (Sobel)
export function heightToNormal(hc, strength = 1) {
  const w = hc.width, hh = hc.height, src = hc.getContext('2d').getImageData(0, 0, w, hh).data;
  const out = mkCanvas(w, hh), og = out.getContext('2d'), od = og.createImageData(w, hh), d = od.data;
  const H = (x, y) => src[(((y + hh) % hh) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1) - H(x - 1, y - 1) - 2 * H(x - 1, y) - H(x - 1, y + 1)) * strength;
    const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1) - H(x - 1, y - 1) - 2 * H(x, y - 1) - H(x + 1, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), q = (y * w + x) * 4;
    d[q] = (-dx / l * 0.5 + 0.5) * 255; d[q + 1] = (dy / l * 0.5 + 0.5) * 255; d[q + 2] = (1 / l * 0.5 + 0.5) * 255; d[q + 3] = 255;
  }
  og.putImageData(od, 0, 0);
  return out;
}

export function bakeSurfaces() {
  let seed = 3; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const mk = (w, hgt, fill) => { const c = mkCanvas(w, hgt), g = c.getContext('2d'); g.fillStyle = fill; g.fillRect(0, 0, w, hgt); return [c, g]; };
  const [pc, pg] = mk(512, 512, '#808080');
  for (let q = 0; q < 26000; q++) { const v = rnd() < 0.5 ? 255 : 0; pg.fillStyle = `rgba(${v},${v},${v},${0.05 + rnd() * 0.12})`; pg.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 2, 1 + rnd() * 2); }
  const plasticNormal = heightToNormal(pc, 0.9);
  const [sc, sg] = mk(1024, 1024, '#5a5a5a');
  for (let q = 0; q < 220; q++) {
    const x = rnd() * 1024, y = rnd() * 1024, a = rnd() * Math.PI, len = 20 + rnd() * 180;
    sg.strokeStyle = rnd() < 0.7 ? `rgba(0,0,0,${0.15 + rnd() * 0.35})` : `rgba(255,255,255,${0.1 + rnd() * 0.2})`; sg.lineWidth = 0.5 + rnd();
    sg.beginPath(); sg.moveTo(x, y); sg.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + (rnd() - 0.5) * 20, y + Math.sin(a) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len); sg.stroke();
  }
  for (let q = 0; q < 30; q++) { const gr = sg.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); sg.save(); sg.translate(rnd() * 1024, rnd() * 1024); sg.scale(30 + rnd() * 80, 20 + rnd() * 40); sg.fillStyle = gr; sg.fillRect(-1, -1, 2, 2); sg.restore(); }
  const [dc, dg] = mk(1024, 1024, '#3a3a3a');
  for (let r = 160; r < 512; r += 1.5) { dg.strokeStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},${0.04 + rnd() * 0.1})`; dg.lineWidth = 1; dg.beginPath(); dg.arc(512, 512, r, 0, Math.PI * 2); dg.stroke(); }
  const [fc, fg] = mk(512, 512, '#9a9a9a');
  for (let q = 0; q < 9000; q++) { const a = rnd() * Math.PI, len = 2 + rnd() * 10, x = rnd() * 512, y = rnd() * 512; fg.strokeStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},${0.05 + rnd() * 0.12})`; fg.lineWidth = 0.6; fg.beginPath(); fg.moveTo(x, y); fg.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); fg.stroke(); }
  const paperNormal = heightToNormal(fc, 0.6);
  return { plasticNormal, scratchRough: sc, grooveRough: dc, paperRough: fc, paperNormal };
}

export function bakeAll() { return { surf: bakeSurfaces() }; }

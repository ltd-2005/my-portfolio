// Procedural textures for the shelf (walnut table, case plastic, lid scratches, disc grooves, paper),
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

// walnut: six boards with their own tone, flowing grain and cathedral figure, open pores and seams
export function bakeWood(level) {
  const W2 = level >= 2 ? 3072 : 2048, H2 = W2 / 2, k = W2 / 2048;
  const c = mkCanvas(W2, H2), g = c.getContext('2d');
  const hc = mkCanvas(W2 / 2, H2 / 2), h = hc.getContext('2d'); h.fillStyle = '#808080'; h.fillRect(0, 0, hc.width, hc.height);
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const boards = 6, bh = H2 / boards;
  for (let b = 0; b < boards; b++) {
    const y0 = b * bh, tone = rnd();
    g.fillStyle = `rgb(${38 + tone * 14 | 0},${26 + tone * 9 | 0},${18 + tone * 6 | 0})`; g.fillRect(0, y0, W2, bh);
    const drift = g.createLinearGradient(0, 0, W2, 0);
    for (let q = 0; q <= 6; q++) drift.addColorStop(q / 6, `rgba(${rnd() < 0.5 ? '90,58,34' : '8,5,3'},${0.06 + rnd() * 0.1})`);
    g.fillStyle = drift; g.fillRect(0, y0, W2, bh);
    g.save(); g.beginPath(); g.rect(0, y0, W2, bh); g.clip();
    h.save(); h.beginPath(); h.rect(0, y0 / 2, hc.width, bh / 2); h.clip();
    const fr = 0.0012 + rnd() * 0.0012, ph = rnd() * 6.28, amp = bh * (0.05 + rnd() * 0.08);
    for (let l = 0; l < 150 * k; l++) {
      const yy = y0 + rnd() * bh, light = rnd() < 0.45, lw = (0.5 + rnd() * 2.2) * k;
      g.strokeStyle = light ? `rgba(150,104,66,${0.05 + rnd() * 0.12})` : `rgba(12,7,4,${0.1 + rnd() * 0.22})`; g.lineWidth = lw; g.beginPath();
      h.strokeStyle = light ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.14)'; h.lineWidth = lw / 2; h.beginPath();
      for (let x = 0; x <= W2; x += 12 * k) {
        const y = yy + Math.sin(x * fr + ph) * amp + Math.sin(x * fr * 4.3 + ph + l) * amp * 0.12;
        if (x) { g.lineTo(x, y); h.lineTo(x / 2, y / 2); } else { g.moveTo(x, y); h.moveTo(x / 2, y / 2); }
      }
      g.stroke(); h.stroke();
    }
    if (rnd() < 0.8) {
      const cx = W2 * (0.2 + rnd() * 0.6), cy = y0 + bh * (0.35 + rnd() * 0.3);
      for (let a = 0; a < 14; a++) {
        const span = (60 + a * 42) * k, depth = bh * (0.1 + a * 0.05);
        g.strokeStyle = `rgba(${a % 2 ? '14,8,5' : '140,96,60'},${0.1 + rnd() * 0.12})`; g.lineWidth = (1 + rnd() * 2) * k;
        g.beginPath(); g.moveTo(cx - span * 3, cy + depth); g.bezierCurveTo(cx - span, cy + depth, cx - span * 0.4, cy - depth * 0.3, cx + span * 0.2, cy - depth * 0.2);
        g.bezierCurveTo(cx + span, cy - depth * 0.1, cx + span * 2, cy + depth, cx + span * 3.4, cy + depth); g.stroke();
      }
    }
    for (let q = 0; q < 2200 * k; q++) {
      const x = rnd() * W2, y = y0 + rnd() * bh, len = (2 + rnd() * 7) * k;
      g.fillStyle = `rgba(6,3,2,${0.2 + rnd() * 0.35})`; g.fillRect(x, y, len, Math.max(1, k * 0.8));
      if (q % 3 === 0) { h.fillStyle = 'rgba(0,0,0,.35)'; h.fillRect(x / 2, y / 2, len / 2, 1); }
    }
    g.restore(); h.restore();
    if (b) {
      g.fillStyle = 'rgba(4,2,1,.85)'; g.fillRect(0, y0 - k, W2, 2 * k);
      g.fillStyle = 'rgba(160,110,70,.18)'; g.fillRect(0, y0 + k, W2, k);
      h.fillStyle = '#000'; h.fillRect(0, y0 / 2 - 1, hc.width, 2);
    }
  }
  const normal = heightToNormal(hc, 2.2);
  const r = mkCanvas(1024, 512), rg = r.getContext('2d'); rg.drawImage(c, 0, 0, 1024, 512);
  const id = rg.getImageData(0, 0, 1024, 512);
  for (let q = 0; q < id.data.length; q += 4) { const v = 150 - (id.data[q] - 40) * 1.8; id.data[q] = id.data[q + 1] = id.data[q + 2] = Math.max(90, Math.min(235, v)); }
  rg.putImageData(id, 0, 0);
  return { map: c, normal, rough: r };
}

// small tiling surface maps: frosted plastic, hairline scratches, disc grooves, paper fibre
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

export function bakeAll(level) { return { wood: bakeWood(level), surf: bakeSurfaces() }; }

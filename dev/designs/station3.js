// v3 station: the v2 modules and layout with the classic solar arrays kept from the game
import { C, rgba, mix, shade, lw, detail, cylH, sphere, block, truss, radiator, solarArray, port, navLight, windows, stencil, stripe, ring, ringBand, pipe, mark, style, time, tug, vapor } from '../kit.js';
import { drawModule2, MOD2, stationLayout2 } from './craft.js';
function drawStation3_(ctx, mods, k, t) {
  const L = stationLayout2(mods), ty = -6.2, tl = L.left - 3 - Math.ceil(L.wings / 2) * 3.4, tr = L.right + 3 + Math.floor(L.wings / 2) * 3.4;
  const spin = t * 0.15;
  // the gravity ring: a band with depth (the Ark's ring language), spokes to the core, turning slowly
  const spinR = t * 0.12;
  if (L.ring) { ringBand(ctx, 0, 0, 3.4, 12, 1.5, k, spinR, false); for (let q = 0; q < 4; q++) { const a = spinR + q * Math.PI / 2; if (Math.cos(a) >= 0) continue; truss(ctx, 0, 0, Math.cos(a) * 3.3, Math.sin(a) * 11.6, 0.5, k, shade(C.steel, 0.6)); } }
  // the truss with the pylon down to the core, radiators hanging below it, solar wing pairs at its ends
  pipe(ctx, 0, ty, 0, -MOD2.core.D / 2, k, 0.4, C.steelD);
  truss(ctx, tl, ty, tr, ty, 1.1, k, C.steel);
  const nr = Math.min(3, 1 + Math.floor(mods.length / 3));
  for (let q = 0; q < nr; q++) for (const s of [-1, 1]) radiator(ctx, s * (MOD2.core.L / 2 + 1.2 + q * 2.2) - 0.8, ty - 4.6, 1.6, 4, k, { root: 'bottom' });
  for (let i = 0; i < L.wings; i++) {
    const s = i % 2 ? -1 : 1, n = Math.floor(i / 2), x = s > 0 ? tr - 1.4 - n * 3.4 : tl + 1.4 + n * 3.4;
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 0.5) * k, (ty - 0.6) * k, 1 * k, 1.2 * k);
    solarArray(ctx, x, ty - 0.6, 10, 1.5, k, -1); solarArray(ctx, x, ty + 0.6, 10, 1.5, k, 1);
  }
  // Canadarm walking the truss
  { const ax = Math.sin(t * 0.05) * (L.right - L.left) * 0.3, a1 = -0.9 + Math.sin(t * 0.13) * 0.3, a2 = 1.8 + Math.sin(t * 0.17) * 0.3;
    const x0 = ax, y0 = ty + 0.6, x1 = x0 + Math.cos(a1) * 3.6, y1 = y0 - Math.sin(a1) * 3.6, x2 = x1 + Math.cos(a1 + a2) * 3.2, y2 = y1 - Math.sin(a1 + a2) * 3.2;
    ctx.strokeStyle = rgba(shade(C.bone, 1.02)); ctx.lineWidth = lw(k, 0.25); ctx.beginPath(); ctx.moveTo(x0 * k, y0 * k); ctx.lineTo(x1 * k, y1 * k); ctx.lineTo(x2 * k, y2 * k); ctx.stroke();
    ctx.fillStyle = rgba(C.graphite); for (const [x, y] of [[x0, y0], [x1, y1], [x2, y2]]) ctx.fillRect((x - 0.2) * k, (y - 0.2) * k, 0.4 * k, 0.4 * k); }
  // the modules
  L.mods.forEach((p, i) => { ctx.save(); ctx.translate(p.x * k, p.y * k); ctx.rotate(p.rot); drawModule2(ctx, p.m, k, t, i + 1); ctx.restore(); });
  if (L.ring) { for (let q = 0; q < 4; q++) { const a = spinR + q * Math.PI / 2; if (Math.cos(a) < 0) continue; truss(ctx, 0, 0, Math.cos(a) * 3.3, Math.sin(a) * 11.6, 0.5, k, C.steel); } ringBand(ctx, 0, 0, 3.4, 12, 1.5, k, spinR, true); }
  // the crew capsule at the forward port once the station has grown
  if (mods.length >= 2) {
    const cx = L.right + 0.3;
    port(ctx, cx - 0.3, 0, k, 0, 1.2);
    ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.moveTo((cx + 0.6) * k, -0.8 * k); ctx.lineTo((cx + 2.4) * k, -1.5 * k); ctx.lineTo((cx + 2.4) * k, 1.5 * k); ctx.lineTo((cx + 0.6) * k, 0.8 * k); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.moveTo((cx + 0.6) * k, 0.2 * k); ctx.lineTo((cx + 2.4) * k, 0.4 * k); ctx.lineTo((cx + 2.4) * k, 1.5 * k); ctx.lineTo((cx + 0.6) * k, 0.8 * k); ctx.fill();
    cylH(ctx, cx + 2.4, 0, 2.2, 3, C.bone, k, { end: 'right' });
    ctx.fillStyle = rgba(C.cell); ctx.fillRect((cx + 2.6) * k, -1.5 * k, 1.8 * k, 0.8 * k);
    stripe(ctx, cx + 2.4, 0.9, 2.2, 0.1, k);
  }
  navLight(ctx, tl - 0.4, ty, k, 'red', t, 0); navLight(ctx, tr + 0.4, ty, k, 'green', t, 1); navLight(ctx, 0, ty - 0.8, k, 'strobe', t, 0.5);
}
export { stationExtent2 as stationExtent3 } from './craft.js';

// v8: traffic and moving parts around it
export function drawStation3(ctx, mods, k, t) {
  drawStation3_(ctx, mods, k, t);
  if (style() >= 8) { const T = time(); const a = T * 0.07; tug(ctx, Math.cos(a) * 26, -14 + Math.sin(a) * 6, k, Math.sin(a) * 0.3, 0.9); const b = T * 0.05 + 2; tug(ctx, Math.cos(b) * 34, 12 + Math.sin(b * 1.3) * 5, k, -0.2, 0.8); }
}

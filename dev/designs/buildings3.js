// v3 buildings: the three that went backwards in v2 (solar farm, storage yard, launch complex), redone closer to what
// worked in the game's own versions but with the v2 detail language. Everything else keeps its v2 design.
import { C, rgba, mix, shade, lw, detail, cylH, cylV, sphere, block, truss, dish, navLight, windows, stencil, stripe, pipe, cable, hash, night, bell, hazard } from '../kit.js';
import { drawBuilding2, horton, life } from './buildings.js';
import { style } from '../kit.js';
import * as LA from '../../js/launchers.js';
import { mark } from '../kit.js';

function apron(ctx, x0, x1, k) { const g = ctx.createLinearGradient(0, 0, 0, 1.6 * k); g.addColorStop(0, rgba(mix(C.concrete, [255, 255, 255], 0.08))); g.addColorStop(1, rgba(shade(C.concrete, 0.55))); ctx.fillStyle = g; ctx.fillRect(x0 * k, 0, (x1 - x0) * k, 1.6 * k); }
function lamp(ctx, x, h, k) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 0.12) * k, -h * k, 0.24 * k, h * k); ctx.fillRect((x - 0.9) * k, -h * k, 1.1 * k, 0.25 * k); ctx.fillStyle = night() > 0.3 ? rgba(C.warm) : rgba([200, 200, 196]); ctx.fillRect((x - 0.8) * k, (-h + 0.25) * k, 0.7 * k, 0.15 * k); }
const V3 = {};
export function drawBuilding3(ctx, type, L, k, t, o = {}) { if (!V3[type]) return drawBuilding2(ctx, type, L, k, t, o); V3[type](ctx, L, k, t, o); if (style() >= 8) life(ctx, type, L, k, t); }
export const V3_TYPES = ['solar', 'store', 'complex'];

// ---------------------------------------------------------------- Solar farm: fixed-tilt tables standing on the ground
V3.solar = (ctx, L, k, t) => {
  ctx.fillStyle = rgba([66, 72, 60]); ctx.fillRect(-32 * k, 0, 64 * k, 0.7 * k);
  const n = Math.min(4, 1 + Math.floor(L / 6));
  // each table: a tilted panel bank on a front post and a taller rear post, both planted in the ground
  const table = (x, w, sc) => {
    const hf = 0.8 * sc, hr = 3.6 * sc, d = 2.6 * sc;
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x + 0.3) * k, -hf * k, 0.25 * sc * k, hf * k); ctx.fillRect((x + w - 0.55) * k, -hf * k, 0.25 * sc * k, hf * k);
    ctx.fillStyle = rgba(shade(C.steelD, 0.8)); ctx.fillRect((x + 0.3) * k, -hr * k, 0.25 * sc * k, (hr - hf) * k);
    const g = ctx.createLinearGradient(0, -hr * k, 0, -hf * k); g.addColorStop(0, rgba(mix(C.cell, [100, 122, 176], 0.5))); g.addColorStop(1, rgba(shade(C.cell, 0.8)));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x * k, -hf * k); ctx.lineTo((x + w) * k, -hf * k); ctx.lineTo((x + w) * k, -hr * k); ctx.lineTo(x * k, -hr * k); ctx.closePath(); ctx.fill();
    if (detail(k) > 0.05) { ctx.fillStyle = 'rgba(170,190,230,0.22)'; for (let i = 1; i < w / 1.1; i++) ctx.fillRect((x + i * 1.1) * k, -hr * k, lw(k, 0.04), (hr - hf) * k); ctx.fillRect(x * k, -(hr + hf) / 2 * k, w * k, lw(k, 0.04)); }
    ctx.fillStyle = 'rgba(225,232,245,0.4)'; ctx.fillRect(x * k, -hr * k, w * k, lw(k, 0.08));
    ctx.fillStyle = rgba(shade(C.steel, 0.95)); ctx.fillRect(x * k, -hf * k, w * k, lw(k, 0.1));
  };
  for (let r = n - 1; r >= 0; r--) { const sc = 1 - r * 0.12, y = -r * 2.6; ctx.save(); ctx.translate(0, y * k); for (let x = -30 + r * 2; x < 16 - r * 2; x += 11.5 * sc) table(x, 10.5 * sc, sc); ctx.restore(); }
  block(ctx, 19, -4.5, 6, 4.5, C.graphite, k); for (let i = 0; i < 3; i++) { ctx.fillStyle = rgba([150, 120, 90]); ctx.fillRect((20 + i * 1.8) * k, -6 * k, 0.4 * k, 1.5 * k); }
  truss(ctx, 28, 0, 28, -16, 1.4, k, C.steelD); ctx.fillStyle = rgba(C.steelD); ctx.fillRect(25.5 * k, -15 * k, 5 * k, 0.35 * k); ctx.fillRect(26 * k, -12 * k, 4 * k, 0.3 * k);
  cable(ctx, 25.5, -15, 34, -14, k, 0.6, [80, 84, 90], 0.04);
  if (L >= 10) { block(ctx, 19, -8.5, 6, 3.8, C.bone, k); stripe(ctx, 19, -7.6, 6, 0.18, k); stencil(ctx, 'BATTERY', 22, -6.3, k, 0.8, [80, 80, 80], 0.75, 'center'); }
};

// ---------------------------------------------------------------- Storage Yard: warehouse, a row of tall silos on a catwalk, containers
V3.store = (ctx, L, k, t) => {
  apron(ctx, -32, 32, k);
  // warehouse: sawtooth roof, roll-up doors, a loading dock
  const wx = -31, ww = 17, wh = 9;
  ctx.fillStyle = rgba(mix(C.graphite, C.bone, 0.42)); ctx.fillRect(wx * k, -wh * k, ww * k, wh * k);
  ctx.fillStyle = rgba(mix(C.graphite, C.bone, 0.3)); ctx.beginPath(); ctx.moveTo(wx * k, -wh * k); for (let i = 0; i < 4; i++) { const x = wx + i * ww / 4; ctx.lineTo((x + ww / 4 * 0.75) * k, (-wh - 2) * k); ctx.lineTo((x + ww / 4) * k, -wh * k); } ctx.closePath(); ctx.fill();
  for (let i = 0; i < 4; i++) { ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.6) : rgba(C.glass); ctx.fillRect((wx + i * ww / 4 + ww / 4 * 0.78) * k, (-wh - 1.7) * k, 0.4 * k, 1.5 * k); }
  for (let i = 0; i < 3; i++) { const dx = wx + 1.5 + i * 5.2; ctx.fillStyle = rgba(shade(C.steel, 0.82)); ctx.fillRect(dx * k, -5.5 * k, 4 * k, 5.5 * k); ctx.fillStyle = 'rgba(0,0,0,0.22)'; for (let y = 0.55; y < 5.5; y += 0.55) ctx.fillRect(dx * k, -y * k, 4 * k, lw(k, 0.05)); }
  stripe(ctx, wx, -wh + 0.8, ww, 0.3, k); stencil(ctx, 'STORES', wx + ww / 2, -wh + 2.2, k, 1.1, [70, 70, 70], 0.8, 'center');
  // silos: tall, off-white, domed, joined by a catwalk at the top with a stair tower; more and taller with level
  const ns = Math.min(4, 1 + Math.floor(L / 3)), sh = 13 + Math.min(12, L * 0.7), d = 5;
  const sx0 = -10;
  for (let i = 0; i < ns; i++) { const x = sx0 + i * 6; cylV(ctx, x, 0, d, sh, C.bone, k, { seg: sh / 4, dome: 0.3 }); ctx.fillStyle = rgba(i % 2 ? C.fuel : C.steel, 0.85); ctx.fillRect((x - d / 2) * k, (-sh * 0.78) * k, d * k, lw(k, 0.4)); stencil(ctx, `T-${i + 1}`, x, -sh * 0.5, k, 0.9, [90, 90, 90], 0.75, 'center'); }
  if (ns > 1) { truss(ctx, sx0, -sh - 0.8, sx0 + (ns - 1) * 6, -sh - 0.8, 0.8, k, C.steelD); }
  truss(ctx, sx0 - 3.6, 0, sx0 - 3.6, -sh - 0.8, 1, k, C.steelD);
  // container stacks from level 5, a big sphere from level 20
  if (L >= 5) for (let i = 0; i < Math.min(8, L - 3); i++) { const c = i % 3, r = Math.floor(i / 3); block(ctx, 16 + c * 4.6, -2.6 - r * 2.6, 4.4, 2.6, [[118, 84, 62], [72, 92, 112], [156, 146, 126]][(i * 2 + r) % 3], k); }
  if (L >= 20) horton(ctx, 27, 4.2, k, t);
  lamp(ctx, 14, 8, k);
  if (style() >= 9) {
    // silo detail: stairs wrapping each one, a level gauge, a label, a pipe rack along the foot with valves, fire
    // hydrants; the warehouse dock lit; container corrugation and door bars
    for (let i = 0; i < ns; i++) { const x = sx0 + i * 6;
      ctx.strokeStyle = 'rgba(70,74,80,0.5)'; ctx.lineWidth = lw(k, 0.08); ctx.beginPath(); for (let y = -0.5; y > -sh + 1; y -= 2.6) { ctx.moveTo((x - d / 2) * k, y * k); ctx.lineTo((x + d / 2) * k, (y - 1.3) * k); } ctx.stroke();
      const lv = 0.35 + 0.4 * Math.abs(Math.sin(i * 1.9 + 0.7)); ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x + d * 0.36) * k, -sh * 0.7 * k, 0.2 * k, sh * 0.6 * k);
      ctx.fillStyle = rgba(i % 2 ? C.fuel : C.steel); ctx.fillRect((x + d * 0.36) * k, -sh * (0.1 + 0.6 * lv) * k, 0.2 * k, sh * 0.6 * lv * k);
      stencil(ctx, `S-${i + 1}`, x - 0.4, -sh * 0.5, k, 0.7, [80, 80, 80], 0.8, 'center'); }
    pipe(ctx, sx0 - 3, -1.6, sx0 + (ns - 1) * 6 + 3, -1.6, k, 0.2, C.steel); ctx.fillStyle = rgba(C.orange); for (let i = 0; i < ns; i++) ctx.fillRect((sx0 + i * 6 - 0.3) * k, -1.95 * k, 0.6 * k, 0.5 * k);
    for (const x of [sx0 - 2.4, sx0 + (ns - 1) * 6 + 3.4]) { ctx.fillStyle = '#b23a2e'; ctx.fillRect((x - 0.12) * k, -1.3 * k, 0.24 * k, 1.3 * k); ctx.fillRect((x - 0.12) * k, -1.3 * k, 0.7 * k, 0.2 * k); }
    ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.9) : 'rgba(255,214,160,0.3)'; ctx.fillRect(wx * k, -5.8 * k, 16 * k, lw(k, 0.2));
    if (L >= 5) for (let i = 0; i < Math.min(8, L - 3); i++) { const c = i % 3, r = Math.floor(i / 3), bx = 16 + c * 4.6, by = -2.6 - r * 2.6; ctx.fillStyle = 'rgba(0,0,0,0.16)'; for (let q = 0.4; q < 4.4; q += 0.4) ctx.fillRect((bx + q) * k, by * k, lw(k, 0.04), 2.6 * k); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect((bx + 3.9) * k, (by + 0.3) * k, lw(k, 0.08), 2 * k); }
  }
};

// ---------------------------------------------------------------- Launch Complex: stubby reusable lifters on scorched pads, a blockhouse
V3.complex = (ctx, L, k, t) => {
  // the original lifters (the program's freighter, the ships you loved) on scorched pads, the original blockhouse with
  // its window band, stripe and lattice mast, the propellant spheres; v3 apron and pads underneath
  apron(ctx, -32, 32, k);
  const pads = L ? [[0], [-14, 14], [-19, 0, 19], [-21, -7, 7, 21]][Math.min(4, L) - 1] : [];
  if (!L) {
    ctx.strokeStyle = rgba(C.orange, 0.5); ctx.setLineDash([lw(k, 1), lw(k, 1)]); ctx.lineWidth = lw(k, 0.2); for (const x of [-14, 14]) { ctx.beginPath(); ctx.ellipse(x * k, -0.3 * k, 6 * k, 0.8 * k, 0, 0, Math.PI * 2); ctx.stroke(); } ctx.setLineDash([]);
    for (const x of [-24, -5, 5, 24]) { ctx.fillStyle = rgba(C.fuel); ctx.fillRect(x * k, -4 * k, 0.5 * k, 4 * k); ctx.fillStyle = rgba(C.orange); ctx.fillRect(x * k, -4 * k, 1.3 * k, 0.9 * k); }
    block(ctx, -6.5, -11.5, 13, 5.5, C.graphite, k); ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-0.4 * k, -6 * k, 0.8 * k, 6 * k); ctx.fillStyle = rgba(C.orange); ctx.fillRect(-6.5 * k, -11.5 * k, 13 * k, 0.6 * k);
    mark(ctx, -3.5, -8.7, 2, k); stencil(ctx, 'LAUNCH COMPLEX', 1.2, -8.7, k, 0.9, [200, 196, 186], 0.85, 'center');
    return;
  }
  // propellant spheres behind the pads on the left
  horton(ctx, -28, 2.6, k, t);
  // the blockhouse on the right: a low concrete bunker, dark window slot with lit panes, the stripe along its roof,
  // the program mark, a lattice mast with a beacon
  const bx = 22.5, bw = 9.5, bh = 5.6;
  block(ctx, bx, -bh, bw, bh, mix(C.graphite, C.concrete, 0.25), k);
  ctx.fillStyle = '#14181e'; ctx.fillRect((bx + 1.4) * k, -3.9 * k, (bw - 2.8) * k, 1.3 * k);
  for (let x = bx + 1.8; x < bx + bw - 1.6; x += 1.6) { ctx.fillStyle = night() > 0.3 ? 'rgba(255,214,160,0.85)' : 'rgba(170,190,210,0.35)'; ctx.fillRect(x * k, -3.7 * k, 0.9 * k, 0.9 * k); }
  ctx.fillStyle = rgba(C.orange); ctx.fillRect(bx * k, -bh * k, bw * k, Math.max(1, 0.5 * k));
  mark(ctx, bx + 1.6, -1.6, 1.4, k); stencil(ctx, 'GF-LC1', bx + 2.8, -1.6, k, 0.75, [190, 186, 176], 0.85, 'left');
  truss(ctx, bx + bw - 1.4, -bh, bx + bw - 1.4, -bh - 17, 1.6, k, C.steelD); navLight(ctx, bx + bw - 1.4, -bh - 17.6, k, 'red', t, 0.4);
  // the pads and their lifters
  const fk = 15.5 / LA.freighterHeight() * k;
  for (const x of pads) {
    ctx.fillStyle = rgba(shade(C.concrete, 1.06)); ctx.beginPath(); ctx.ellipse(x * k, -0.25 * k, 6 * k, 1 * k, 0, 0, Math.PI * 2); ctx.fill();
    const sg = ctx.createRadialGradient(x * k, -0.25 * k, 0, x * k, -0.25 * k, 4 * k); sg.addColorStop(0, 'rgba(20,18,16,0.55)'); sg.addColorStop(1, 'rgba(20,18,16,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(x * k, -0.25 * k, 4.5 * k, 0.75 * k, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(240,106,44,0.6)'; ctx.lineWidth = lw(k, 0.14); ctx.beginPath(); ctx.ellipse(x * k, -0.3 * k, 3.6 * k, 0.6 * k, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.save(); ctx.translate(x * k, -0.5 * k); LA.drawFreighter(ctx, fk, { legs: 1, throttle: 0, time: t, night: night() > 0.3 }); ctx.restore();
  }
};
// a squat reusable lifter: a fat bone body with the stripe, a carbon top with grid fins, a ring of engines, four
// splayed carbon legs with pads
function lifter3(ctx, x, k, t) {
  const D = 4.6, H = 15;
  for (const s of [-1, 1]) for (const f of [1, 0.55]) { ctx.strokeStyle = rgba(f < 1 ? shade(C.carbon, 0.8) : C.carbon); ctx.lineWidth = lw(k, 0.26); ctx.beginPath(); ctx.moveTo((x + s * D / 2 * f) * k, -3.4 * k); ctx.lineTo((x + s * (D / 2 + 2.4) * f) * k, -0.3 * k); ctx.stroke();
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x + s * (D / 2 + 2.4) * f - 0.45) * k, -0.4 * k, 0.9 * k, 0.25 * k); }
  for (const dx of [-0.95, 0, 0.95]) bell(ctx, x + dx, -1.9, 0.35, 0.8, 1.1, k);
  ctx.fillStyle = rgba(C.carbon); ctx.fillRect((x - D / 2) * k, -2.3 * k, D * k, 0.4 * k);
  cylV(ctx, x, -2.3, D, H - 4.6, C.bone, k, { seg: 2.2 });
  stripe(ctx, x - D / 2, -H * 0.58, D, 0.22, k);
  cylV(ctx, x, -(H - 2.3), D, 1.6, C.carbon, k, {});
  ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.moveTo((x - D / 2) * k, -(H - 0.7) * k); ctx.quadraticCurveTo((x - D / 2) * k, -(H + 0.8) * k, x * k, -(H + 0.9) * k); ctx.quadraticCurveTo((x + D / 2) * k, -(H + 0.8) * k, (x + D / 2) * k, -(H - 0.7) * k); ctx.fill();
  for (const s of [-1, 1]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x + s * (D / 2 + 0.55) - 0.45) * k, -(H - 1.9) * k, 0.9 * k, 1.1 * k); }
  stencil(ctx, 'GF', x - 0.6, -H * 0.4, k, 0.9, [80, 80, 80], 0.8, 'center', true);
  navLight(ctx, x, -(H + 1.1), k, 'strobe', t, x * 0.1);
}

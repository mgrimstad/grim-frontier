// v3 colonies: flat again (modules standing on the surface, like the game's own), with the v2 module shapes refined.
// Modules sit on short legs or skids, joined by ground-level pressurised tunnels; a landing pad with a lander beside;
// the world shows in the ground, a low far ridge and (on Rubra) a dusty sky glow.
import { C, rgba, mix, shade, lw, detail, cylH, cylV, sphere, block, truss, radiator, dish, navLight, windows, stencil, stripe, pipe, hash, night, bell, mark } from '../kit.js';
import { WORLD2 } from './colony.js';

const W = { hub: 15, hab: 12, mine: 13, ice: 11, lab: 10, he3: 13, farm: 15, solar: 14 };
export function colonyLayout3(mods) { let x = 0; const out = mods.map(m => { const w = W[m] || 11, p = { m, x: x + w / 2, w }; x += w + 3.5; return p; }); return { mods: out, width: x - 3.5 + 22 }; }
export function drawColony3(ctx, mods, k, t, world = 'selene') {
  const Wd = WORLD2[world] || WORLD2.selene, L = colonyLayout3(mods), x0 = -L.width / 2;
  // a low far ridge, faded toward the sky
  ctx.fillStyle = rgba(mix(Wd.berm, [40, 44, 52], 0.55), 0.55); ctx.beginPath(); ctx.moveTo((x0 - 40) * k, 0);
  for (let x = x0 - 40; x <= x0 + L.width + 40; x += 4) ctx.lineTo(x * k, (-3 - Math.sin(x * 0.05 + 1) * 2.4 - Math.sin(x * 0.13) * 1.1) * k);
  ctx.lineTo((x0 + L.width + 40) * k, 0); ctx.closePath(); ctx.fill();
  // the flat ground with a lit lip, faint strata and scattered rocks
  const g = ctx.createLinearGradient(0, 0, 0, 7 * k); g.addColorStop(0, rgba(shade(Wd.ground, 1.12))); g.addColorStop(0.15, rgba(Wd.ground)); g.addColorStop(1, rgba(shade(Wd.ground, 0.55)));
  ctx.fillStyle = g; ctx.fillRect((x0 - 40) * k, 0, (L.width + 80) * k, 7 * k);
  ctx.fillStyle = rgba(shade(Wd.dust, 1.05), 0.6); ctx.fillRect((x0 - 40) * k, 0, (L.width + 80) * k, lw(k, 0.15));
  if (detail(k) > 0.05) for (let i = 0; i < 46; i++) { const rx = x0 - 36 + hash(i * 3 + 1) * (L.width + 72), rs = 0.25 + hash(i * 7) * 0.8; ctx.fillStyle = rgba(shade(Wd.berm, 0.65 + hash(i) * 0.45)); ctx.beginPath(); ctx.ellipse(rx * k, 0.05 * k, rs * k, rs * 0.45 * k, 0, Math.PI, 0); ctx.fill(); }
  // tunnels between neighbouring pressurised modules
  L.mods.forEach((p, i) => { if (!i) return; const a = L.mods[i - 1]; const xa = x0 + a.x + a.w / 2 - 0.5, xb = x0 + p.x - p.w / 2 + 0.5; cylH(ctx, xa, -1.1, xb - xa, 1.8, shade(C.bone, 0.88), k, {}); ctx.fillStyle = rgba(C.graphite); for (const xx of [xa, xb - 0.25]) ctx.fillRect(xx * k, -2.05 * k, 0.25 * k, 1.9 * k); });
  L.mods.forEach((p, i) => { ctx.save(); ctx.translate((x0 + p.x) * k, 0); (CM3[p.m] || CM3.lab)(ctx, p.w, k, t, Wd, i, world); ctx.restore(); });
  // the landing pad and a lander at the far end
  const px = x0 + L.width - 10;
  ctx.fillStyle = rgba(mix(C.concrete, Wd.ground, 0.4)); ctx.beginPath(); ctx.ellipse(px * k, 0, 8 * k, 0.9 * k, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(240,240,236,0.45)'; ctx.lineWidth = lw(k, 0.12); ctx.beginPath(); ctx.ellipse(px * k, 0, 6 * k, 0.68 * k, 0, 0, Math.PI * 2); ctx.stroke();
  lander(ctx, px, k, t);
}
function skids(ctx, w, k) { ctx.fillStyle = rgba(C.steelD); for (const s of [-1, 1]) { ctx.fillRect((s * w * 0.32 - 0.25) * k, -1.1 * k, 0.5 * k, 1.1 * k); ctx.fillRect((s * w * 0.32 - 0.8) * k, -0.2 * k, 1.6 * k, 0.2 * k); } }
const CM3 = {
  hub(ctx, w, k, t, Wd, i, world) {
    skids(ctx, w, k);
    cylV(ctx, 0, -1, w * 0.78, 5.2, C.bone, k, { dome: 0.5, seg: 1.7 });
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-w * 0.39 * k, -1.4 * k, w * 0.78 * k, 0.4 * k);
    stripe(ctx, -w * 0.39, -3.8, w * 0.78, 0.25, k);
    windows(ctx, -w * 0.26, -5.2, 5, 1.6, k, 0.8, 0.5, 5);
    block(ctx, w * 0.36, -3.4, 2.4, 2.4, shade(C.bone, 0.9), k); ctx.fillStyle = rgba(C.glass); ctx.fillRect((w * 0.36 + 0.6) * k, -3 * k, 1.1 * k, 1.5 * k);
    truss(ctx, -w * 0.28, -7.4, -w * 0.28, -15.5, 0.55, k, C.steelD); dish(ctx, -w * 0.28 + 0.4, -14.5, 1.5, k, -0.7);
    navLight(ctx, -w * 0.28, -16, k, 'red', t, i);
    mark(ctx, -w * 0.3, -2.6, 0.9, k); stencil(ctx, { selene: 'SELENE BASE', rubra: 'RUBRA COLONY', ignis: 'IGNIS FOUNDRY' }[world] || 'BASE', 0.4, -2.6, k, 0.65, [70, 70, 70], 0.8, 'center');
  },
  hab(ctx, w, k, t, Wd, i) {
    // a horizontal pressure hull on cradles, end domes, a band of windows, a radiator on the roof
    for (const s of [-1, 1]) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((s * w * 0.3 - 0.9) * k, -1.3 * k, 1.8 * k, 1.3 * k); }
    cylH(ctx, -w / 2 + 1.2, -3.4, w - 2.4, 4.6, C.bone, k, { seg: (w - 2.4) / 4, stringers: true });
    for (const s of [-1, 1]) { ctx.fillStyle = rgba(shade(C.bone, 0.82)); ctx.beginPath(); ctx.ellipse(s * (w / 2 - 1.2) * k, -3.4 * k, 1.2 * k, 2.3 * k, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5); ctx.fill(); }
    windows(ctx, -w * 0.32, -4.1, 6, (w * 0.64) / 6, k, 0.55, 0.45, 9 + i);
    radiator(ctx, -1.5, -7.6, 3, 1.9, k, { root: 'top' });
  },
  mine(ctx, w, k, t, Wd, i) {
    // a drill rig over its hole, a hopper with a spoil heap, a conveyor to the ore processor
    truss(ctx, -w * 0.32, 0, -w * 0.32, -9, 0.65, k, C.steelD); ctx.fillStyle = rgba(C.steelD); ctx.fillRect((-w * 0.32 - 1.2) * k, -9.4 * k, 2.4 * k, 0.45 * k);
    const ph = (t * 0.7) % 1; ctx.fillStyle = rgba(C.graphite); ctx.fillRect((-w * 0.32 - 0.15) * k, (-8 + ph * 2) * k, 0.3 * k, 8 * k);
    ctx.fillStyle = rgba(shade(Wd.dust, 0.9)); ctx.beginPath(); ctx.moveTo((-w * 0.1 - 2.6) * k, 0); ctx.quadraticCurveTo(-w * 0.1 * k, -3.4 * k, (-w * 0.1 + 2.6) * k, 0); ctx.fill();
    truss(ctx, -w * 0.05, -0.8, w * 0.22, -5.4, 0.55, k, C.steelD);
    block(ctx, w * 0.15, -6.6, 4.6, 6.6, mix(C.graphite, C.steel, 0.25), k); stripe(ctx, w * 0.15, -5.9, 4.6, 0.2, k); windows(ctx, w * 0.15 + 0.6, -4.4, 2, 1.6, k, 0.7, 0.5, i);
  },
  ice(ctx, w, k, t, Wd, i) {
    truss(ctx, -w * 0.3, 0, -w * 0.3, -8, 0.6, k, C.steelD); ctx.fillStyle = rgba(C.steelD); ctx.fillRect((-w * 0.3 - 1) * k, -8.4 * k, 2 * k, 0.4 * k);
    skids(ctx, 6, k);
    cylV(ctx, w * 0.12, -1, 3.4, 4.8, mix(C.steel, C.bone, 0.35), k, { dome: 0.45 });
    ctx.fillStyle = rgba(C.fuel, 0.85); ctx.fillRect((w * 0.12 - 1.7) * k, -3.6 * k, 3.4 * k, lw(k, 0.3));
    radiator(ctx, w * 0.3, -6, 2.4, 4.6, k);
    pipe(ctx, -w * 0.3, -1, w * 0.12 - 1.7, -1.4, k, 0.22, C.steel);
  },
  lab(ctx, w, k, t, Wd, i) {
    skids(ctx, w, k);
    cylH(ctx, -w / 2 + 0.8, -3, w - 1.6, 3.8, C.bone, k, { seg: 2.2, end: 'both' });
    ctx.fillStyle = rgba(C.sci, 0.9); ctx.fillRect((-w / 2 + 1) * k, -1.75 * k, (w - 2) * k, lw(k, 0.22));
    windows(ctx, -w * 0.3, -3.6, 3, 1.4, k, 0.65, 0.45, i);
    pipe(ctx, w * 0.25, -4.9, w * 0.25, -6, k, 0.14, C.steel); dish(ctx, w * 0.25, -6.8, 1.3, k, -0.9);
    truss(ctx, -w * 0.32, -4.9, -w * 0.32, -9, 0.35, k, C.steel);
  },
  he3(ctx, w, k, t, Wd, i) {
    const u = (Math.sin(t * 0.15 + i) + 1) / 2, cx = -w * 0.2 + u * 2;
    block(ctx, cx - 3.6, -4, 7.2, 3, mix(C.graphite, C.steel, 0.3), k);
    ctx.fillStyle = '#1b1b1b'; ctx.fillRect((cx - 3.6) * k, -1 * k, 7.2 * k, 1 * k);
    if (detail(k) > 0.2) { ctx.fillStyle = 'rgba(255,255,255,0.08)'; for (let x = cx - 3.3; x < cx + 3.6; x += 0.7) ctx.fillRect(x * k, -1 * k, lw(k, 0.1), 1 * k); }
    truss(ctx, cx - 3.6, -2.6, cx - 6, -0.2, 0.7, k, C.hazard);
    for (const dx of [w * 0.26, w * 0.42]) { sphere(ctx, dx, -1.9, 1.8, mix(C.silver, C.bone, 0.3), k); ctx.fillStyle = rgba(C.he3, 0.9); ctx.fillRect((dx - 1.8) * k, -2 * k, 3.6 * k, lw(k, 0.28)); }
  },
  farm(ctx, w, k, t, Wd, i) {
    const h = 4.2;
    ctx.fillStyle = night() > 0.3 ? 'rgba(186,222,150,0.55)' : 'rgba(172,192,184,0.55)'; ctx.beginPath(); ctx.moveTo(-w / 2 * k, 0); ctx.quadraticCurveTo(-w / 2 * k, -h * 1.3 * k, 0, -h * 1.3 * k); ctx.quadraticCurveTo(w / 2 * k, -h * 1.3 * k, w / 2 * k, 0); ctx.fill();
    ctx.fillStyle = rgba([72, 112, 62], 0.9); for (let x = -w / 2 + 1; x < w / 2 - 1; x += 1.2) { ctx.beginPath(); ctx.ellipse(x * k, -0.55 * k, 0.5 * k, 0.6 * k, 0, Math.PI, 0); ctx.fill(); }
    ctx.strokeStyle = rgba(C.bone, 0.85); ctx.lineWidth = lw(k, 0.12); for (let x = -w / 2 + 2; x < w / 2; x += 2.2) { ctx.beginPath(); ctx.moveTo(x * k, 0); ctx.lineTo(x * k, -h * 1.25 * Math.sqrt(Math.max(0, 1 - Math.pow(x / (w / 2), 2))) * k); ctx.stroke(); }
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-w / 2 * k, -0.4 * k, w * k, 0.4 * k);
  },
  solar(ctx, w, k, t, Wd, i) {
    for (let x = -w / 2 + 0.5; x < w / 2 - 1; x += 3.4) {
      ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x + 0.3) * k, -0.5 * k, 0.2 * k, 0.5 * k); ctx.fillRect((x + 2.5) * k, -1.8 * k, 0.2 * k, 1.8 * k);
      ctx.fillStyle = rgba(mix(C.cell, [96, 118, 170], 0.4)); ctx.beginPath(); ctx.moveTo(x * k, -0.5 * k); ctx.lineTo((x + 3) * k, -0.5 * k); ctx.lineTo((x + 3) * k, -1.8 * k); ctx.lineTo(x * k, -1.8 * k); ctx.fill();
      ctx.fillStyle = 'rgba(225,232,245,0.35)'; ctx.fillRect(x * k, -1.8 * k, 3 * k, lw(k, 0.06));
    }
    truss(ctx, w / 2 - 0.8, 0, w / 2 - 0.8, -6, 0.5, k, C.steelD);
  },
};
function lander(ctx, x, k, t) {
  const D = 3.4;
  for (const s of [-1, 1]) { ctx.strokeStyle = rgba(C.carbon); ctx.lineWidth = lw(k, 0.22); ctx.beginPath(); ctx.moveTo((x + s * D / 2) * k, -3 * k); ctx.lineTo((x + s * (D / 2 + 2)) * k, 0); ctx.stroke(); ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x + s * (D / 2 + 2) - 0.4) * k, -0.15 * k, 0.8 * k, 0.15 * k); }
  bell(ctx, x, -2, 0.5, 1.2, 1.4, k);
  cylV(ctx, x, -2.3, D, 7, C.bone, k, { seg: 2.3 }); stripe(ctx, x - D / 2, -6.2, D, 0.2, k);
  ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.moveTo((x - D / 2) * k, -9.3 * k); ctx.quadraticCurveTo(x * k, -11 * k, (x + D / 2) * k, -9.3 * k); ctx.fill();
  navLight(ctx, x, -10.8, k, 'strobe', t, 0.3);
}

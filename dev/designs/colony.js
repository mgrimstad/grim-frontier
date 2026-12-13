// Proposed: surface colonies (Selene, Rubra, Ignis). One module set, dressed for each world.
// References: NASA/ESA lunar-base studies (regolith-bermed habitats, 3D-printed shells), The Martian's Hab and its
// greenhouse, Moon (2009)'s Sarang base, ice-mining and regolith-processing rovers. The language: every pressurised
// module is the program's bone composite, half buried under a berm of local regolith for radiation shielding; modules
// are joined by pressurised tunnels; industry is graphite steel with a resource band where it means something (amber
// fuel, sage He-3, science blue); the hub carries the stripe and the comms mast. Each world tints the berms and ground.
import { C, rgba, mix, shade, lw, detail, cylH, cylV, sphere, block, truss, radiator, dish, port, navLight, windows, stencil, stripe, pipe, cable, greeble, hash, night, bell } from '../kit.js';

export const WORLD2 = {
  selene: { ground: [92, 92, 90], berm: [116, 114, 110], dust: [140, 138, 132], sky: null },
  rubra: { ground: [116, 70, 48], berm: [146, 92, 64], dust: [176, 116, 82], sky: [206, 140, 98] },
  ignis: { ground: [52, 46, 42], berm: [78, 66, 58], dust: [110, 92, 78], sky: null },
};
const W = { hub: 16, hab: 13, mine: 14, ice: 12, lab: 11, he3: 14, farm: 16, solar: 15 };
export function colonyLayout2(mods) { let x = 0; const out = mods.map(m => { const w = W[m] || 12, p = { m, x: x + w / 2, w }; x += w + 3; return p; }); return { mods: out, width: x - 3 }; }
export function drawColony2(ctx, mods, k, t, world = 'selene') {
  const Wd = WORLD2[world] || WORLD2.selene, L = colonyLayout2(mods), x0 = -L.width / 2;
  // ground: the surface with a darker topsoil band, scattered rocks, rover tracks
  const g = ctx.createLinearGradient(0, 0, 0, 6 * k); g.addColorStop(0, rgba(shade(Wd.ground, 1.1))); g.addColorStop(1, rgba(shade(Wd.ground, 0.6)));
  ctx.fillStyle = g; ctx.fillRect((x0 - 30) * k, 0, (L.width + 60) * k, 6 * k);
  if (detail(k) > 0.05) for (let i = 0; i < 40; i++) { const rx = x0 - 28 + hash(i * 3 + 1) * (L.width + 56), rs = 0.3 + hash(i * 7) * 0.9; ctx.fillStyle = rgba(shade(Wd.berm, 0.7 + hash(i) * 0.4)); ctx.beginPath(); ctx.ellipse(rx * k, 0, rs * k, rs * 0.5 * k, 0, Math.PI, 0); ctx.fill(); }
  // tunnels first (behind), then the modules
  L.mods.forEach((p, i) => { if (i) { const xa = x0 + L.mods[i - 1].x + L.mods[i - 1].w / 2 - 1, xb = x0 + p.x - p.w / 2 + 1; cylH(ctx, xa, -1.4, xb - xa, 2.2, shade(C.bone, 0.85), k, {}); berm(ctx, xa, xb, 1.3, Wd, k, i); } });
  L.mods.forEach((p, i) => { ctx.save(); ctx.translate((x0 + p.x) * k, 0); (CM[p.m] || CM.lab)(ctx, p.w, k, t, Wd, i, world); ctx.restore(); });
}
// a berm of regolith bags over the lower part of something between xa and xb, up to height h
function berm(ctx, xa, xb, h, Wd, k, seed) {
  const g = ctx.createLinearGradient(0, -h * k, 0, 0); g.addColorStop(0, rgba(shade(Wd.berm, 1.12))); g.addColorStop(1, rgba(shade(Wd.berm, 0.72)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo((xa - h * 0.6) * k, 0); ctx.quadraticCurveTo(xa * k, -h * 1.05 * k, (xa + h * 0.4) * k, -h * k); ctx.lineTo((xb - h * 0.4) * k, -h * k); ctx.quadraticCurveTo(xb * k, -h * 1.05 * k, (xb + h * 0.6) * k, 0); ctx.closePath(); ctx.fill();
  if (detail(k) > 0.15) { ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = lw(k, 0.05); for (let y = 0.5; y < h; y += 0.55) { ctx.beginPath(); ctx.moveTo((xa + 0.2) * k, -y * k); ctx.lineTo((xb - 0.2) * k, -y * k); ctx.stroke(); }
    for (let r = 0; r < Math.floor(h / 0.55); r++) for (let x = xa + (r % 2) * 0.5; x < xb; x += 1.0) { ctx.fillStyle = `rgba(0,0,0,${0.04 + hash(r * 31 + Math.floor(x * 3) + seed) * 0.06})`; ctx.fillRect(x * k, -(r + 1) * 0.55 * k, 0.9 * k, 0.5 * k); } }
}
const CM = {
  // the hub: a pressurised drum under a high berm, airlock, comms mast with a dish, the stripe, the base's beacon
  hub(ctx, w, k, t, Wd, i, world) {
    cylV(ctx, 0, 0, w * 0.8, 6, C.bone, k, { dome: 0.45, seg: 2 });
    berm(ctx, -w / 2, w / 2, 3.2, Wd, k, 3);
    stripe(ctx, -w * 0.4, -4.4, w * 0.8, 0.3, k);
    windows(ctx, -w * 0.25, -5.4, 4, 1.8, k, 0.9, 0.6, 5);
    block(ctx, w * 0.36, -2.8, 2.6, 2.8, shade(C.bone, 0.9), k); ctx.fillStyle = rgba(C.glass); ctx.fillRect((w * 0.36 + 0.7) * k, -2.3 * k, 1.2 * k, 1.6 * k);   // airlock
    truss(ctx, -w * 0.3, -6.5, -w * 0.3, -16, 0.6, k, C.steelD); dish(ctx, -w * 0.3 + 0.4, -15, 1.6, k, -0.7);
    navLight(ctx, -w * 0.3, -16.6, k, 'red', t, i);
    stencil(ctx, { selene: 'SELENE BASE', rubra: 'RUBRA COLONY', ignis: 'IGNIS FOUNDRY' }[world] || 'BASE', 0, -3.6, k, 0.7, [70, 70, 70], 0.8, 'center');
  },
  // habitat: a bermed vault (a half-cylinder of bone composite under regolith bags), end wall with windows
  hab(ctx, w, k, t, Wd, i) {
    const h = 4.6;
    ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.moveTo(-w / 2 * k, 0); ctx.quadraticCurveTo(-w / 2 * k, -h * 1.3 * k, 0, -h * 1.3 * k); ctx.quadraticCurveTo(w / 2 * k, -h * 1.3 * k, w / 2 * k, 0); ctx.fill();
    berm(ctx, -w / 2 + 0.6, w / 2 - 0.6, h * 0.9, Wd, k, 9 + i);
    ctx.fillStyle = rgba(shade(C.bone, 0.85)); ctx.beginPath(); ctx.ellipse(w * 0.38 * k, -h * 0.55 * k, 1.4 * k, h * 0.55 * k, 0, 0, Math.PI * 2); ctx.fill();
    windows(ctx, w * 0.38 - 0.5, -h * 0.85, 2, 0.6, k, 0.4, 0.6, i + 2);
    pipe(ctx, -w * 0.3, -h * 1.05, -w * 0.3, -h * 1.4, k, 0.15, C.steel);
  },
  // mine: an excavator rover at the face, a hopper and an inclined conveyor to a crusher
  mine(ctx, w, k, t, Wd, i) {
    const u = (Math.sin(t * 0.2 + i) + 1) / 2, rx = -w / 2 + 1.5 + u * 3;
    block(ctx, rx - 2, -2.2, 4, 1.6, C.hazard, k); ctx.fillStyle = '#1a1a1a'; for (const dx of [-1.3, 1.3]) { ctx.beginPath(); ctx.arc((rx + dx) * k, -0.6 * k, 0.6 * k, 0, Math.PI * 2); ctx.fill(); }
    ctx.save(); ctx.translate((rx - 2) * k, -1.6 * k); ctx.rotate(Math.sin(t * 1.2) * 0.3 - 0.4); ctx.strokeStyle = rgba(C.graphite); ctx.lineWidth = lw(k, 0.35); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-2.4 * k, 0.8 * k); ctx.stroke(); ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-3 * k, 0.4 * k, 1 * k, 0.8 * k); ctx.restore();
    // spoil heap, hopper, conveyor, crusher
    ctx.fillStyle = rgba(shade(Wd.dust, 0.9)); ctx.beginPath(); ctx.moveTo((w * 0.05 - 3) * k, 0); ctx.quadraticCurveTo(w * 0.05 * k, -4 * k, (w * 0.05 + 3) * k, 0); ctx.fill();
    truss(ctx, w * 0.05, -1, w * 0.35, -6, 0.6, k, C.steelD);
    block(ctx, w * 0.25, -7.5, 4, 7.5, mix(C.graphite, Wd.berm, 0.2), k); stripe(ctx, w * 0.25, -6.8, 4, 0.2, k);
  },
  // ice extractor: a heated drill rig over the permafrost, a processing tank (amber band), radiator
  ice(ctx, w, k, t, Wd, i) {
    truss(ctx, -w * 0.3, 0, -w * 0.3, -9, 0.7, k, C.steelD);
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((-w * 0.3 - 1.2) * k, -9.4 * k, 2.4 * k, 0.4 * k);
    cylV(ctx, w * 0.1, 0, 3.6, 5.5, mix(C.steel, C.bone, 0.35), k, { dome: 0.4 });
    ctx.fillStyle = rgba(C.fuel, 0.85); ctx.fillRect((w * 0.1 - 1.8) * k, -3 * k, 3.6 * k, lw(k, 0.3));
    radiator(ctx, w * 0.3, -6, 2.6, 5, k);
    pipe(ctx, -w * 0.3, -1, w * 0.1 - 1.8, -1.2, k, 0.25, C.steel);
    if (detail(k) > 0.2) { const ph = (t * 0.6 + i) % 1; ctx.fillStyle = `rgba(230,236,245,${0.35 * (1 - ph)})`; ctx.beginPath(); ctx.arc((w * 0.1) * k, (-6.5 - ph * 3) * k, (0.4 + ph) * k, 0, Math.PI * 2); ctx.fill(); }   // vent
  },
  // lab: a low bermed module with an instrument mast, a science dish and a seismometer pod
  lab(ctx, w, k, t, Wd, i) {
    cylH(ctx, -w / 2 + 0.5, -2.2, w - 1, 4.2, C.bone, k, { seg: 2.5, end: 'both' });
    berm(ctx, -w / 2, w / 2, 1.8, Wd, k, 21 + i);
    ctx.fillStyle = rgba(C.sci, 0.9); ctx.fillRect((-w / 2 + 1) * k, -3.6 * k, (w - 2) * k, lw(k, 0.25));
    windows(ctx, -w * 0.3, -3.2, 3, 1.5, k, 0.7, 0.5, i);
    dish(ctx, w * 0.3, -6.5, 1.4, k, -0.9); pipe(ctx, w * 0.3, -4.2, w * 0.3, -5.6, k, 0.15, C.steel);
    truss(ctx, -w * 0.35, -4.2, -w * 0.35, -9, 0.4, k, C.steel);
  },
  // He-3 sifter: a big crawler that eats regolith, with sage-banded storage spheres
  he3(ctx, w, k, t, Wd, i) {
    block(ctx, -w / 2 + 0.5, -4.5, w * 0.55, 3.4, mix(C.graphite, C.steel, 0.3), k);
    ctx.fillStyle = '#1b1b1b'; ctx.fillRect((-w / 2 + 0.5) * k, -1.1 * k, w * 0.55 * k, 1.1 * k);         // tracks
    if (detail(k) > 0.2) { ctx.fillStyle = 'rgba(255,255,255,0.08)'; for (let x = -w / 2 + 0.8; x < -w / 2 + 0.5 + w * 0.55; x += 0.7) ctx.fillRect(x * k, -1.1 * k, lw(k, 0.1), 1.1 * k); }
    truss(ctx, -w / 2 + 0.5, -3, -w / 2 - 2, -0.2, 0.8, k, C.hazard);
    for (const dx of [w * 0.2, w * 0.38]) { sphere(ctx, dx, -2.2, 2, mix(C.silver, C.bone, 0.3), k); ctx.fillStyle = rgba(C.he3, 0.9); ctx.fillRect((dx - 2) * k, -2.3 * k, 4 * k, lw(k, 0.3)); }
  },
  // greenhouse: an inflated arched tunnel, plants inside lit warm at night, a cooling radiator
  farm(ctx, w, k, t, Wd, i) {
    const h = 4.4;
    ctx.fillStyle = night() > 0.3 ? 'rgba(180,220,140,0.5)' : 'rgba(170,190,180,0.55)'; ctx.beginPath(); ctx.moveTo(-w / 2 * k, 0); ctx.quadraticCurveTo(-w / 2 * k, -h * 1.3 * k, 0, -h * 1.3 * k); ctx.quadraticCurveTo(w / 2 * k, -h * 1.3 * k, w / 2 * k, 0); ctx.fill();
    ctx.fillStyle = rgba([70, 110, 60], 0.85); for (let x = -w / 2 + 1; x < w / 2 - 1; x += 1.3) { ctx.beginPath(); ctx.ellipse(x * k, -0.6 * k, 0.55 * k, 0.6 * k, 0, Math.PI, 0); ctx.fill(); }
    ctx.strokeStyle = rgba(C.bone, 0.8); ctx.lineWidth = lw(k, 0.12); for (let x = -w / 2 + 2; x < w / 2; x += 2.2) { ctx.beginPath(); ctx.moveTo(x * k, 0); ctx.lineTo(x * k, -h * 1.25 * Math.sqrt(1 - Math.pow(x / (w / 2), 2)) * k); ctx.stroke(); }
    berm(ctx, -w / 2 + 0.3, -w / 2 + 2.2, 1, Wd, k, 31); berm(ctx, w / 2 - 2.2, w / 2 - 0.3, 1, Wd, k, 32);
  },
  // solar field: blanket arrays unrolled across the ground on low frames, a power tower
  solar(ctx, w, k, t, Wd, i) {
    for (let x = -w / 2; x < w / 2 - 2; x += 3.2) { ctx.save(); ctx.translate((x + 1.4) * k, -0.9 * k); ctx.rotate(-0.25);
      ctx.fillStyle = rgba(mix(C.cell, [80, 100, 150], 0.3)); ctx.fillRect(-1.4 * k, -0.15 * k, 2.8 * k, 0.3 * k); ctx.restore();
      ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x + 1.3) * k, -0.9 * k, 0.15 * k, 0.9 * k); }
    truss(ctx, w / 2 - 1, 0, w / 2 - 1, -6, 0.5, k, C.steelD);
  },
};

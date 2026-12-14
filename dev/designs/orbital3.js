// v3: the two orbital colonies, rebuilt on the station's own language so they read as space stations first and as a
// refinery / skyhook second. Same modules, same truss, the classic solar arrays; each adds its own signature pieces.
import { C, rgba, mix, shade, lw, detail, cylH, cylV, sphere, block, truss, radiator, solarArray, dish, port, rcs, navLight, windows, stencil, stripe, ring, pipe, cable, hash, foil, mark, style, time, tug, vapor, dockRun, pod, navLight as nl9 } from '../kit.js';
import { drawModule2, MOD2 } from './craft.js';

// ---------------------------------------------------------------- Jovus refinery
// a working station: a shielded crew hub (magnetic shield torus), habitat and lab modules, an He-3 tank-cage module, a
// fractionation module with its columns, skimmer craft docked under the spine; a truss with solar arrays and big
// radiators (refining is hot); hazard bands and a darker, weathered hull
const JW = { hub: 7.5, hab: 6.2, lab: 6.6, depot: 6, skimmer: 6.4, column: 6.4 };
export function jovusLayout3(mods) {
  if (!mods.includes('column')) mods = ['hub', 'column', ...mods.slice(1)];      // the processing module is what makes it a refinery
  // hub in the middle, everything else alternating out to both ends along the spine
  const out = [{ m: 'hub', x: 0 }]; let right = JW.hub / 2, left = -JW.hub / 2, side = 0;
  mods.slice(1).forEach((m, i) => { const w = JW[m] || 6; if (side++ % 2 === 0) { out.push({ m, x: right + 0.6 + w / 2, i }); right += w + 0.6; } else { out.push({ m, x: left - 0.6 - w / 2, i }); left -= w + 0.6; } });
  return { mods: out, left, right };
}
export function jovusExtent3(mods) { const L = jovusLayout3(mods); return { left: L.left - 16, right: L.right + 16, top: -20, bottom: 15 }; }
function drawJovus3_(ctx, mods, k, t) {
  const L = jovusLayout3(mods), ty = -6.5, tl = L.left - 8, tr = L.right + 8;
  // the truss above the modules, solar arrays at both ends, radiators along it
  pipe(ctx, 0, ty, 0, -2, k, 0.45, C.steelD);
  truss(ctx, tl, ty, tr, ty, 1.2, k, C.steel);
  const nr = Math.min(4, 1 + Math.floor(mods.length / 2));
  for (let q = 0; q < nr; q++) for (const s of [-1, 1]) { radiator(ctx, s * (5 + q * 3.2) - 1.2, ty - 7.5, 2.4, 6.8, k, { root: 'bottom' }); ctx.fillStyle = 'rgba(120,70,50,0.3)'; ctx.fillRect((s * (5 + q * 3.2) - 1.2) * k, (ty - 1.2) * k, 2.4 * k, lw(k, 0.5)); }
  for (const x of [tl + 2, tr - 2]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 0.6) * k, (ty - 0.7) * k, 1.2 * k, 1.4 * k); solarArray(ctx, x, ty - 0.7, 10, 1.6, k, -1); solarArray(ctx, x, ty + 0.7, 10, 1.6, k, 1); }
  // modules
  const weather = c => mix(c, [150, 140, 126], 0.18);
  for (const p of L.mods) {
    ctx.save(); ctx.translate(p.x * k, 0);
    if (p.m === 'hub') {
      ring(ctx, 0, 0, 1.4, 6.2, 1.1, k, shade(C.steel, 1.05), false, t, 0);
      drawModule2(ctx, 'core', k, t, 4);
      ctx.fillStyle = 'rgba(80,72,60,0.18)'; ctx.fillRect(-3 * k, -1.5 * k, 6 * k, 3 * k);
      ring(ctx, 0, 0, 1.4, 6.2, 1.1, k, shade(C.steel, 1.05), true, t, 6);
      for (const s of [-1, 1]) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-0.7 * k, (s * 6.2 - 0.6) * k, 1.2 * k, 1.2 * k); }
      stencil(ctx, 'RAD SHIELD', 0, -7.9, k, 0.7, [190, 190, 186], 0.6, 'center');
    } else if (p.m === 'hab' || p.m === 'lab') {
      drawModule2(ctx, p.m, k, t, 7 + p.i);
      ctx.fillStyle = 'rgba(80,72,60,0.16)'; ctx.fillRect(-3 * k, -1.6 * k, 6 * k, 3.2 * k);
    } else if (p.m === 'depot') {
      // He-3 tank cage: four sage-banded spheres in an open frame, berthing collars at both ends
      truss(ctx, -3, -2.2, 3, -2.2, 0.35, k, C.steel); truss(ctx, -3, 2.2, 3, 2.2, 0.35, k, C.steel);
      for (const [dx, dy] of [[-1.5, -1], [1.5, -1], [-1.5, 1.1], [1.5, 1.1]]) { sphere(ctx, dx, dy, 1.25, mix(C.silver, C.bone, 0.3), k); ctx.fillStyle = rgba(C.he3, 0.9); ctx.fillRect((dx - 1.25) * k, (dy - 0.06) * k, 2.5 * k, Math.max(1, 0.14 * k)); }
      for (const s of [-1, 1]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect((s * 3 - (s > 0 ? 0.3 : 0)) * k, -1.1 * k, 0.3 * k, 2.2 * k); }
      stencil(ctx, 'HE-3', 0, 3.2, k, 0.6, [190, 196, 190], 0.7, 'center');
    } else if (p.m === 'column') {
      cylH(ctx, -3.2, 0, 6.4, 2.6, weather(shade(C.steel, 1.2)), k, { seg: 1.6, end: 'both' });
      for (const [dx, h, d] of [[-1.6, 6, 0.9], [0, 7.6, 1.1], [1.6, 5, 0.8]]) cylV(ctx, dx, -1.3, d, h, mix(C.steel, C.bone, 0.45), k, { seg: 1.5, dome: 0.4 });
      ctx.fillStyle = rgba(C.hazard, 0.85); ctx.fillRect(-3.2 * k, 1 * k, 6.4 * k, Math.max(1, 0.18 * k));
    } else if (p.m === 'skimmer') {
      // a docking node with a skimmer craft berthed beneath it: a scorched lifting body, intake mouth, He-3 band
      cylH(ctx, -3.2, 0, 6.4, 2.4, weather(C.bone), k, { seg: 1.6, end: 'both' });
      port(ctx, 0, 1.2, k, Math.PI / 2, 1.1);
      ctx.save(); ctx.translate(0, 4.4 * k);
      const Ls = 8;
      ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.moveTo(-Ls / 2 * k, 0); ctx.quadraticCurveTo(-Ls * 0.2 * k, -1.6 * k, Ls / 2 * k, -0.5 * k); ctx.lineTo(Ls / 2 * k, 0.3 * k); ctx.closePath(); ctx.fill();
      const g = ctx.createLinearGradient(0, 0, 0, 1.5 * k); g.addColorStop(0, '#3a3836'); g.addColorStop(1, '#161514');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-Ls / 2 * k, 0); ctx.lineTo(Ls / 2 * k, 0.3 * k); ctx.quadraticCurveTo(Ls * 0.1 * k, 1.5 * k, -Ls / 2 * k, 0.5 * k); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0b0c0d'; ctx.fillRect(-Ls / 2 * k, -0.25 * k, 0.6 * k, 0.7 * k);
      ctx.fillStyle = rgba(C.he3, 0.9); ctx.fillRect(-0.8 * k, -0.8 * k, 3 * k, Math.max(1, 0.14 * k));
      ctx.fillStyle = rgba(C.glass); ctx.fillRect((Ls / 2 - 1.6) * k, -0.65 * k, 0.8 * k, 0.3 * k);
      stencil(ctx, `SK-${p.i}`, 1, -0.25, k, 0.45, [60, 60, 60], 0.8, 'center');
      ctx.restore();
    } else drawModule2(ctx, 'lab', k, t, 3);
    ctx.restore();
  }
  // berthing collars between modules along the spine
  for (let i = 1; i < L.mods.length; i++) { const p = L.mods[i], w = JW[p.m] || 6, x = p.x > 0 ? p.x - w / 2 - 0.3 : p.x + w / 2 + 0.3; ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 0.3) * k, -0.9 * k, 0.6 * k, 1.8 * k); }
  navLight(ctx, tl - 0.4, ty, k, 'red', t, 0); navLight(ctx, tr + 0.4, ty, k, 'green', t, 1); navLight(ctx, 0, ty - 0.8, k, 'strobe', t, 0.5);
  mark(ctx, (L.left + L.right) / 2 - 6.2, -3.6, 0.9, k); stencil(ctx, 'JOVUS REFINERY · GF-04', (L.left + L.right) / 2, -3.6, k, 0.65, [200, 196, 186], 0.8, 'center');
}

// ---------------------------------------------------------------- Aurelia skyhook
// a small station hung on a tether: the hub is a tether-reel node with modules on its sides, a truss and solar arrays
// like any station; below, the tether drops into the cloud tops to a scoop; above, a ballast cage balances it
export function skyhookExtent3(mods, tip = 60) { return { left: -26, right: 26, top: -34, bottom: tip + 6 }; }
export function drawSkyhook3(ctx, mods, k, t, o = {}) {
  const tip = o.tether ?? 60, nHab = mods.filter(m => m === 'hab').length, lab = mods.includes('lab'), depot = mods.includes('depot');
  const sway = Math.sin(t * 0.2) * 1.2;
  // the tether: a flat braided band, down to the scoop and up to the ballast
  const band = (y0, y1, x1) => { ctx.strokeStyle = rgba([172, 166, 152]); ctx.lineWidth = Math.max(1.4, 0.5 * k); ctx.beginPath(); ctx.moveTo(0, y0 * k); ctx.quadraticCurveTo(x1 * 0.4 * k, (y0 + y1) / 2 * k, x1 * k, y1 * k); ctx.stroke(); };
  band(4, tip, sway); band(-8, -28, 0);
  // a climber riding down
  { const u = (t * 0.03) % 1, y = 8 + u * (tip - 14), x = sway * Math.pow(y / tip, 2); block(ctx, x - 1, y - 1.2, 2, 2.4, C.bone, k); ctx.fillStyle = rgba(C.orange); ctx.fillRect((x - 1) * k, (y - 0.1) * k, 2 * k, Math.max(1, 0.12 * k)); }
  // ballast cage at the top
  { const y = -30; ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.2); ctx.strokeRect(-3.4 * k, (y - 3) * k, 6.8 * k, 6 * k);
    for (const [dx, dy] of [[-1.6, -1.4], [1.6, -1.4], [-1.6, 1.5], [1.6, 1.5]]) sphere(ctx, dx, y + dy, 1.35, mix(C.steel, C.bone, 0.25), k);
    navLight(ctx, 0, y - 3.8, k, 'strobe', t, 0); }
  // the scoop: a wedge intake with a heat-shield underside, hot where it bites the cloud tops
  { ctx.save(); ctx.translate(sway * k, tip * k);
    ctx.fillStyle = rgba(C.graphite); ctx.beginPath(); ctx.moveTo(-4 * k, -1.2 * k); ctx.lineTo(4 * k, -1.2 * k); ctx.lineTo(2.6 * k, 2 * k); ctx.lineTo(-2.6 * k, 2 * k); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.moveTo(-4 * k, -1.2 * k); ctx.lineTo(4 * k, -1.2 * k); ctx.lineTo(3.4 * k, -0.4 * k); ctx.lineTo(-3.4 * k, -0.4 * k); ctx.closePath(); ctx.fill();
    const hg = ctx.createLinearGradient(0, 1.2 * k, 0, 2.6 * k); hg.addColorStop(0, 'rgba(255,140,70,0)'); hg.addColorStop(1, 'rgba(255,150,80,0.55)'); ctx.fillStyle = hg; ctx.fillRect(-2.6 * k, 1.2 * k, 5.2 * k, 1.4 * k);
    ctx.fillStyle = '#0a0a0b'; ctx.fillRect(-2 * k, 0, 4 * k, 0.6 * k);
    ctx.restore(); }
  // the station: truss with classic arrays, the reel node at the centre, modules either side
  const ty = -6;
  pipe(ctx, 0, ty, 0, -3, k, 0.4, C.steelD); truss(ctx, -18, ty, 18, ty, 1.1, k, C.steel);
  for (const x of [-16, 16]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 0.6) * k, (ty - 0.7) * k, 1.2 * k, 1.4 * k); solarArray(ctx, x, ty - 0.7, 9, 1.5, k, -1); solarArray(ctx, x, ty + 0.7, 9, 1.5, k, 1); }
  radiator(ctx, -6, ty - 6, 2, 5.4, k, { root: 'bottom' }); radiator(ctx, 4, ty - 6, 2, 5.4, k, { root: 'bottom' });
  // modules: habs and the lab along the spine, the depot as a tank cage
  const side = [];
  for (let i = 0; i < nHab; i++) side.push('hab'); if (lab) side.push('lab');
  side.forEach((m, i) => { const s = i % 2 ? -1 : 1, n = Math.floor(i / 2), x = s * (4.2 + n * 6.6 + MOD2[m].L / 2); ctx.save(); ctx.translate(x * k, 0); drawModule2(ctx, m, k, t, 3 + i); ctx.restore(); });
  if (depot) { const x = -(4.2 + Math.ceil(side.length / 2) * 6.6 + 3); for (const dx of [-1.3, 1.3]) { sphere(ctx, x + dx, 0, 1.25, mix(C.silver, C.bone, 0.3), k); ctx.fillStyle = rgba(C.fuel, 0.85); ctx.fillRect((x + dx - 1.25) * k, -0.06 * k, 2.5 * k, Math.max(1, 0.14 * k)); } }
  // the reel node: a squat drum with the tether spools top and bottom
  cylV(ctx, 0, 3.4, 6.8, 6.8, C.bone, k, { seg: 1.7 });
  for (const y of [-3.9, 3.4]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-3.6 * k, y * k, 7.2 * k, 0.6 * k); }
  stripe(ctx, -3.4, 1.8, 6.8, 0.18, k); windows(ctx, -2.4, -1.4, 4, 1.3, k, 0.5, 0.4, 5);
  mark(ctx, 0, -2.6, 0.9, k); stencil(ctx, 'AURELIA SKYHOOK', 0, 0.6, k, 0.55, [70, 66, 60], 0.8, 'center');
  navLight(ctx, -18.4, ty, k, 'red', t, 0); navLight(ctx, 18.4, ty, k, 'green', t, 1);
}

// v8: traffic and moving parts around it
export function drawJovus3(ctx, mods, k, t) {
  drawJovus3_(ctx, mods, k, t);
  if (style() >= 9) { const T = time(); 
    const Lj = jovusLayout3(mods), dx = Lj.left - 2.6, r = dockRun(T, { from: [Lj.left - 60, 26], near: [dx - 10, 0], dock: [dx - 2.4, 0], away: [Lj.left - 70, -30], hold: 12 });
    const fill = r.phase === 'hold' ? r.u : r.phase === 'back' || r.phase === 'out' ? 1 : 0;
    ctx.save(); ctx.globalAlpha *= r.fade; pod(ctx, r.x + 2.4, r.y, k, 0, 1);
    ctx.fillStyle = 'rgba(216,164,74,0.9)'; ctx.fillRect((r.x + 1.1) * k, (r.y - 0.12) * k, 2.6 * fill * k, Math.max(1, 0.24 * k));
    tug(ctx, r.x, r.y, k, 0, 1); ctx.restore();
    if (r.phase === 'hold') vapor(ctx, dx - 0.2, -0.6, k, 0.4, 3, 0.3, 3); }
  else if (style() >= 8) { const T = time(); const a = T * 0.06; tug(ctx, Math.cos(a) * 30, -16 + Math.sin(a) * 5, k, 0.15 * Math.sin(a), 1); const u = (T * 0.04) % 1; tug(ctx, -40 + u * 80, 14, k, 0, 0.8); }
}

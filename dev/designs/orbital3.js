// v3: the two orbital colonies, rebuilt on the station's own language so they read as space stations first and as a
// refinery / skyhook second. Same modules, same truss, the classic solar arrays; each adds its own signature pieces.
import { ringSpokesNear, C, rgba, mix, shade, lw, detail, cylH, cylV, sphere, block, truss, radiator, solarArray, dish, port, rcs, navLight, windows, stencil, stripe, ring, pipe, cable, hash, foil, mark, style, time, tug, vapor, dockRun, pod, navLight as nl9 } from '../kit.js';
import { drawModule2, MOD2 } from './craft.js';

// ---------------------------------------------------------------- shared structure, as on the main station
// a box truss seen from the side: two chords top and bottom, a nearer face of lacing and a farther, darker one, node
// plates at the bays, lit on top and in shade underneath
function boxTruss(ctx, x0, x1, y, k) {
  const h = 1.5, bay = 1.6, top = y - h / 2, bot = y + h / 2;
  ctx.fillStyle = 'rgba(20,22,26,0.35)'; ctx.fillRect(x0 * k, top * k, (x1 - x0) * k, h * k);                     // depth behind
  ctx.strokeStyle = rgba(shade(C.steel, 0.62)); ctx.lineWidth = lw(k, 0.07); ctx.beginPath();                         // far face
  for (let x = x0; x < x1 - 0.01; x += bay) { const x2 = Math.min(x1, x + bay); ctx.moveTo((x + 0.25) * k, bot * k); ctx.lineTo((x2 + 0.25) * k, top * k); }
  ctx.stroke();
  ctx.strokeStyle = rgba(C.steel); ctx.lineWidth = lw(k, 0.09); ctx.beginPath();                                       // near face
  let up = true;
  for (let x = x0; x < x1 - 0.01; x += bay) { const x2 = Math.min(x1, x + bay);
    ctx.moveTo(x * k, (up ? bot : top) * k); ctx.lineTo(x2 * k, (up ? top : bot) * k); ctx.moveTo(x2 * k, top * k); ctx.lineTo(x2 * k, bot * k); up = !up; }
  ctx.stroke();
  ctx.fillStyle = rgba(shade(C.steel, 1.15)); ctx.fillRect(x0 * k, (top - 0.12) * k, (x1 - x0) * k, lw(k, 0.24));    // lit top chord
  ctx.fillStyle = rgba(shade(C.steel, 0.55)); ctx.fillRect(x0 * k, (bot - 0.12) * k, (x1 - x0) * k, lw(k, 0.24));    // shaded bottom chord
  if (detail(k) > 0.3) { ctx.fillStyle = rgba(C.steelD); for (let x = x0; x <= x1 + 0.01; x += bay) { ctx.fillRect((x - 0.12) * k, (top - 0.14) * k, 0.24 * k, 0.28 * k); ctx.fillRect((x - 0.12) * k, (bot - 0.14) * k, 0.24 * k, 0.28 * k); } }
  // a cable tray and a utility line along the bottom chord
  ctx.strokeStyle = 'rgba(60,62,66,0.8)'; ctx.lineWidth = lw(k, 0.1); ctx.beginPath(); ctx.moveTo(x0 * k, (bot + 0.25) * k); ctx.lineTo(x1 * k, (bot + 0.25) * k); ctx.stroke();
}
// a pylon from the truss down to a module: two legs braced, a clamp ring on the module
function pylon(ctx, x, yTop, yBot, k) {
  ctx.strokeStyle = rgba(shade(C.steel, 0.9)); ctx.lineWidth = lw(k, 0.16); ctx.beginPath();
  for (const s2 of [-0.55, 0.55]) { ctx.moveTo((x + s2) * k, yTop * k); ctx.lineTo((x + s2 * 0.6) * k, yBot * k); }
  for (let y = yTop + 0.8; y < yBot - 0.3; y += 1.1) { ctx.moveTo((x - 0.5) * k, y * k); ctx.lineTo((x + 0.5) * k, (y + 0.55) * k); }
  ctx.stroke(); ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 0.7) * k, (yBot - 0.3) * k, 1.4 * k, 0.4 * k);
}
// a pressurised tunnel joining two modules (or a module to a node): a short ribbed cylinder with berthing rings
function collar(ctx, x0, x1, d, k) {
  if (x1 - x0 < 0.05) return;
  const g = ctx.createLinearGradient(0, -d / 2 * k, 0, d / 2 * k); g.addColorStop(0, rgba(shade(C.steel, 1.15))); g.addColorStop(0.5, rgba(C.steel)); g.addColorStop(1, rgba(shade(C.steel, 0.5)));
  ctx.fillStyle = g; ctx.fillRect(x0 * k, -d / 2 * k, (x1 - x0) * k, d * k);
  ctx.fillStyle = rgba(C.graphite); for (const x of [x0, x1 - 0.18]) ctx.fillRect(x * k, (-d / 2 - 0.15) * k, 0.18 * k, (d + 0.3) * k);
}
// a crew member out on the truss now and then, tethered, working along it
function trussWalker(ctx, x0, x1, y, k, seed) {
  const T = time(), P = 140, ph = ((T + seed * 37) % P + P) % P; if (ph > 80 || detail(k) < 0.2) return;
  const u = ph / 80, x = x0 + (x1 - x0) * (0.5 - 0.5 * Math.cos(u * Math.PI * 2)) , s = 0.3;
  ctx.strokeStyle = 'rgba(230,230,224,0.7)'; ctx.lineWidth = Math.max(0.5, 0.04 * k); ctx.beginPath(); ctx.moveTo(x0 * k, y * k); ctx.quadraticCurveTo(((x0 + x) / 2) * k, (y - 1.4) * k, x * k, (y - 0.9) * k); ctx.stroke();
  ctx.save(); ctx.translate(x * k, (y - 0.9) * k); ctx.rotate(Math.sin(T * 0.6) * 0.2);
  ctx.fillStyle = '#ecebe6'; ctx.fillRect(-s * 0.55 * k, -s * 1.9 * k, s * 1.1 * k, s * 1.5 * k); ctx.beginPath(); ctx.arc(0, -s * 2.25 * k, s * 0.48 * k, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(214,164,60,0.95)'; ctx.beginPath(); ctx.arc(s * 0.12 * k, -s * 2.25 * k, s * 0.3 * k, -1.2, 1.2); ctx.fill();
  ctx.strokeStyle = '#ecebe6'; ctx.lineWidth = Math.max(0.6, s * 0.3 * k); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-s * 0.2 * k, -s * 0.45 * k); ctx.lineTo(-s * 0.35 * k, s * 0.3 * k); ctx.moveTo(s * 0.2 * k, -s * 0.45 * k); ctx.lineTo(s * 0.4 * k, s * 0.25 * k); ctx.stroke(); ctx.lineCap = 'butt';
  ctx.restore();
}
// a hot radiator: the panel glows dull red from the root while the plant runs, pulsing with load
function hotRadiator(ctx, x, y, w, h, k, heat) {
  radiator(ctx, x, y, w, h, k, { root: 'bottom' });
  const g = ctx.createLinearGradient(0, (y + h) * k, 0, y * k); g.addColorStop(0, `rgba(255,96,40,${0.42 * heat})`); g.addColorStop(0.45, `rgba(255,120,60,${0.14 * heat})`); g.addColorStop(1, 'rgba(255,120,60,0)');
  ctx.fillStyle = g; ctx.fillRect(x * k, y * k, w * k, h * k);
}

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
export function jovusExtent3(mods) { const L = jovusLayout3(mods); return { left: L.left - 16, right: L.right + 22, top: -20, bottom: 19 }; }
// the spin ring: its own spun hub drum on the end of the spine, past the last module (never on a module), and a ring
// big and thick enough to live in, seen nearly edge-on
const J_DRUM = 7, J_RY = 16, J_RX = 3, J_TUBE = 2.6;
function drawJovus3_(ctx, mods, k, t) {
  const L = jovusLayout3(mods), ty = -6.5, ringX = L.left - 0.6 - J_DRUM / 2, tl = ringX + J_RX + J_TUBE / 2 + 1.2, tr = L.right + 14;
  const T0 = time(), spin = T0 * 0.12;
  ring(ctx, ringX, 0, J_RX, J_RY, J_TUBE, k, mix(C.bone, C.steel, 0.3), false, t, 4, spin, 1.7);    // the far half and far spokes, behind everything
  // the truss above the modules, solar arrays at both ends, radiators along it
  const T = time(), heat = 0.75 + 0.25 * Math.sin(T * 0.4);
  const nr = Math.min(4, 1 + Math.floor(mods.length / 2));
  for (let q = 0; q < nr; q++) for (const s of [-1, 1]) hotRadiator(ctx, s * (5 + q * 3.2) - 1.2, ty - 8.2, 2.4, 6.8, k, heat);
  boxTruss(ctx, tl, tr, ty, k);
  // pylons down to every other module, the hub's twin
  for (const p of L.mods) if (p.m === 'hub' || Math.abs(p.x) > 6 && (Math.round(p.x) % 2 === 0 || p.m === 'column')) pylon(ctx, p.x, ty + 0.75, -1.3, k);
  for (const x of [tr - 8, tr - 2]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 0.6) * k, (ty - 0.7) * k, 1.2 * k, 1.4 * k); solarArray(ctx, x, ty - 0.7, 10, 1.6, k, -1); solarArray(ctx, x, ty + 0.7, 10, 1.6, k, 1); }
  // modules
  const weather = c => mix(c, [150, 140, 126], 0.18);
  for (const p of L.mods) {
    ctx.save(); ctx.translate(p.x * k, 0);
    if (p.m === 'hub') {
      { const u = 6 / MOD2.core.L; ctx.save(); ctx.scale(u, u); drawModule2(ctx, 'core', k, t, 4); ctx.restore(); }   // the refinery's hub keeps its own (station-core art at the hub's size)
      ctx.fillStyle = 'rgba(80,72,60,0.18)'; ctx.fillRect(-3 * k, -1.5 * k, 6 * k, 3 * k);
      // the radiation shield: a faint aurora around the crew hub where the planet's belts brush its magnetic field
      const ag = ctx.createRadialGradient(0, 0, 2.5 * k, 0, 0, 6 * k); ag.addColorStop(0, 'rgba(120,200,255,0)'); ag.addColorStop(0.6, `rgba(130,210,255,${0.07 + 0.04 * Math.sin(T * 0.7)})`); ag.addColorStop(1, 'rgba(120,200,255,0)');
      ctx.fillStyle = ag; ctx.beginPath(); ctx.ellipse(0, 0, 4.5 * k, 6 * k, 0, 0, Math.PI * 2); ctx.fill();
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
      // the docking arm holding the skimmer: an elbowed boom from the node down to a clamp on its back
      ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.35); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-1.6 * k, 1.1 * k); ctx.lineTo(-2.4 * k, 2.6 * k); ctx.lineTo(-0.6 * k, 3.6 * k); ctx.stroke(); ctx.lineCap = 'butt';
      ctx.fillStyle = rgba(C.orange); ctx.beginPath(); ctx.arc(-2.4 * k, 2.6 * k, 0.28 * k, 0, Math.PI * 2); ctx.fill();
      pipe(ctx, 0.8, 1.2, 0.8, 3.7, k, 0.18, C.he3);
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
  for (let i = 1; i < L.mods.length; i++) { const p = L.mods[i], w = JW[p.m] || 6, x = p.x > 0 ? p.x - w / 2 - 0.6 : p.x + w / 2; collar(ctx, x, x + 0.6, 1.6, k); }
  // the processing column vents a little now and then; lit windows along the crew modules
  for (const p of L.mods) if (p.m === 'column') vapor(ctx, p.x, -9.4, k, 0.6, 7, 0.5, 4);
  trussWalker(ctx, tl + 1, tl + 12, ty - 0.75, k, 4);
  // the hub drum (it turns with the ring, on bearings at both ends) and a short tunnel to the last module, then the
  // near half of the ring with its spokes, windows sliding round as it spins
  collar(ctx, L.left - 0.6, L.left, 1.6, k);
  cylH(ctx, ringX - J_DRUM / 2, 0, J_DRUM, 3.4, mix(C.bone, C.steel, 0.35), k, { seg: 1.2, end: 'both' });
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 5; i++) { const ph = ((spin * 3 + i / 5) % 1); ctx.fillRect((ringX - J_DRUM / 2 + 0.4 + ph * (J_DRUM - 0.8)) * k, -1.7 * k, lw(k, 0.12), 3.4 * k); }
  for (const x of [ringX - J_DRUM / 2, ringX + J_DRUM / 2 - 0.35]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect(x * k, -2 * k, 0.35 * k, 4 * k); }
  ringSpokesNear(ctx, ringX, 0, J_RX, J_RY, J_TUBE, k, mix(C.bone, C.steel, 0.3), 4, spin, 1.7);
  ring(ctx, ringX, 0, J_RX, J_RY, J_TUBE, k, mix(C.bone, C.steel, 0.3), true, t, 0, spin);
  stencil(ctx, 'HAB RING', ringX, J_RY + 2.6, k, 0.7, [190, 190, 186], 0.6, 'center');
  navLight(ctx, tl - 0.4, ty, k, 'red', t, 0); navLight(ctx, tr + 0.4, ty, k, 'green', t, 1); navLight(ctx, 0, ty - 0.8, k, 'strobe', t, 0.5);
  mark(ctx, (L.left + L.right) / 2 - 6.2, -3.6, 0.9, k); stencil(ctx, 'JOVUS REFINERY · GF-04', (L.left + L.right) / 2, -3.6, k, 0.65, [200, 196, 186], 0.8, 'center');
}

// ---------------------------------------------------------------- Aurelia skyhook
// a small station hung on a tether: the hub is a tether-reel node with modules on its sides, a truss and solar arrays
// like any station; below, the tether drops into the cloud tops to a scoop; above, a ballast cage balances it
export function skyhookExtent3(mods, tip = 60) { return { left: -26, right: 26, top: -34, bottom: tip + 10 }; }
export function drawSkyhook3(ctx, mods, k, t, o = {}) {
  const tip = o.tether ?? 60, nHab = mods.filter(m => m === 'hab').length, lab = mods.includes('lab'), depot = mods.includes('depot');
  const sway = Math.sin(t * 0.2) * 1.2;
  // the tether: a flat braided band, down to the scoop and up to the ballast
  // the tether: a braided band, a darker edge and a lit edge, with marker sleeves every so often
  const band = (y0, y1, x1) => { const path = () => { ctx.beginPath(); ctx.moveTo(0, y0 * k); ctx.quadraticCurveTo(x1 * 0.4 * k, (y0 + y1) / 2 * k, x1 * k, y1 * k); };
    ctx.strokeStyle = rgba([120, 116, 108]); ctx.lineWidth = Math.max(1.2, 0.42 * k); path(); ctx.stroke();
    ctx.strokeStyle = rgba([206, 200, 186]); ctx.lineWidth = Math.max(0.6, 0.16 * k); ctx.save(); ctx.translate(-0.1 * k, 0); path(); ctx.stroke(); ctx.restore();
    if (detail(k) > 0.2) { ctx.setLineDash([lw(k, 0.3), lw(k, 0.5)]); ctx.strokeStyle = 'rgba(60,58,54,0.5)'; ctx.lineWidth = Math.max(0.5, 0.3 * k); path(); ctx.stroke(); ctx.setLineDash([]); }
    for (let f = 0.2; f < 1; f += 0.25) { const yy = y0 + (y1 - y0) * f, xx = x1 * f * f; ctx.fillStyle = rgba(C.orange); ctx.fillRect((xx - 0.35) * k, (yy - 0.25) * k, 0.7 * k, 0.5 * k); } };
  band(4, tip - 3.6, sway); band(-8, -28, 0);
  // a climber riding down
  { const u = (t * 0.03) % 1, y = 8 + u * (tip - 14), x = sway * Math.pow(y / tip, 2); block(ctx, x - 1, y - 1.2, 2, 2.4, C.bone, k); ctx.fillStyle = rgba(C.orange); ctx.fillRect((x - 1) * k, (y - 0.1) * k, 2 * k, Math.max(1, 0.12 * k)); }
  // ballast cage at the top
  { const y = -30; ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.2); ctx.strokeRect(-3.4 * k, (y - 3) * k, 6.8 * k, 6 * k);
    for (const [dx, dy] of [[-1.6, -1.4], [1.6, -1.4], [-1.6, 1.5], [1.6, 1.5]]) sphere(ctx, dx, y + dy, 1.35, mix(C.steel, C.bone, 0.25), k);
    navLight(ctx, 0, y - 3.8, k, 'strobe', t, 0); }
  // the lower end: the tether runs to a swivel and a spreader bar; two bridles carry the scoop, a lifting body skimming
  // the cloud tops nose-first (to the right, its direction of travel). Intake lip at the nose, compressor housing, the
  // tanks it fills, a heat-shield belly glowing where it bites the air, fins for trim, and its wake trailing behind.
  { const x = sway, y = tip;
    // the cloud deck it skims: soft banded tops with a little drift
    if (o.deck !== false) {
    const cg = ctx.createLinearGradient(0, (y + 2.2) * k, 0, (y + 9) * k); cg.addColorStop(0, 'rgba(226,206,170,0)'); cg.addColorStop(0.35, 'rgba(226,206,170,0.35)'); cg.addColorStop(1, 'rgba(190,160,120,0.55)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo((x - 30) * k, (y + 3.6) * k);
    for (let xx = -30; xx <= 30; xx += 2) ctx.lineTo((x + xx) * k, (y + 3.4 + Math.sin(xx * 0.35 + t * 0.6) * 0.5 + Math.sin(xx * 0.9 - t) * 0.25) * k);
    for (let xx = 30; xx >= -30; xx -= 2) ctx.lineTo((x + xx) * k, (y + 3.6 + 5.4 * Math.sqrt(Math.max(0, 1 - (xx / 30) ** 2))) * k); ctx.closePath(); ctx.fill();
    }
    ctx.save(); ctx.translate(x * k, y * k);
    // swivel and spreader bar
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-0.5 * k, -3.6 * k, 1 * k, 1.2 * k); ctx.fillRect(-4.6 * k, -2.5 * k, 9.2 * k, 0.45 * k);
    ctx.strokeStyle = rgba([172, 166, 152]); ctx.lineWidth = Math.max(1, 0.16 * k); ctx.beginPath();
    for (const s2 of [-1, 1]) { ctx.moveTo(s2 * 4.4 * k, -2.1 * k); ctx.lineTo(s2 * 3.4 * k, -0.6 * k); } ctx.stroke();
    // wake: heated streaks trailing behind (to the left)
    for (let i = 0; i < 6; i++) { const ph = ((t * 0.8 + i / 6) % 1), wy = 0.6 + (i % 3) * 0.35; const wg = ctx.createLinearGradient(-6 * k, 0, (-6 - 10 * (0.5 + ph)) * k, 0);
      wg.addColorStop(0, `rgba(255,170,110,${0.35 * (1 - ph)})`); wg.addColorStop(1, 'rgba(255,170,110,0)'); ctx.fillStyle = wg; ctx.fillRect((-6 - 10 * (0.5 + ph)) * k, wy * k, 10 * (0.5 + ph) * k, Math.max(1, 0.18 * k)); }
    // the lifting body: flat underside, rounded nose at the right, a tapered tail at the left
    const bg = ctx.createLinearGradient(0, -1.2 * k, 0, 1.4 * k); bg.addColorStop(0, rgba(shade(C.bone, 1.03))); bg.addColorStop(0.6, rgba(shade(C.bone, 0.85))); bg.addColorStop(1, rgba(shade(C.bone, 0.6)));
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(-6.2 * k, -0.3 * k); ctx.lineTo(-4 * k, -1.2 * k); ctx.lineTo(4.2 * k, -1.2 * k); ctx.quadraticCurveTo(6.6 * k, -1.1 * k, 6.6 * k, 0.2 * k); ctx.lineTo(6.2 * k, 1 * k); ctx.lineTo(-5.6 * k, 1 * k); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(C.carbon); ctx.beginPath(); ctx.moveTo(-5.6 * k, 0.8 * k); ctx.lineTo(6.2 * k, 0.8 * k); ctx.lineTo(5.8 * k, 1.4 * k); ctx.lineTo(-5 * k, 1.4 * k); ctx.closePath(); ctx.fill();           // heat-shield belly
    const hg = ctx.createLinearGradient(0, 1.1 * k, 0, 2.4 * k); hg.addColorStop(0, 'rgba(255,150,80,0.6)'); hg.addColorStop(1, 'rgba(255,150,80,0)'); ctx.fillStyle = hg; ctx.fillRect(-3 * k, 1.1 * k, 9 * k, 1.3 * k);
    ctx.fillStyle = 'rgba(255,190,120,0.9)'; ctx.fillRect(2 * k, 1.3 * k, 4 * k, Math.max(1, 0.1 * k));
    ctx.fillStyle = '#0a0a0b'; ctx.beginPath(); ctx.moveTo(6.6 * k, -0.2 * k); ctx.lineTo(5.2 * k, -0.1 * k); ctx.lineTo(5.2 * k, 0.5 * k); ctx.lineTo(6.4 * k, 0.6 * k); ctx.closePath(); ctx.fill();   // intake mouth
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect(4.9 * k, -0.4 * k, 0.3 * k, 1.1 * k);
    if (detail(k) > 0.3) { ctx.fillStyle = 'rgba(0,0,0,0.14)'; for (const xx of [-3, -0.5, 2]) ctx.fillRect(xx * k, -1.2 * k, lw(k, 0.06), 2 * k); }
    // on top: the compressor housing, two He-3 dewars, a radiator fin
    block(ctx, 0.6, -2.4, 3, 1.2, mix(C.graphite, C.steel, 0.4), k);
    for (const dx of [-2.6, -1]) { ctx.fillStyle = rgba(mix(C.silver, C.bone, 0.3)); ctx.beginPath(); ctx.ellipse(dx * k, -1.8 * k, 0.7 * k, 0.6 * k, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = rgba(C.he3, 0.9); ctx.fillRect((dx - 0.7) * k, -1.85 * k, 1.4 * k, Math.max(1, 0.12 * k)); }
    radiator(ctx, -5.2, -3, 1.4, 1.8, k, { root: 'bottom' });
    // trim fins at the tail, nav lights
    ctx.fillStyle = rgba(shade(C.bone, 0.8)); ctx.beginPath(); ctx.moveTo(-5.4 * k, -0.6 * k); ctx.lineTo(-6.8 * k, -2.2 * k); ctx.lineTo(-5.9 * k, -2.2 * k); ctx.lineTo(-4.4 * k, -0.9 * k); ctx.closePath(); ctx.fill();
    navLight(ctx, -6.4, -2.3, k, 'strobe', t, 0.4); navLight(ctx, 6.2, -1, k, 'green', t, 0);
    stencil(ctx, 'SCOOP 1', -2.2, 0.2, k, 0.45, [80, 80, 80], 0.8, 'center');
    ctx.restore(); }
  // the station: truss with classic arrays, the reel node at the centre, modules either side
  const ty = -6;
  const side = [];
  for (let i = 0; i < nHab; i++) side.push('hab'); if (lab) side.push('lab');
  // the truss runs past the outermost module (and the depot) so the wings at its ends stand clear of everything
  const nR = Math.ceil(side.length / 2), nL = Math.floor(side.length / 2), outR = 4.2 + nR * 6.6, outL = Math.max(4.2 + nL * 6.6, depot ? 4.2 + nR * 6.6 + 6.2 : 0);
  const te = Math.max(18, outR + 5), tw = Math.max(18, outL + 5);
  radiator(ctx, -6, ty - 6.8, 2, 5.4, k, { root: 'bottom' }); radiator(ctx, 4, ty - 6.8, 2, 5.4, k, { root: 'bottom' });
  boxTruss(ctx, -tw, te, ty, k);
  for (const x of [-tw + 2, te - 2]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 0.6) * k, (ty - 0.7) * k, 1.2 * k, 1.4 * k); solarArray(ctx, x, ty - 0.75, 9, 1.5, k, -1); solarArray(ctx, x, ty + 0.75, 9, 1.5, k, 1); }
  pylon(ctx, 0, ty + 0.75, -3.4, k);
  // tunnels: the node to the first module each side, and module to module
  side.forEach((m, i) => { const s2 = i % 2 ? -1 : 1, n = Math.floor(i / 2), a = 4.2 + n * 6.6, prevEnd = n === 0 ? 3.4 : 4.2 + (n - 1) * 6.6 + MOD2[side[i - 2]].L;
    s2 > 0 ? collar(ctx, prevEnd, a, 1.5, k) : collar(ctx, -a, -prevEnd, 1.5, k);
    if (n % 2 === 0) pylon(ctx, s2 * (a + MOD2[m].L / 2), ty + 0.75, -MOD2[m].D / 2 - 0.1, k); });
  trussWalker(ctx, 6, te - 4, ty - 0.75, k, 9);
  side.forEach((m, i) => { const s = i % 2 ? -1 : 1, n = Math.floor(i / 2), x = s * (4.2 + n * 6.6 + MOD2[m].L / 2); ctx.save(); ctx.translate(x * k, 0); drawModule2(ctx, m, k, t, 3 + i); ctx.restore(); });
  if (depot) { const x = -(4.2 + Math.ceil(side.length / 2) * 6.6 + 3);
    // the tank cage hangs from the truss on its own pylon, a fuel line running up into it
    pylon(ctx, x, ty + 0.75, -1.4, k); ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.12); ctx.strokeRect((x - 2.8) * k, -1.5 * k, 5.6 * k, 3 * k); pipe(ctx, x + 2.8, 0, nL ? -(4.2 + (nL - 1) * 6.6 + MOD2[side[(nL - 1) * 2 + 1]].L) : -3.4, 0, k, 0.16, C.fuel); for (const dx of [-1.3, 1.3]) { sphere(ctx, x + dx, 0, 1.25, mix(C.silver, C.bone, 0.3), k); ctx.fillStyle = rgba(C.fuel, 0.85); ctx.fillRect((x + dx - 1.25) * k, -0.06 * k, 2.5 * k, Math.max(1, 0.14 * k)); } }
  // the reel node: a squat drum with the tether spools top and bottom
  cylV(ctx, 0, 3.4, 6.8, 6.8, C.bone, k, { seg: 1.7 });
  for (const y of [-3.9, 3.4]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-3.6 * k, y * k, 7.2 * k, 0.6 * k);
    // the spool turning as the climber's tether pays out: moving stripes across the drum's flange
    ctx.fillStyle = 'rgba(200,196,186,0.5)'; for (let i = 0; i < 6; i++) { const ph = ((t * 0.12 + i / 6) % 1); ctx.fillRect((-3.4 + ph * 6.8) * k, y * k, lw(k, 0.15), 0.6 * k); } }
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

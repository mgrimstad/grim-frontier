// Proposed: the Exodus Ark. A 780 m interstellar colony ship in the lineage of the Venture Star (Avatar), Discovery One
// (2001) and the Endurance (Interstellar): everything hangs off one long tensioned spine, the dangerous end (the fusion
// drive) as far from the people as possible behind a shadow shield, heat dumped by enormous radiators, the colonists
// asleep in two counter-rotating rings, and a layered dust shield on the bow for the crossing.
// Stern (drive) at the left, bow (shield) at the right. Units: metres, x from -440 to +340, y centred on the spine.
import { solarArray, mark, C, rgba, mix, shade, lw, detail, cylH, sphere, truss, radiator, solarWing, dish, port, rcs, navLight, windows, stencil, stripe, foil, ring, cable, block, pipe, hash, night, style, time, tug, vapor, dockRun, pod, navLight as nl9 } from '../kit.js';

export const ARK_SECTIONS = ['keel', 'drive', 'tanks', 'rings', 'shield', 'bridge'];
const SPAN = { keel: [-330, 316], drive: [-440, -300], tanks: [-210, -60], rings: [-50, 140], shield: [304, 348], bridge: [150, 296] };
export const ARK_BOX = { left: -440, right: 348, top: -125, bottom: 125 };

// state: { built: number of sections finished, cur: index under construction or -1, prog 0..1, t, blueprint: bool }
function drawArk3_(ctx, k, st) {
  const t = st.t || 0, built = st.built || 0;
  const show = i => st.blueprint ? 'ghost' : i < built ? 'done' : i === st.cur ? 'build' : 'none';
  // ghost outlines of everything not yet built, so the shape of the whole ship is always readable
  ARK_SECTIONS.forEach((id, i) => { const s = show(i); if (s === 'ghost' || s === 'none' && st.ghosts !== false) ghost(ctx, id, k); });
  // the keel first (everything mounts to it), then the rest back to front
  const order = ['keel', 'drive', 'tanks', 'rings', 'bridge', 'shield'];
  for (const id of order) {
    const i = ARK_SECTIONS.indexOf(id), s = show(i);
    if (s === 'done') DRAW[id](ctx, k, t, 1);
    else if (s === 'build') { DRAW[id](ctx, k, t, st.prog ?? 0.5); scaffold(ctx, id, k, t, st.prog ?? 0.5); }
  }
  if (built >= 6 && !st.blueprint) lights(ctx, k, t);
}

// ---------------------------------------------------------------- the keel: a triangular tensioned spine
function keel(ctx, k, t, f) {
  const [x0, x1] = SPAN.keel, xe = x0 + (x1 - x0) * f;
  // a solid box beam (the ship's backbone, plated), with the open truss and its outriggers over it
  { const g = ctx.createLinearGradient(0, -3.2 * k, 0, 3.2 * k); g.addColorStop(0, rgba(shade(C.graphite, 1.35))); g.addColorStop(0.3, rgba(shade(C.graphite, 1.15))); g.addColorStop(1, rgba(shade(C.graphite, 0.7)));
    ctx.fillStyle = g; ctx.fillRect(x0 * k, -3.2 * k, (xe - x0) * k, 6.4 * k);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = x0 + 12; x < xe; x += 12) ctx.fillRect(x * k, -3.2 * k, lw(k, 0.4), 6.4 * k);
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x0 * k, -3.2 * k, (xe - x0) * k, lw(k, 0.5)); }
  truss(ctx, x0, 0, xe, 0, 8, k, shade(C.steel, 0.9));
  // the central conduit running the whole length (power, coolant, data), and tension cables to the outriggers
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect(x0 * k, -0.9 * k, (xe - x0) * k, lw(k, 1.8));
  for (let x = x0 + 40; x < xe - 10; x += 80) {
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 1.5) * k, -9 * k, 3 * k, 18 * k);                 // outrigger frames
    if (x + 80 < xe) { cable(ctx, x, -9, x + 80, -9, k, 0.8, [90, 94, 100], 0.25); cable(ctx, x, 9, x + 80, 9, k, -0.8, [90, 94, 100], 0.25); }
  }
}
// ---------------------------------------------------------------- the fusion drive
function drive(ctx, k, t, f) {
  const cx = -372;
  ctx.save(); if (f < 1) { ctx.beginPath(); ctx.rect(-445 * k, -130 * k, (-300 + 445) * k * Math.max(0.15, f) + 0, 260 * k); ctx.clip(); }
  // the magnetic nozzle: a cage of superconducting coil rings opening aft, tied by longitudinal struts
  const rings = [[-430, 54], [-414, 44], [-398, 34], [-384, 25], [-372, 18]];
  // the nozzle skirt: a dark open lattice bell (magnetic, so mostly empty), its inside glimpsed between the coils
  { const g = ctx.createLinearGradient(0, -54 * k, 0, 54 * k);
    g.addColorStop(0, rgba(shade(C.graphite, 1.25), 0.9)); g.addColorStop(0.45, rgba(shade(C.graphite, 0.9), 0.85)); g.addColorStop(1, rgba(shade(C.carbon, 0.8), 0.9));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(rings[0][0] * k, -rings[0][1] * k); rings.forEach(([x, r]) => ctx.lineTo(x * k, -r * k));
    for (let i = rings.length - 1; i >= 0; i--) ctx.lineTo(rings[i][0] * k, rings[i][1] * k); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(10,11,13,0.9)'; ctx.beginPath(); ctx.ellipse(rings[0][0] * k, 0, Math.max(1, 6 * k), 52 * k, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = rgba(shade(C.steel, 0.85)); ctx.lineWidth = lw(k, 1.1); ctx.beginPath();
  for (const s of [-1, 1]) { ctx.moveTo(rings[0][0] * k, s * rings[0][1] * k); rings.forEach(([x, r]) => ctx.lineTo(x * k, s * r * k)); }
  ctx.stroke();
  rings.forEach(([x, r], i) => {
    ctx.strokeStyle = rgba(shade(C.graphite, 1.3)); ctx.lineWidth = lw(k, 3.2 - i * 0.3);
    ctx.beginPath(); ctx.ellipse(x * k, 0, Math.max(1, r * 0.12 * k), r * k, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = rgba(C.orange, 0.0); // (no paint on the coils: bare metal)
    ctx.strokeStyle = rgba(shade(C.steel, 1.15), 0.6); ctx.lineWidth = lw(k, 0.6);
    ctx.beginPath(); ctx.ellipse(x * k, 0, Math.max(1, r * 0.12 * k), r * k, 0, -Math.PI / 2, Math.PI / 2, true); ctx.stroke();      // lit rim
  });
  // the reaction chamber and the reactor: a heavy drum with a coolant jacket
  cylH(ctx, -372, 0, 30, 22, shade(C.graphite, 1.2), k, { seg: 6 });
  cylH(ctx, -342, 0, 26, 30, C.steelD, k, { seg: 6.5, stringers: true });
  // its own radiators (the drive runs hot): short fins, a faint ember along their roots
  for (const s of [-1, 1]) {
    radiator(ctx, -338, s < 0 ? -52 : 15, 15, 37, k, { root: s < 0 ? 'bottom' : 'top' });
    ctx.fillStyle = 'rgba(90,40,30,0.35)'; ctx.fillRect(-338 * k, s * 15 * k - (s < 0 ? lw(k, 2) : 0), 16 * k, lw(k, 2));
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = lw(k, 0.3); for (let y = 20; y < 52; y += 5) { ctx.beginPath(); ctx.moveTo(-337 * k, s * y * k); ctx.lineTo(-324 * k, s * y * k); ctx.stroke(); }
  }
  // the shadow shield: a cone of tungsten and water between the reactor and everyone else
  ctx.fillStyle = rgba(shade(C.graphite, 0.95)); ctx.beginPath(); ctx.moveTo(-316 * k, -34 * k); ctx.lineTo(-302 * k, -12 * k); ctx.lineTo(-302 * k, 12 * k); ctx.lineTo(-316 * k, 34 * k); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.beginPath(); ctx.moveTo(-316 * k, -34 * k); ctx.lineTo(-302 * k, -12 * k); ctx.lineTo(-305 * k, -12 * k); ctx.lineTo(-318 * k, -32 * k); ctx.fill();
  stencil(ctx, 'DANGER · RADIATION', -309, 26, k, 2.2, [210, 200, 180], 0.6, 'center', true);
  ctx.restore();
}
// ---------------------------------------------------------------- the main radiators and the propellant tank farm
function tanks(ctx, k, t, f) {
  // power: four great solar array pairs (the classic station style, scaled up), on a boom off the spine, and a set of
  // plain rectangular radiator panels close to the spine for the habitat's heat
  const n = Math.max(1, Math.round(4 * f));
  for (const s of [-1, 1]) truss(ctx, -300, s * 6, -214, s * 6, 3, k, C.steelD);
  for (let i = 0; i < n; i++) {
    const x = -290 + i * 22;
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 2) * k, -7 * k, 4 * k, 14 * k);          // rotary joint
    solarArray(ctx, x, -7, 104 - i * 4, 8.5, k, -1); solarArray(ctx, x, 7, 104 - i * 4, 8.5, k, 1);
  }
  if (f < 0.25) return;
  // the tank farm: deuterium spheres outboard, helium-3 inboard (sage band), in a framed lattice, fed by manifolds
  const cols = Math.max(1, Math.round(7 * Math.min(1, (f - 0.2) / 0.8))), r = 7.2, X0 = -196, DX = 18.5;
  for (const s of [-1, 1]) truss(ctx, X0 - 10, s * 9, X0 + (cols - 1) * DX + 10, s * 9, 2.4, k, C.steel);
  for (let c = 0; c < cols; c++) for (const row of [-2, -1, 1, 2]) {
    const x = X0 + c * DX, y = row * 16 - Math.sign(row) * 1, he = Math.abs(row) === 1;
    pipe(ctx, x, Math.sign(row) * 9, x, y, k, 0.7, C.steelD);
    sphere(ctx, x, y, r, mix(C.silver, C.bone, 0.35), k);
    if (detail(k) > 0.05) { ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = lw(k, 0.15); ctx.beginPath(); ctx.ellipse(x * k, y * k, r * k, r * 0.28 * k, 0, 0, Math.PI); ctx.stroke(); }
    if (he) { ctx.fillStyle = rgba(C.he3, 0.9); ctx.beginPath(); ctx.ellipse(x * k, y * k, r * k, r * 0.18 * k, 0, 0, Math.PI); ctx.lineTo((x - r) * k, (y - 0.9) * k); ctx.ellipse(x * k, (y - 0.9) * k, r * k, r * 0.18 * k, 0, Math.PI, 0, true); ctx.fill(); }
    // the cradle ring each tank sits in
    ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.45); ctx.beginPath(); ctx.arc(x * k, y * k, (r + 0.6) * k, row < 0 ? 0.4 : Math.PI + 0.4, row < 0 ? Math.PI - 0.4 : Math.PI * 2 - 0.4); ctx.stroke();
  }
  if (cols >= 7) {
    // the outer frame members, top and bottom, like the rails of a rack
    for (const s of [-1, 1]) truss(ctx, X0 - 10, s * 42, X0 + 6 * DX + 10, s * 42, 2, k, C.steelD);
    for (let c = -0.5; c <= 6.5; c += 1) for (const s of [-1, 1]) pipe(ctx, X0 + c * DX, s * 9, X0 + c * DX, s * 42, k, 0.35, C.steel);
    stencil(ctx, 'HE-3 · DEUTERIUM', X0 + 3 * DX, -47, k, 3.2, [196, 200, 204], 0.75, 'center');
  }
}
// ---------------------------------------------------------------- the habitat: two counter-rotating cryo rings
function rings(ctx, k, t, f) {
  const R = 86, xs = [8, 82], RX = R * 0.3;
  // the hub: a long drum between the rings carrying the spin bearings, airlocks and the crew decks
  cylH(ctx, -48, 0, 186, 20, C.bone, k, { seg: 9, stringers: true, end: 'both' });
  stripe(ctx, -40, -3, 170, 0.8, k);
  windows(ctx, 100, -5.5, 8, 3.4, k, 1.2, 0.8, 7);
  xs.forEach((x, i) => {
    const ff = Math.max(0, Math.min(1, f * 2 - i)); if (ff <= 0) return;
    const spin = (i ? -1 : 1) * t * 0.06, ry = R * ff, rx = RX * ff;
    // the far half of the ring first, dimmer
    ringBand(ctx, x, rx, ry, 11, k, spin, false);
    // spokes: four trusses from the bearing collar to the rim, the far ones behind the hub
    for (let s = 0; s < 4; s++) { const a = spin + s * Math.PI / 2; if (Math.cos(a) >= 0) continue;
      truss(ctx, x, 0, x + Math.cos(a) * rx * 0.96, Math.sin(a) * ry * 0.96, 3.2, k, shade(C.steel, 0.6)); }
    cylH(ctx, x - 8, 0, 16, 24, C.graphite, k, { seg: 4 });
    for (const dx of [-8, 8]) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x + dx - 0.6) * k, -13 * k, 1.2 * k, 26 * k); }
    for (let s = 0; s < 4; s++) { const a = spin + s * Math.PI / 2; if (Math.cos(a) < 0) continue;
      truss(ctx, x, 0, x + Math.cos(a) * rx * 0.96, Math.sin(a) * ry * 0.96, 3.2, k, C.steel); }
    ringBand(ctx, x, rx, ry, 11, k, spin, true);
  });
  mark(ctx, 36, 5.4, 4, k); stencil(ctx, 'EXODUS', 47, 5.4, k, 4, [60, 62, 66], 0.8, 'center');
}
// a habitat ring as a band with depth: inner and outer edges, deck segments, cryo-bay windows on the near side
function ringBand(ctx, x, rx, ry, th, k, spin, front) {
  const a0 = front ? -Math.PI / 2 : Math.PI / 2, a1 = front ? Math.PI / 2 : Math.PI * 1.5;
  const col = front ? C.bone : shade(C.bone, 0.5);
  ctx.strokeStyle = rgba(col); ctx.lineWidth = lw(k, th);
  ctx.beginPath(); ctx.ellipse(x * k, 0, rx * k, ry * k, 0, a0, a1); ctx.stroke();
  // the band's shaded underside (outer edge) and lit inner lip
  ctx.strokeStyle = rgba(shade(col, 0.62)); ctx.lineWidth = lw(k, th * 0.35);
  ctx.beginPath(); ctx.ellipse(x * k, 0, (rx + th * 0.32) * k, (ry + th * 0.32) * k, 0, a0, a1); ctx.stroke();
  if (!front) return;
  ctx.strokeStyle = rgba(shade(C.bone, 1.12), 0.8); ctx.lineWidth = lw(k, th * 0.12);
  ctx.beginPath(); ctx.ellipse(x * k, 0, (rx - th * 0.4) * k, (ry - th * 0.4) * k, 0, a0, a1); ctx.stroke();
  for (let j = 0; j < 36; j++) {
    const a = spin + j / 36 * Math.PI * 2, c = Math.cos(a); if (c <= 0.08) continue;
    const px = x + c * rx, py = Math.sin(a) * ry;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(px * k - lw(k, th * 0.5), py * k - lw(k, 0.15), lw(k, th), lw(k, 0.3));
    ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.9 * c) : rgba(C.glass, 0.85);
    ctx.fillRect(px * k - lw(k, th * 0.18), py * k + lw(k, 0.6), lw(k, th * 0.36), lw(k, 1.2));
  }
}
// ---------------------------------------------------------------- the bridge section: command, cargo, comms
function bridge(ctx, k, t, f) {
  // cargo frames: colony kits and landers clamped around the spine
  const nC = Math.max(0, Math.round(4 * Math.min(1, f * 1.5)));
  for (let i = 0; i < nC; i++) {
    const x = 152 + i * 22;
    for (const s of [-1, 1]) {
      block(ctx, x, s < 0 ? -26 : 8, 18, 18, i % 2 ? shade(C.bone, 0.92) : C.graphite, k);
      if (detail(k) > 0.05) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect((x + 2) * k, (s < 0 ? -20 : 14) * k, 14 * k, lw(k, 0.4)); }
      stencil(ctx, `KIT ${i * 2 + (s > 0 ? 2 : 1)}`, x + 9, s < 0 ? -15 : 19, k, 3, i % 2 ? [60, 60, 60] : [190, 190, 185], 0.8, 'center');
    }
  }
  if (f < 0.5) return;
  // the command hull: a long pressurised body with a band of windows and the program stripe
  cylH(ctx, 238, 0, 56, 18, C.bone, k, { seg: 7, stringers: true });
  ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.moveTo(294 * k, -9 * k); ctx.quadraticCurveTo(306 * k, -7 * k, 306 * k, 0); ctx.quadraticCurveTo(306 * k, 7 * k, 294 * k, 9 * k); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.moveTo(294 * k, 3 * k); ctx.quadraticCurveTo(306 * k, 4 * k, 306 * k, 0); ctx.lineTo(306 * k, 0); ctx.quadraticCurveTo(306 * k, 7 * k, 294 * k, 9 * k); ctx.fill();
  stripe(ctx, 238, 4.5, 56, 0.7, k);
  mark(ctx, 248, -1, 4, k); stencil(ctx, 'GRIM FRONTIER · EXODUS', 252, -1, k, 1.8, [70, 70, 70], 0.8, 'left');
  windows(ctx, 280, -3.5, 4, 3, k, 2, 1.2, 3);
  ctx.fillStyle = rgba(C.glass); ctx.fillRect(298 * k, -4 * k, 5 * k, 3 * k);                       // the bridge windows
  // the comms mast: a big high-gain dish on a boom (for talking home across light years), and whips
  pipe(ctx, 262, -9, 262, -30, k, 0.9, C.steelD);
  dish(ctx, 262, -36, 9, k, -0.35);
  pipe(ctx, 276, -9, 276, -20, k, 0.3, C.steel); pipe(ctx, 282, -9, 282, -16, k, 0.3, C.steel);
  // the docking hub underneath, with a tug parked on it
  port(ctx, 250, 9, k, Math.PI / 2, 4);
  cylH(ctx, 244, 17.5, 12, 6, C.bone, k, { end: 'right' }); rcs(ctx, 246, 15, k); stripe(ctx, 244, 18.5, 12, 0.4, k);
}
// ---------------------------------------------------------------- the bow dust shield
function shield(ctx, k, t, f) {
  // seen a little from behind: the ribbed back of a great dish (like an umbrella's frame), its lit rim, and the layered
  // Whipple plates stacked on its face, the outermost scorched and pitted by the crossing
  const x = 324, R = 118 * Math.max(0.1, f), RX = 20 * Math.max(0.1, f);
  // the plates' edges, peeking past the rim on the bow side
  for (let i = 3; i >= 1; i--) { ctx.fillStyle = rgba(mix(C.bone, C.graphite, 0.2 + i * 0.12)); ctx.beginPath(); ctx.ellipse((x + 6 + i * 3.2) * k, 0, RX * 0.55 * k, R * (1 - i * 0.025) * k, 0, -Math.PI / 2, Math.PI / 2); ctx.fill(); }
  // the dish back: concave toward the ship, shaded, with radial ribs and two hoop rings
  const g = ctx.createLinearGradient((x - RX) * k, 0, (x + RX) * k, 0);
  g.addColorStop(0, rgba(shade(C.bone, 0.62))); g.addColorStop(0.55, rgba(shade(C.bone, 0.86))); g.addColorStop(1, rgba(shade(C.bone, 0.7)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x * k, 0, RX * k, R * k, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.ellipse(x * k, 0, RX * k, R * k, 0, 0, Math.PI * 2); ctx.clip();
  ctx.strokeStyle = rgba(shade(C.steel, 0.8), 0.8); ctx.lineWidth = lw(k, 0.9);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(x * k, 0); ctx.lineTo((x + Math.cos(a) * RX) * k, Math.sin(a) * R * k); ctx.stroke(); }
  for (const f2 of [0.42, 0.75]) { ctx.lineWidth = lw(k, 0.7); ctx.beginPath(); ctx.ellipse(x * k, 0, RX * f2 * k, R * f2 * k, 0, 0, Math.PI * 2); ctx.stroke(); }
  // panel tiles between the ribs: alternating tone so the surface reads as built, not poured
  if (detail(k) > 0.02) for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) {
    if (hash(i * 7 + j) < 0.6) continue;
    const a = (i + 0.5) / 16 * Math.PI * 2, rr = 0.25 + j * 0.28;
    ctx.fillStyle = `rgba(0,0,0,${0.05 + hash(i + j * 9) * 0.08})`; ctx.beginPath(); ctx.ellipse((x + Math.cos(a) * RX * rr) * k, Math.sin(a) * R * rr * k, RX * 0.1 * k, R * 0.09 * k, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // the heavy rim, lit along its upper-left edge
  ctx.strokeStyle = rgba(shade(C.bone, 0.9)); ctx.lineWidth = lw(k, 3.2); ctx.beginPath(); ctx.ellipse(x * k, 0, RX * k, R * k, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = rgba(shade(C.bone, 1.12), 0.8); ctx.lineWidth = lw(k, 1); ctx.beginPath(); ctx.ellipse(x * k, 0, (RX - 1) * k, (R - 1) * k, 0, Math.PI * 0.6, Math.PI * 1.4); ctx.stroke();
  // the hub where it mounts to the spine, and the four stays
  truss(ctx, 304, 0, x, 0, 6, k, C.steel); cylH(ctx, x - 6, 0, 8, 10, C.graphite, k, { seg: 3 });
  ctx.strokeStyle = rgba(C.steel); ctx.lineWidth = lw(k, 1.1);
  for (const s of [-1, 1]) for (const fr of [0.55, 0.92]) { ctx.beginPath(); ctx.moveTo((x - 8) * k, s * 4 * k); ctx.lineTo((x + Math.cos(Math.PI * 0.62) * RX * fr) * k, s * R * fr * 0.98 * k); ctx.stroke(); }
}
const DRAW = { keel, drive, tanks, rings, shield, bridge };

// ---------------------------------------------------------------- construction and ghosts
function ghost(ctx, id, k) {
  const [x0, x1] = SPAN[id];
  ctx.save(); ctx.setLineDash([lw(k, 4), lw(k, 3)]); ctx.strokeStyle = rgba(C.orange, 0.45); ctx.lineWidth = Math.max(0.8, 0.4 * k);
  if (id === 'keel') { ctx.strokeRect(x0 * k, -3.5 * k, (x1 - x0) * k, 7 * k); }
  else if (id === 'drive') { ctx.beginPath(); ctx.moveTo(-430 * k, -54 * k); ctx.lineTo(-372 * k, -18 * k); ctx.lineTo(-316 * k, -15 * k); ctx.lineTo(-316 * k, 15 * k); ctx.lineTo(-372 * k, 18 * k); ctx.lineTo(-430 * k, 54 * k); ctx.closePath(); ctx.stroke(); }
  else if (id === 'tanks') { ctx.strokeRect(-296 * k, -112 * k, 82 * k, 224 * k); ctx.strokeRect(-208 * k, -42 * k, 140 * k, 84 * k); }
  else if (id === 'rings') { for (const x of [8, 82]) { ctx.beginPath(); ctx.ellipse(x * k, 0, 11 * k, 88 * k, 0, 0, Math.PI * 2); ctx.stroke(); } ctx.strokeRect(-48 * k, -8 * k, 186 * k, 16 * k); }
  else if (id === 'bridge') { ctx.strokeRect(152 * k, -26 * k, 86 * k, 52 * k); ctx.strokeRect(238 * k, -9 * k, 68 * k, 18 * k); }
  else if (id === 'shield') { ctx.beginPath(); ctx.ellipse(318 * k, 0, 12 * k, 118 * k, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();
}
// the work site around the section being built: a scaffold box, drones, weld sparks
function scaffold(ctx, id, k, t, f) {
  const [x0, x1] = SPAN[id], xb = x0 + (x1 - x0) * f, top = id === 'tanks' ? -115 : id === 'rings' ? -92 : id === 'shield' ? -122 : -48;
  // corner posts and a couple of working platforms, not a cage
  ctx.strokeStyle = rgba(C.steel, 0.4); ctx.lineWidth = lw(k, 0.35);
  for (const x of [x0, x1]) { ctx.beginPath(); ctx.moveTo(x * k, top * k); ctx.lineTo(x * k, -top * k); ctx.stroke(); }
  for (const y of [top, -top, top * 0.5, -top * 0.5]) { ctx.beginPath(); ctx.moveTo(x0 * k, y * k); ctx.lineTo(x1 * k, y * k); ctx.stroke(); }
  ctx.strokeStyle = rgba(C.orange, 0.5); ctx.lineWidth = lw(k, 0.6); ctx.beginPath(); ctx.moveTo(xb * k, top * k); ctx.lineTo(xb * k, -top * k); ctx.stroke();   // the build front
  for (let i = 0; i < 6; i++) {
    const a = t * 0.3 + i * 1.7, dx = xb + Math.sin(a) * 18, dy = Math.cos(a * 0.8 + i) * -top * 0.8;
    ctx.fillStyle = rgba(C.bone); ctx.fillRect(dx * k - lw(k, 1), dy * k - lw(k, 0.6), lw(k, 2), lw(k, 1.2));
    if (Math.sin(t * 9 + i * 3) > 0.6) { ctx.fillStyle = 'rgba(255,240,210,0.95)'; ctx.fillRect((dx + 1.5) * k, dy * k, lw(k, 0.7), lw(k, 0.7)); }
  }
}
function lights(ctx, k, t) {
  navLight(ctx, 306, 0, k, 'strobe', t, 0); navLight(ctx, 240, -9.5, k, 'red', t, 0); navLight(ctx, 240, 9.5, k, 'green', t, 1);
  navLight(ctx, -296, -112, k, 'red', t, 2); navLight(ctx, -296, 112, k, 'green', t, 3); navLight(ctx, -430, 0, k, 'strobe', t, 0.7);
}

// v8: traffic and moving parts around it
export function drawArk3(ctx, k, st) {
  drawArk3_(ctx, k, st);
  if (style() >= 9) { const T = time(); 
    // construction tugs bring structure to the build front: each docks a segment, the segment stays, the tug goes back
    for (let i = 0; i < 3; i++) { const tx = [-190, -40, 110][i], ty = [-16, 16, -16][i], r = dockRun(T, { from: [-420, ty * 2], near: [tx - 12, ty], dock: [tx - 3.6, ty], away: [-420, ty * 3], off: i * 13 });
      const carry = r.phase === 'in' || r.phase === 'final';
      ctx.save(); ctx.globalAlpha *= carry ? r.fade : r.phase === 'out' ? Math.max(0, 1 - r.u * 1.4) : 1;
      truss(ctx, (carry ? r.x : tx - 3.6) + 1.2, (carry ? r.y : ty), (carry ? r.x : tx - 3.6) + 7, (carry ? r.y : ty), 1.2, k, C.steel); ctx.restore();
      ctx.save(); ctx.globalAlpha *= r.fade; tug(ctx, r.x, r.y, k, 0, 1.2); ctx.restore(); } }
  else if (style() >= 8) { const T = time(); for (let i = 0; i < 3; i++) { const u = (T * 0.012 + i / 3) % 1; tug(ctx, -320 + u * 640, (i - 1) * 26 + Math.sin(T * 0.2 + i) * 3, k, 0, 1.2); } }
}

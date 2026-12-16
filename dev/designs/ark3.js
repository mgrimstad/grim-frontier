// Proposed: the Exodus Ark. A 780 m interstellar colony ship in the lineage of the Venture Star (Avatar), Discovery One
// (2001) and the Endurance (Interstellar): everything hangs off one long tensioned spine, the dangerous end (the fusion
// drive) as far from the people as possible behind a shadow shield, heat dumped by enormous radiators, the colonists
// asleep in two counter-rotating rings, and a layered dust shield on the bow for the crossing.
// Stern (drive) at the left, bow (shield) at the right. Units: metres, x from -440 to +340, y centred on the spine.
import { bell, solarArray, mark, C, rgba, mix, shade, lw, detail, cylH, sphere, truss, radiator, solarWing, dish, port, rcs, navLight, windows, stencil, stripe, foil, ring, cable, block, pipe, hash, night, style, time, tug, vapor, dockRun, pod, navLight as nl9 } from '../kit.js';

export const ARK_SECTIONS = ['keel', 'drive', 'tanks', 'rings', 'shield', 'bridge'];
const SPAN = { keel: [-330, 316], drive: [-440, -300], tanks: [-210, -60], rings: [-50, 140], shield: [316, 362], bridge: [150, 296] };
export const ARK_BOX = { left: -440, right: 362, top: -125, bottom: 125 };

// state: { built: number of sections finished, cur: index under construction or -1, prog 0..1, t, blueprint: bool }
function drawArk3_(ctx, k, st) {
  const t = st.t || 0, built = st.built || 0;
  const show = i => st.blueprint ? 'ghost' : i < built ? 'done' : i === st.cur ? 'build' : 'none';
  // ghost outlines of everything not yet built, so the shape of the whole ship is always readable
  ARK_SECTIONS.forEach((id, i) => { const s = show(i); if (s === 'ghost' || s === 'none' && st.ghosts !== false) ghost(ctx, id, k); });
  // the keel first (everything mounts to it), then the rest back to front
  const order = ['keel', 'drive', 'tanks', 'rings', 'bridge', 'shield'];
  { const i = ARK_SECTIONS.indexOf('rings'), s = show(i); if (s === 'done') ringsBack(ctx, k, t, 1); else if (s === 'build') ringsBack(ctx, k, t, st.prog ?? 0.5); }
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
  if (detail(k) > 0.03) {
    // a cable tray along the spine with its clamps, a handrail, segment numbers and work lights
    ctx.fillStyle = 'rgba(30,32,36,0.85)'; ctx.fillRect(x0 * k, 4.4 * k, (xe - x0) * k, lw(k, 0.9));
    ctx.fillStyle = rgba(C.gold, 0.8); for (let x = x0 + 6; x < xe; x += 12) ctx.fillRect(x * k, 4.2 * k, lw(k, 0.5), lw(k, 1.3));
    ctx.strokeStyle = rgba(C.gold, 0.7); ctx.lineWidth = lw(k, 0.3); ctx.beginPath(); ctx.moveTo(x0 * k, -4.6 * k); ctx.lineTo(xe * k, -4.6 * k); ctx.stroke();
    for (let x = x0 + 20, n = 1; x < xe - 10; x += 60, n++) { stencil(ctx, `S${String(n).padStart(2, '0')}`, x, 1.2, k, 1.6, [180, 180, 176], 0.7, 'center');
      ctx.fillStyle = night() > 0.3 ? 'rgba(255,240,210,0.95)' : 'rgba(230,226,214,0.8)'; ctx.fillRect((x + 8) * k, -5.4 * k, lw(k, 0.8), lw(k, 0.5)); }
  }
  for (let x = x0 + 40; x < xe - 10; x += 80) {
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 1.5) * k, -9 * k, 3 * k, 18 * k);                 // outrigger frames
    if (x + 80 < xe) { cable(ctx, x, -9, x + 80, -9, k, 0.8, [90, 94, 100], 0.25); cable(ctx, x, 9, x + 80, 9, k, -0.8, [90, 94, 100], 0.25); }
  }
}
// ---------------------------------------------------------------- the fusion drive
function drive(ctx, k, t, f) {
  const cx = -372;
  ctx.save(); if (f < 1) { ctx.beginPath(); ctx.rect(-445 * k, -130 * k, (-300 + 445) * k * Math.max(0.15, f) + 0, 260 * k); ctx.clip(); }
  // the drive, modelled on real fusion-propulsion studies (Daedalus, the Direct Fusion Drive): a long reaction chamber
  // wound with superconducting coil bands, a SHORT open magnetic nozzle of three free-standing coil rings held by
  // struts (no solid bell: the field is the nozzle), a faint pilot plasma at the throat, gimballed vernier pods
  const ax = -372;
  // nozzle coils: three rings on four longitudinal struts, plenty of empty space between them
  const rings = [[-418, 30], [-404, 25], [-390, 20]];
  ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 1.2); ctx.beginPath();
  for (const s2 of [-1, -0.45, 0.45, 1]) { ctx.moveTo(ax * k, s2 * 15 * k); ctx.lineTo(rings[0][0] * k, s2 * rings[0][1] * k); } ctx.stroke();
  // pilot plasma: a narrow violet-blue jet through the rings, pulsing gently
  { const pl = 0.55 + 0.15 * Math.sin(t * 2.3), jg = ctx.createLinearGradient(ax * k, 0, -440 * k, 0);
    jg.addColorStop(0, `rgba(190,170,255,${0.75 * pl})`); jg.addColorStop(0.5, `rgba(120,140,255,${0.3 * pl})`); jg.addColorStop(1, 'rgba(120,140,255,0)');
    ctx.fillStyle = jg; ctx.beginPath(); ctx.moveTo(ax * k, -3.2 * k); ctx.lineTo(-440 * k, -9 * k); ctx.lineTo(-440 * k, 9 * k); ctx.lineTo(ax * k, 3.2 * k); ctx.closePath(); ctx.fill();
    const cg = ctx.createRadialGradient(ax * k, 0, 0, ax * k, 0, 9 * k); cg.addColorStop(0, `rgba(235,225,255,${0.9 * pl})`); cg.addColorStop(1, 'rgba(160,150,255,0)'); ctx.fillStyle = cg; ctx.fillRect((ax - 9) * k, -9 * k, 18 * k, 18 * k); }
  rings.forEach(([x, r], i) => {
    // each coil: a thick torus seen nearly edge-on, a cryostat jacket, a lit rim, a bracket at top and bottom
    ctx.strokeStyle = rgba(shade(C.graphite, 1.25)); ctx.lineWidth = lw(k, 3.4);
    ctx.beginPath(); ctx.ellipse(x * k, 0, Math.max(1, r * 0.14 * k), r * k, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = rgba(shade(C.bone, 0.85), 0.9); ctx.lineWidth = lw(k, 1);
    ctx.beginPath(); ctx.ellipse(x * k, 0, Math.max(1, r * 0.14 * k), r * k, 0, -Math.PI / 2, Math.PI / 2, true); ctx.stroke();
    ctx.fillStyle = rgba(C.orange); ctx.fillRect((x - 0.8) * k, (-r - 1.6) * k, 1.6 * k, 1.2 * k);
    ctx.fillStyle = rgba(C.steelD); for (const s2 of [-1, 1]) ctx.fillRect((x - 1.6) * k, (s2 * r - 1.2) * k, 3.2 * k, 2.4 * k);
  });
  // vernier pods: four small gimballed engines on outriggers, for steering and backup
  for (const s2 of [-1, 1]) { truss(ctx, -350, s2 * 16, -368, s2 * 34, 1.6, k, C.steelD);
    cylH(ctx, -376, s2 * 34, 10, 5, C.bone, k, { seg: 5, end: 'right' }); stripe(ctx, -376, s2 * 34 + 1.4, 10, 0.4, k);
    ctx.save(); ctx.translate(-376 * k, s2 * 34 * k); ctx.rotate(-Math.PI / 2); bell(ctx, 0, 0, 1.4, 3.2, 4.6, k); ctx.restore(); }
  // the reaction chamber and the reactor: a heavy drum with a coolant jacket
  cylH(ctx, -372, 0, 30, 26, C.bone, k, { seg: 6, end: 'left' });
  for (let x = -369; x < -344; x += 5) { ctx.fillStyle = rgba(shade(C.graphite, 1.2)); ctx.fillRect(x * k, -14 * k, 2.2 * k, 28 * k); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x * k, -14 * k, 2.2 * k, lw(k, 0.5)); }   // coil bands
  for (const s2 of [-1, 1]) pipe(ctx, -370, s2 * 12.4, -344, s2 * 12.4, k, 0.6, C.steel);                              // cryo lines
  stencil(ctx, 'D-He3 REACTION CHAMBER', -357, 0.8, k, 1.6, [70, 70, 70], 0.8, 'center');
  if (detail(k) > 0.03) {        // coolant lines along the chamber and hazard bands at its ends
    for (const y of [-12.5, 12.5]) pipe(ctx, -372, y, -316, y, k, 0.7, C.steelD);
    for (const x of [-370, -350, -330]) for (const y of [-12.5, 12.5]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 0.8) * k, (y - 1) * k, 1.6 * k, 2 * k); }
    ctx.fillStyle = rgba(C.hazard, 0.85); for (const x of [-372, -319]) ctx.fillRect(x * k, -15 * k, 1.4 * k, 30 * k);
  }
  cylH(ctx, -342, 0, 26, 30, C.steelD, k, { seg: 6.5, stringers: true });
  // its own radiators (the drive runs hot): short fins, a faint ember along their roots
  for (const s of [-1, 1]) {
    radiator(ctx, -338, s < 0 ? -52 : 15, 15, 37, k, { root: s < 0 ? 'bottom' : 'top' });
    ctx.fillStyle = 'rgba(90,40,30,0.35)'; ctx.fillRect(-338 * k, s * 15 * k - (s < 0 ? lw(k, 2) : 0), 16 * k, lw(k, 2));
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = lw(k, 0.3); for (let y = 20; y < 52; y += 5) { ctx.beginPath(); ctx.moveTo(-337 * k, s * y * k); ctx.lineTo(-324 * k, s * y * k); ctx.stroke(); }
  }
  // the shadow shield: a cone of tungsten and water between the reactor and everyone else
  [[-316, 34], [-311, 26], [-306, 18]].forEach(([x, h], i) => { ctx.fillStyle = rgba(shade(C.graphite, 1.05 - i * 0.08)); ctx.fillRect(x * k, -h * k, 5 * k, 2 * h * k); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x * k, -h * k, 5 * k, lw(k, 0.6)); });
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
    if (detail(k) > 0.05) {     // a weld seam round the equator, the fill valve box on the manifold, and a contents label
      ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = lw(k, 0.12); ctx.beginPath(); ctx.moveTo(x * k, (y - r) * k); ctx.lineTo(x * k, (y + r) * k); ctx.stroke();
      block(ctx, x - 1.2, Math.sign(row) * 9 + (row < 0 ? -2.4 : 0.4) + (row < 0 ? 0 : 0), 2.4, 2, C.graphite, k);
      stencil(ctx, he ? 'He-3' : 'D2', x, y + 1.4, k, 1.5, [90, 92, 96], 0.7, 'center');
    }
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
const RING_R = 86, RING_XS = [8, 82];
// the far halves of the rings and their far spokes: drawn before the keel and the hub drum, so the back of each ring
// passes behind the ship's body (and each spoke goes behind it as it turns away)
function ringsBack(ctx, k, t, f) {
  const R = RING_R, RX = R * 0.3;
  RING_XS.forEach((x, i) => {
    const ff = Math.max(0, Math.min(1, f * 2 - i)); if (ff <= 0) return;
    const spin = (i ? -1 : 1) * t * 0.06, ry = R * ff, rx = RX * ff;
    ringBand(ctx, x, rx, ry, 11, k, spin, false);
    for (let s = 0; s < 4; s++) { const a = spin + s * Math.PI / 2; if (Math.cos(a) >= 0) continue;
      truss(ctx, x + Math.cos(a) * 4, Math.sin(a) * 12, x + Math.cos(a) * rx * 0.96, Math.sin(a) * ry * 0.96, 3.2, k, shade(C.steel, 0.55)); }
  });
}
function rings(ctx, k, t, f) {
  const R = RING_R, xs = RING_XS, RX = R * 0.3;
  // the hub: a long drum between the rings carrying the spin bearings, airlocks and the crew decks
  cylH(ctx, -48, 0, 186, 20, C.bone, k, { seg: 9, stringers: true, end: 'both' });
  { const g = ctx.createLinearGradient(0, -10 * k, 0, 10 * k); g.addColorStop(0.55, 'rgba(10,12,18,0)'); g.addColorStop(1, 'rgba(10,12,18,0.3)'); ctx.fillStyle = g; ctx.fillRect(-48 * k, -10 * k, 186 * k, 20 * k); }
  stripe(ctx, -40, -3, 170, 0.8, k);
  windows(ctx, 100, -5.5, 8, 3.4, k, 1.2, 0.8, 7);
  if (detail(k) > 0.03) {
    // a handrail along the crown, an airlock with its hatch ring, small RCS and a couple of work lights
    ctx.strokeStyle = rgba(C.gold, 0.85); ctx.lineWidth = lw(k, 0.35); ctx.beginPath(); ctx.moveTo(-44 * k, -10.6 * k); ctx.lineTo(134 * k, -10.6 * k); ctx.stroke();
    for (let x = -44; x <= 134; x += 6) { ctx.fillStyle = rgba(C.gold, 0.8); ctx.fillRect(x * k, -10.6 * k, lw(k, 0.3), lw(k, 0.8)); }
    block(ctx, 118, -15, 10, 5, shade(C.bone, 0.9), k); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(118 * k, -10.2 * k, 10 * k, lw(k, 0.6));
    ctx.strokeStyle = rgba(C.graphite); ctx.lineWidth = lw(k, 0.6); ctx.beginPath(); ctx.arc(123 * k, -12.5 * k, 1.6 * k, 0, Math.PI * 2); ctx.stroke();
    stencil(ctx, 'AIRLOCK 2', 123, -16.2, k, 1.2, [200, 196, 186], 0.7, 'center');
    for (const x of [-30, 50, 130]) { rcs(ctx, x, 9.2, k); }
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let x = -48 + 9; x < 138; x += 9) ctx.fillRect(x * k, 6 * k, lw(k, 0.3), 4 * k);
  }
  xs.forEach((x, i) => {
    const ff = Math.max(0, Math.min(1, f * 2 - i)); if (ff <= 0) return;
    const spin = (i ? -1 : 1) * t * 0.06, ry = R * ff, rx = RX * ff;
    cylH(ctx, x - 8, 0, 16, 24, C.graphite, k, { seg: 4 });
    for (const dx of [-8, 8]) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x + dx - 0.6) * k, -13 * k, 1.2 * k, 26 * k); }
    for (let s = 0; s < 4; s++) { const a = spin + s * Math.PI / 2; if (Math.cos(a) < 0) continue;
      truss(ctx, x + Math.cos(a) * 4, Math.sin(a) * 12, x + Math.cos(a) * rx * 0.96, Math.sin(a) * ry * 0.96, 3.2, k, C.steel); }
    ringBand(ctx, x, rx, ry, 11, k, spin, true);
  });
  mark(ctx, 36, 5.4, 4, k); stencil(ctx, 'EXODUS', 47, 5.4, k, 4, [60, 62, 66], 0.8, 'center');
  // now and then a spacewalk on the hub drum: a crew member on a tether works along it from the airlock and back
  if (f > 0.3 && detail(k) > 0.02) {
    const P = 110, ph = ((t % P) + P) % P;
    if (ph < 70) { const u = ph / 70, ax = 120 - Math.sin(u * Math.PI) * 60, ay = -11.5;
      ctx.strokeStyle = 'rgba(230,230,224,0.8)'; ctx.lineWidth = lw(k, 0.15); ctx.beginPath(); ctx.moveTo(120 * k, -10 * k); ctx.quadraticCurveTo(((120 + ax) / 2) * k, -13 * k, ax * k, ay * k); ctx.stroke();
      ctx.fillStyle = '#ecebe6'; ctx.fillRect((ax - 0.5) * k, (ay - 2) * k, 1 * k, 1.6 * k); ctx.beginPath(); ctx.arc(ax * k, (ay - 2.5) * k, 0.55 * k, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(214,164,60,0.95)'; ctx.beginPath(); ctx.arc((ax + 0.15) * k, (ay - 2.5) * k, 0.33 * k, -1.2, 1.2); ctx.fill(); }
  }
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
    if (j % 6 === 2) {
      // a greenhouse bay: crops under pink grow-lights, the farms that feed the crossing
      ctx.fillStyle = `rgba(30,24,36,${0.9 * c})`; ctx.fillRect(px * k - lw(k, th * 0.34), py * k - lw(k, 2.2), lw(k, th * 0.68), lw(k, 5));
      ctx.fillStyle = `rgba(255,120,220,${0.6 * c})`; ctx.fillRect(px * k - lw(k, th * 0.3), py * k - lw(k, 1.9), lw(k, th * 0.6), lw(k, 2.6));
      ctx.fillStyle = `rgba(90,170,80,${0.95 * c})`; ctx.fillRect(px * k - lw(k, th * 0.3), py * k + lw(k, 0.7), lw(k, th * 0.6), lw(k, 1.8));
      continue;
    }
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
  // the flight deck: a tapered nose ending in a flat forward bulkhead, so the ship clearly stops here
  const ng = ctx.createLinearGradient(0, -9 * k, 0, 9 * k); ng.addColorStop(0, rgba(shade(C.bone, 0.95))); ng.addColorStop(0.3, rgba(shade(C.bone, 1.04))); ng.addColorStop(1, rgba(shade(C.bone, 0.62)));
  ctx.fillStyle = ng; ctx.beginPath(); ctx.moveTo(294 * k, -9 * k); ctx.lineTo(304 * k, -6 * k); ctx.lineTo(308 * k, -5 * k); ctx.lineTo(308 * k, 5 * k); ctx.lineTo(304 * k, 6 * k); ctx.lineTo(294 * k, 9 * k); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect(307.4 * k, -5 * k, 0.8 * k, 10 * k);                // forward bulkhead ring
  stripe(ctx, 238, 4.5, 56, 0.7, k);
  mark(ctx, 248, -1, 4, k); stencil(ctx, 'GRIM FRONTIER · EXODUS', 252, -1, k, 1.8, [70, 70, 70], 0.8, 'left');
  windows(ctx, 280, -3.5, 4, 3, k, 2, 1.2, 3);
  // the bridge windows: a slanted band wrapping the upper nose, with mullions
  ctx.fillStyle = rgba(C.glass); ctx.beginPath(); ctx.moveTo(296 * k, -6.8 * k); ctx.lineTo(303.5 * k, -4.8 * k); ctx.lineTo(303.5 * k, -2 * k); ctx.lineTo(296 * k, -3.2 * k); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(C.bone); for (const wx of [298.5, 301]) ctx.fillRect(wx * k, -6.4 * k, lw(k, 0.35), 4 * k);
  if (night() > 0.3) { ctx.fillStyle = rgba(C.warm, 0.6); ctx.beginPath(); ctx.moveTo(296 * k, -6.8 * k); ctx.lineTo(303.5 * k, -4.8 * k); ctx.lineTo(303.5 * k, -2 * k); ctx.lineTo(296 * k, -3.2 * k); ctx.closePath(); ctx.fill(); }
  // the shield neck: a narrow graphite boom from the bulkhead out to the shield, a collar, the umbilical tray
  cylH(ctx, 308, 0, 22, 5, C.graphite, k, { seg: 5.5 }); ctx.fillStyle = rgba(C.steelD); ctx.fillRect(318 * k, -3.6 * k, 1.4 * k, 7.2 * k);
  ctx.fillStyle = rgba(C.orange); ctx.fillRect(308.5 * k, 1.6 * k, 21 * k, lw(k, 0.35));
  // the comms mast: a big high-gain dish on a boom (for talking home across light years), and whips
  pipe(ctx, 262, -9, 262, -30, k, 0.9, C.steelD);
  dish(ctx, 262, -36, 9, k, -0.35);
  pipe(ctx, 276, -9, 276, -20, k, 0.3, C.steel); pipe(ctx, 282, -9, 282, -16, k, 0.3, C.steel);
  if (detail(k) > 0.03) {        // RCS blocks at the hull's corners, and two sensor booms with lights at their tips
    for (const x of [240, 290]) for (const y of [-9.2, 9.2]) rcs(ctx, x, y, k);
    pipe(ctx, 290, 9, 298, 20, k, 0.3, C.steel); pipe(ctx, 286, -9, 296, -22, k, 0.3, C.steel);
    navLight(ctx, 298, 20.5, k, 'green', t, 2); navLight(ctx, 296, -22.5, k, 'red', t, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; for (let x = 245; x < 294; x += 7) ctx.fillRect(x * k, -9 * k, lw(k, 0.25), 18 * k);
  }
  // the docking hub underneath, with a tug parked on it
  port(ctx, 250, 9, k, Math.PI / 2, 4);
  cylH(ctx, 244, 17.5, 12, 6, C.bone, k, { end: 'right' }); rcs(ctx, 246, 15, k); stripe(ctx, 244, 18.5, 12, 0.4, k);
}
// ---------------------------------------------------------------- the bow dust shield
function shield(ctx, k, t, f) {
  // seen a little from behind: the ribbed back of a great dish (like an umbrella's frame), its lit rim, and the layered
  // Whipple plates stacked on its face, the outermost scorched and pitted by the crossing
  const x = 344, R = 118 * Math.max(0.1, f), RX = 14 * Math.max(0.1, f);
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
  if (detail(k) > 0.02) {        // the rim's bolted segments
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; ctx.fillRect((x + Math.cos(a) * RX) * k - lw(k, 0.4), Math.sin(a) * R * k - lw(k, 0.2), lw(k, 0.8), lw(k, 0.4)); }
  }
  // the hub where it mounts to the spine, and the four stays
  cylH(ctx, 330, 0, x - 330, 9, C.graphite, k, { seg: 3, end: 'left' }); ctx.fillStyle = rgba(C.steelD); ctx.fillRect(329 * k, -5.5 * k, 1.6 * k, 11 * k);
  ctx.strokeStyle = rgba(C.steel); ctx.lineWidth = lw(k, 1.1);
  for (const s of [-1, 1]) for (const fr of [0.55, 0.92]) { ctx.beginPath(); ctx.moveTo(331 * k, s * 4.5 * k); ctx.lineTo((x + Math.cos(Math.PI * 0.62) * RX * fr) * k, s * R * fr * 0.98 * k); ctx.stroke(); }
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

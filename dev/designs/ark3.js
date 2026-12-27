// Proposed: the Exodus Ark. A 780 m interstellar colony ship in the lineage of the Venture Star (Avatar), Discovery One
// (2001) and the Endurance (Interstellar): everything hangs off one long tensioned spine, the dangerous end (the fusion
// drive) as far from the people as possible behind a shadow shield, heat dumped by enormous radiators, the colonists
// asleep in two counter-rotating rings, a cluster of eight geodesic depot spheres whose bays hold the stockpile the Ark
// leaves with (He-3, propellant, the last sleepers), and a stand-off Whipple dust shield on the bow for the crossing.
// Stern (drive) at the left, bow (shield) at the right. Units: metres, x from -440 to +386, y centred on the spine.
import { drawGeoSphere, depotLights, drawTender, bayAt, TENDER_CAS } from '../../js/depot.js';
import { bell, solarArray, mark, C, rgba, mix, shade, lw, detail, cylH, sphere, truss, radiator, solarWing, dish, port, rcs, navLight, windows, stencil, stripe, foil, ring, cable, block, pipe, hash, night, style, time, tug, vapor, dockRun, pod, navLight as nl9, glow } from '../kit.js';
import { ENGINES } from './arkengines.js';

export const ARK_SECTIONS = ['keel', 'drive', 'tanks', 'rings', 'shield', 'bridge'];
const SPAN = { keel: [-330, 316], drive: [-440, -300], tanks: [-210, -60], rings: [-50, 140], shield: [316, 386], bridge: [150, 296] };
export const ARK_BOX = { left: -440, right: 386, top: -125, bottom: 125 };

// state: { built: number of sections finished, cur: index under construction or -1, prog 0..1, t, blueprint: bool }
function drawArk3_(ctx, k, st) {
  const t = st.t || 0, built = st.built || 0;
  // (st.order: the sections in the order they are built, when that differs from the drawing's own list)
  const at = i => st.order ? st.order.indexOf(ARK_SECTIONS[i]) : i;
  const show = i => st.blueprint ? 'ghost' : at(i) < built ? 'done' : at(i) === st.cur ? 'build' : 'none';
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
  if (!st.blueprint) exterior(ctx, k, t, ARK_SECTIONS.map((id, i) => show(i) === 'done' ? id : null).filter(Boolean), ARK_SECTIONS.find((id, i) => show(i) === 'build'));
  if (built >= 6 && !st.blueprint) lights(ctx, k, t);
}

// ---------------------------------------------------------------- exterior lighting
// Floodlights on the finished sections wash the hull with warm pools (soft cones from lamp heads on the spine and the
// section frames), beacons blink at the ends of what is built, and the build front has its work lights and a strobe.
// Soft by day, the main light at night. (A report asked for exterior lighting on the Ark: under construction it went
// dark at night apart from its windows.)
const FLOODS = {        // [lamp x, lamp y, aim x, aim y, reach] in Ark units
  keel: [[-250, -4.5, -236, -40, 40], [-250, 4.5, -236, 40, 40], [0, -4.5, 16, -36, 36], [100, 4.5, 112, 36, 36], [200, -4.5, 214, -30, 32]],
  drive: [[-300, -10, -350, -70, 70], [-300, 10, -350, 70, 70], [-430, 0, -470, 0, 34]],
  tanks: [[-200, -4.5, -160, -46, 52], [-70, 4.5, -110, 46, 52]],
  rings: [[-44, -4.5, -20, -60, 64], [134, 4.5, 110, 60, 64]],
  bridge: [[154, -6, 190, -26, 40], [292, 6, 260, 24, 36]],
  shield: [[318, -6, 350, -40, 44], [318, 6, 350, 40, 44]] };
function exterior(ctx, k, t, done, building) {
  const nf = Math.max(0, Math.min(1, night())), a = 0.2 + 0.7 * nf;
  if (!done.length && !building) return;
  // (pools, not beams: in vacuum a floodlight shows only on what it lights. Drawn with 'overlay', so the hull it falls
  // on brightens and warms while the black of space behind stays black)
  ctx.save(); ctx.globalCompositeOperation = 'overlay';
  for (const id of done) for (const [lx, ly, ax, ay, reach] of FLOODS[id] || []) {
    const mx = (lx + ax * 2) / 3, my = (ly + ay * 2) / 3, g = ctx.createRadialGradient(mx * k, my * k, 0, mx * k, my * k, reach * k);
    g.addColorStop(0, `rgba(255,226,172,${Math.min(1, a * 1.3)})`); g.addColorStop(0.6, `rgba(255,214,160,${a * 0.7})`); g.addColorStop(1, 'rgba(255,200,140,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx * k, my * k, reach * k, 0, 7); ctx.fill();
  }
  // the build front: work lights flickering over the scaffold
  if (building && SPAN[building]) { const [x0, x1] = SPAN[building], cx = (x0 + x1) / 2, R = (x1 - x0) * 0.6;
    const f = 0.85 + 0.15 * Math.sin(t * 7.3) * Math.sin(t * 3.1), g = ctx.createRadialGradient(cx * k, 0, 0, cx * k, 0, R * k);
    g.addColorStop(0, `rgba(255,236,200,${(0.1 + 0.3 * nf) * f})`); g.addColorStop(1, 'rgba(255,220,170,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx * k, 0, R * k, 0, 7); ctx.fill(); }
  ctx.restore();
  // the lamp heads, and beacons at the ends of what is built (the finished ship has its own set: see lights)
  for (const id of done) for (const [lx, ly, ax, ay] of FLOODS[id] || []) { const s = Math.max(1.6, 1.3 * k); ctx.fillStyle = 'rgba(70,72,78,0.9)'; ctx.fillRect(lx * k - s / 2, ly * k - s / 2, s, s); ctx.fillStyle = glow([255, 238, 200]); const s2 = s * 0.55; ctx.fillRect(lx * k + (ax - lx) / Math.hypot(ax - lx, ay - ly) * s * 0.4 - s2 / 2, ly * k + (ay - ly) / Math.hypot(ax - lx, ay - ly) * s * 0.4 - s2 / 2, s2, s2); }
  if (done.length < ARK_SECTIONS.length) {
    const xs = [...done, building].filter(Boolean).flatMap(id => SPAN[id]), lo = Math.min(...xs), hi = Math.max(...xs);
    navLight(ctx, lo, -6, k, 'red', t, 0.4); navLight(ctx, lo, 6, k, 'green', t, 1.3); navLight(ctx, hi, 0, k, 'strobe', t, 0.2);
    if (building && SPAN[building]) navLight(ctx, (SPAN[building][0] + SPAN[building][1]) / 2, -8, k, 'strobe', t, 0.9);
  }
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
  const opt = ENGINES[ENGINE];
  if (opt) { ctx.save(); if (f < 1) { ctx.beginPath(); ctx.rect(-640 * k, -200 * k, 340 * k * Math.max(0.15, f), 400 * k); ctx.clip(); } opt.draw(ctx, k, t, LIVE, RAD); ctx.restore(); return; }
  ctx.save(); if (f < 1) { ctx.beginPath(); ctx.rect(-445 * k, -130 * k, (-300 + 445) * k * Math.max(0.15, f) + 0, 260 * k); ctx.clip(); }
  // A pulsed fusion drive after the British Interplanetary Society's Project Daedalus: D-He3 pellets are shot down an
  // injector into a hemispherical reaction chamber that opens aft, ringed by electron-beam igniters; each pellet fuses
  // in a flash at the chamber's focus and the field coil at its mouth turns the blast into thrust. The chamber rides
  // on Orion-style shock absorbers that take up every pulse.
  const R = 34, MX = -398, P = 0.62;                                                  // chamber radius, mouth plane, pulse period (s)
  const fire = LIVE;                                                                  // the drive is cold until the whole ship is finished
  const ph = ((t % P) + P) % P / P, rec = fire ? 0.9 * (1 - ph) ** 3 : 0;               // recoil: kicked forward on each pulse, eased back
  const hot = fire ? (1 - ph) ** 2 : 0, CORE = [255, 250, 238], FR = [150, 200, 255];
  const glow = (x, y, r, a, c = CORE, c2 = FR) => { const g = ctx.createRadialGradient(x * k, y * k, 0, x * k, y * k, r * k); g.addColorStop(0, rgba(c, a)); g.addColorStop(0.35, rgba(c2, a * 0.45)); g.addColorStop(1, rgba(c2, 0)); ctx.fillStyle = g; ctx.fillRect((x - r) * k, (y - r) * k, 2 * r * k, 2 * r * k); };
  // ---- exhaust, drawn first so the hardware sits over it: a faint steady column plus the last few pulses flying out
  if (fire) { // a narrow, faint stream: soft-edged (a vertical falloff), fading with distance; no hard outline to read as a cone
    for (const [hh, al] of [[9, 0.07], [5, 0.1], [2.2, 0.16]]) { const jg = ctx.createLinearGradient(MX * k, 0, -448 * k, 0); jg.addColorStop(0, rgba(FR, al * (0.7 + 0.6 * hot))); jg.addColorStop(1, rgba(FR, 0));
      ctx.fillStyle = jg; ctx.beginPath(); ctx.moveTo(MX * k, -hh * 1.3 * k); ctx.lineTo(-448 * k, -hh * k); ctx.lineTo(-448 * k, hh * k); ctx.lineTo(MX * k, hh * 1.3 * k); ctx.closePath(); ctx.fill(); }
    for (let q = 0; q < 3; q++) { const age = ph + q, x = MX - 8 - age * 18, r = 5 + age * 4, a = 0.75 * Math.max(0, 1 - age / 2.6);
      if (a > 0.02) glow(x, 0, r, a); } }                                               // each pulse: a ball of plasma leaving and spreading
  // ---- thrust structure: struts from the chamber's shoulders to the engine bay, and four shock-absorber pistons
  const SH = (th) => [MX + R * Math.cos(th) + rec, -R * Math.sin(th)];                   // a point on the chamber's shell
  ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 1.3); ctx.beginPath();
  for (const s2 of [-1, 1]) for (const th of [0.7, 1.15]) { const [x, y] = SH(th); ctx.moveTo(x * k, s2 * -y * k); ctx.lineTo(-344 * k, s2 * (th > 1 ? 14 : 9) * k); } ctx.stroke();
  for (const s2 of [-1, 1]) for (const yy of [6, 12]) {                                     // piston: fixed cylinder on the bay, rod sliding with the chamber
    const y = s2 * yy, x0 = -366 + rec;
    ctx.fillStyle = rgba(C.steel); ctx.fillRect(x0 * k, (y - 0.5) * k, (-356 - x0) * k, 1 * k);
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-358 * k, (y - 1.4) * k, 14 * k, 2.8 * k); ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(-358 * k, (y - 1.4) * k, 14 * k, lw(k, 0.5));
    ctx.fillStyle = rgba(C.hazard); ctx.fillRect(-358 * k, (y - 1.4) * k, lw(k, 0.8), 2.8 * k); }
  // ---- the pellet injector: a ribbed gun barrel down the axis into the chamber's apex, a pellet racing along it
  { const x0 = MX + R + rec - 1; ctx.fillStyle = rgba(C.steelD); ctx.fillRect(x0 * k, -1.6 * k, (-344 - x0) * k, 3.2 * k);
    for (let x = x0 + 2; x < -345; x += 2.6) { ctx.fillStyle = rgba(shade(C.bone, 0.8)); ctx.fillRect(x * k, -2.4 * k, 1 * k, 4.8 * k); }   // accelerator coils
    if (fire && ph > 0.35) { const u = (ph - 0.35) / 0.65, px = -345 + (x0 - -345) * u; glow(px, 0, 2.6, 0.9, [255, 236, 200], [255, 190, 120]); } }
  // ---- the reaction chamber: a domed shell with ribs, its open mouth aft
  ctx.save(); ctx.translate(rec * k, 0);
  { const g = ctx.createLinearGradient(0, -R * k, 0, R * k); g.addColorStop(0, rgba(shade(C.bone, 1.04))); g.addColorStop(0.5, rgba(shade(C.bone, 0.86))); g.addColorStop(1, rgba(shade(C.bone, 0.52)));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(MX * k, 0, R * k, -Math.PI / 2, Math.PI / 2); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = lw(k, 0.5);
    for (const fq of [0.35, 0.62, 0.84]) { const x = MX + R * fq, h = R * Math.sqrt(1 - fq * fq); ctx.beginPath(); ctx.moveTo(x * k, -h * k); ctx.lineTo(x * k, h * k); ctx.stroke(); }   // hoop ribs
    for (const fq of [0.45, 0.85]) { ctx.beginPath(); ctx.ellipse(MX * k, 0, R * k, R * fq * k, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke(); }                                // meridian ribs
    ctx.fillStyle = `rgba(255,170,110,${fire ? 0.08 + 0.12 * hot : 0})`; ctx.fillRect(MX * k, -R * k, 10 * k, 2 * R * k);                                                                  // the rim runs hot
    ctx.restore();
    ctx.strokeStyle = rgba(shade(C.bone, 0.45)); ctx.lineWidth = lw(k, 0.8); ctx.beginPath(); ctx.arc(MX * k, 0, R * k, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    stencil(ctx, 'REACTION CHAMBER', MX + 17, -2, k, 1.7, [80, 80, 80], 0.75, 'center'); stencil(ctx, 'D-He3 · DAEDALUS PATTERN', MX + 17, 2.6, k, 1.2, [80, 80, 80], 0.6, 'center'); }
  // electron-beam igniters round the shell, each aimed at the focus, cabled back toward the capacitor banks
  for (const th of [0.5, 0.95, 1.35]) for (const s2 of [-1, 1]) {
    const x = MX + R * Math.cos(th), y = s2 * R * Math.sin(th), a = Math.atan2(y, x - MX);
    ctx.save(); ctx.translate(x * k, y * k); ctx.rotate(a);
    cylH(ctx, -0.5, 0, 9, 4.6, C.bone, k, { seg: 3, end: 'right' }); ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-1 * k, -2.6 * k, 1.4 * k, 5.2 * k);
    ctx.fillStyle = rgba(C.orange); ctx.fillRect(3 * k, -2.3 * k, 1 * k, 4.6 * k);
    if (hot > 0.55) { ctx.fillStyle = rgba([200, 230, 255], (hot - 0.55) * 1.6); ctx.fillRect(8.2 * k, -1.2 * k, 1.2 * k, 2.4 * k); }   // fires with the pulse
    ctx.restore(); }
  // the mouth: the cavity seen slightly from behind, lit by each detonation, and the field coil around it
  { ctx.fillStyle = '#1a1c21'; ctx.beginPath(); ctx.ellipse(MX * k, 0, 6 * k, R * k, 0, Math.PI / 2, Math.PI * 1.5); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.ellipse(MX * k, 0, 6 * k, R * k, 0, 0, Math.PI * 2); ctx.clip();
    if (fire) glow(MX + 2, 0, R * (0.35 + 0.45 * hot), 0.2 + 0.6 * hot); ctx.restore();
    ctx.strokeStyle = rgba(shade(C.graphite, 1.3)); ctx.lineWidth = lw(k, 4.2); ctx.beginPath(); ctx.ellipse((MX - 2) * k, 0, 7 * k, (R + 4) * k, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = rgba(shade(C.bone, 0.85)); ctx.lineWidth = lw(k, 1.1); ctx.beginPath(); ctx.ellipse((MX - 2) * k, 0, 7 * k, (R + 4) * k, 0, -Math.PI / 2, Math.PI / 2, true); ctx.stroke();
    if (fire) ctx.strokeStyle = rgba(FR, 0.25 + 0.45 * hot); else ctx.strokeStyle = 'rgba(0,0,0,0)'; ctx.lineWidth = lw(k, 1); ctx.beginPath(); ctx.ellipse((MX - 2) * k, 0, 7 * k, (R + 4) * k, 0, Math.PI / 2, Math.PI * 1.5); ctx.stroke();   // field coil energising
    for (const s2 of [-1, 1]) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((MX - 4) * k, (s2 * (R + 4) - 1.8) * k, 5 * k, 3.6 * k); ctx.fillStyle = rgba(C.orange); ctx.fillRect((MX - 3) * k, (s2 * (R + 4) - 0.6) * k, 1.2 * k, 1.2 * k); }
    stencil(ctx, 'FIELD COIL', MX - 2, -R - 8, k, 1.3, [200, 200, 200], 0.55, 'center', true);
    if (fire) glow(MX - 3, 0, 5 + 9 * hot, 0.2 + 0.75 * hot); }                                   // the flash spilling out of the mouth
  ctx.restore();
  // ---- vernier pods: four small gimballed engines on outriggers from the engine bay, for steering and backup
  for (const s2 of [-1, 1]) { truss(ctx, -330, s2 * 15, -346, s2 * 44, 1.6, k, C.steelD);
    cylH(ctx, -352, s2 * 44, 10, 5, C.bone, k, { seg: 5, end: 'right' }); stripe(ctx, -352, s2 * 44 + 1.4, 10, 0.4, k);
    ctx.save(); ctx.translate(-352 * k, s2 * 44 * k); ctx.rotate(-Math.PI / 2 + 0.14 * Math.sin(t * 0.35 + s2 * 1.3)); bell(ctx, 0, 0, 1.4, 3.2, 4.6, k); ctx.restore(); }   // gimbals trimming the thrust line
  // ---- the engine bay: pellet foundry and the capacitor banks that drive the igniters
  cylH(ctx, -344, 0, 28, 30, C.steelD, k, { seg: 7, stringers: true, end: 'left' });
  ctx.fillStyle = rgba(shade(C.graphite, 1.15)); for (let x = -341; x < -320; x += 4.2) ctx.fillRect(x * k, -10 * k, 3 * k, 20 * k);       // capacitor stacks
  ctx.fillStyle = 'rgba(255,255,255,0.1)'; for (let x = -341; x < -320; x += 4.2) ctx.fillRect(x * k, -10 * k, 3 * k, lw(k, 0.5));
  for (let j = 0; j < 5; j++) { const on = fire ? ((t / P + j * 0.2) % 1) < 0.25 : j === 0 && (t % 2) < 1; ctx.fillStyle = on ? 'rgba(150,230,170,0.95)' : 'rgba(70,90,80,0.8)'; ctx.fillRect((-340 + j * 4.2) * k, 11.2 * k, 1.6 * k, 1 * k); }   // charge lights rippling
  stencil(ctx, 'PELLET FOUNDRY · CAPACITORS', -330, -11.6, k, 1.2, [210, 210, 210], 0.65, 'center', true);
  if (detail(k) > 0.03) {
    for (const y of [-13.6, 13.6]) pipe(ctx, -344, y, -316, y, k, 0.7, C.steel);
    for (const x of [-340, -330, -320]) for (const y of [-13.6, 13.6]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 0.8) * k, (y - 1) * k, 1.6 * k, 2 * k); }
    ctx.fillStyle = rgba(C.hazard, 0.85); ctx.fillRect(-318 * k, -15 * k, 1.4 * k, 30 * k);
    // igniter power trunks from the bay to the chamber shoulders
    ctx.strokeStyle = rgba(C.graphite); ctx.lineWidth = lw(k, 0.8); ctx.beginPath();
    for (const s2 of [-1, 1]) { ctx.moveTo(-344 * k, s2 * 15 * k); ctx.quadraticCurveTo(-352 * k, s2 * 26 * k, (MX + R * Math.cos(0.95) + rec + 2) * k, s2 * R * Math.sin(0.95) * k); } ctx.stroke();
  }
  // its own radiators (the drive runs hot): short fins, a faint ember along their roots
  for (const s of [-1, 1]) {
    radiator(ctx, -338, s < 0 ? -52 : 15, 15, 37, k, { root: s < 0 ? 'bottom' : 'top' });
    ctx.fillStyle = `rgba(${Math.round(150 + 40 * Math.sin(t * 0.7))},60,36,${0.35 + 0.12 * Math.sin(t * 0.7)})`; ctx.fillRect(-338 * k, s * 15 * k - (s < 0 ? lw(k, 2) : 0), 16 * k, lw(k, 2));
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
  const n = Math.max(1, Math.round(3 * f));
  for (const s of [-1, 1]) truss(ctx, -300, s * 6, -214, s * 6, 3, k, C.steelD);
  for (let i = 0; i < n; i++) {
    const x = -286 + i * 30;
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 2) * k, -7 * k, 4 * k, 14 * k);          // rotary joint
    const wq = 13 * (0.8 + 0.2 * Math.cos(t * 0.045 + i * 0.12));                      // the wings turn slowly to track the light
    solarArray(ctx, x, -7, 104 - i * 4, wq, k, -1); solarArray(ctx, x, 7, 104 - i * 4, wq, k, 1);
  }
  if (f < 0.25) return;
  // the depot cluster: eight geodesic spheres on short pylons, four above the spine and four below, in place of a tank
  // farm (reaction mass and the departure stockpile both live in them), built out as the section goes up
  const lamps = cluster(ctx, k, t, Math.min(1, (f - 0.25) / 0.75));
  depotLights(ctx, lamps);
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
      truss(ctx, x + Math.cos(a) * 4, Math.sin(a) * 12, x + Math.cos(a) * rx * 0.97, Math.sin(a) * (ry - 5.5), 3.2, k, spokeCol(Math.cos(a))); }
  });
}
// a small ship docked under the hub drum: the Terra ferry that brought the last crew up, nose-in on a docking port,
// with its crew cabin, cargo bay, propellant tanks, engine, RCS quads, a radiator fin and solar wings
function ferry(ctx, k, t) {
  const x = -34, y0 = 10;
  port(ctx, x, y0 + 0.4, k, Math.PI / 2, 4);
  ctx.save(); ctx.translate(x * k, 0);
  const seg = (y, h, w, col, o = {}) => { const g = ctx.createLinearGradient(-w / 2 * k, 0, w / 2 * k, 0); g.addColorStop(0, rgba(shade(col, 1.06))); g.addColorStop(0.55, rgba(shade(col, 0.88))); g.addColorStop(1, rgba(shade(col, 0.58)));
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-w / 2 * k, y * k, w * k, h * k, (o.r || 0.6) * k); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-w / 2 * k, (y + h) * k - lw(k, 0.5), w * k, lw(k, 0.5)); };
  // crew cabin with its nose ring and windows
  seg(y0 + 1.6, 7, 7.4, C.bone, { r: 2.4 }); ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-2.2 * k, (y0 + 1.6) * k, 4.4 * k, 1 * k);
  ctx.fillStyle = night() > 0.3 ? rgba(C.warm) : rgba(C.glass); for (const wx of [-2.2, -0.6, 1]) ctx.fillRect(wx * k, (y0 + 3.6) * k, 1.1 * k, 1.3 * k);
  ctx.fillStyle = rgba(C.orange); ctx.fillRect(-3.7 * k, (y0 + 6.2) * k, 7.4 * k, lw(k, 0.5));
  stencil(ctx, 'TERRA FERRY 2', 0, y0 + 7.8, k, 0.9, [70, 70, 70], 0.8, 'center');
  // cargo bay: payload doors cracked open showing crates, hinge line, a small manipulator
  seg(y0 + 8.8, 9, 8.6, shade(C.bone, 0.95));
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-3.2 * k, (y0 + 9.6) * k, 6.4 * k, 7.4 * k);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) block(ctx, -2.8 + c * 3, y0 + 10 + r * 2.4, 2.6, 2, r === 1 && c === 0 ? C.sci : shade(C.bone, 0.85), k);
  ctx.strokeStyle = rgba(shade(C.bone, 0.6)); ctx.lineWidth = lw(k, 0.3); ctx.beginPath(); ctx.moveTo(-3.6 * k, (y0 + 9.4) * k); ctx.lineTo(-3.6 * k, (y0 + 17.4) * k); ctx.moveTo(3.6 * k, (y0 + 9.4) * k); ctx.lineTo(3.6 * k, (y0 + 17.4) * k); ctx.stroke();
  // service section: propellant tanks either side, RCS quads, a radiator fin, solar wings
  seg(y0 + 18, 6.4, 7.6, C.steelD);
  for (const s2 of [-1, 1]) { sphere(ctx, s2 * 2, y0 + 21.2, 1.8, mix(C.silver, C.bone, 0.4), k); rcs(ctx, s2 * 3.9, y0 + 19, k); rcs(ctx, s2 * 3.9, y0 + 23.4, k);
    ctx.save(); ctx.translate(s2 * 3.8 * k, (y0 + 21) * k); ctx.fillStyle = rgba(C.steel); ctx.fillRect(s2 < 0 ? -2.2 * k : 0, -0.25 * k, 2.2 * k, 0.5 * k); ctx.restore();
    solarArray(ctx, s2 * 6, y0 + 19.2, 9, 2.6, k, 1, true); }
  radiator(ctx, -0.6, y0 + 24.4, 1.2, 4.4, k, { root: 'top' });
  // the main engine (cold; it fires only to come and go) and a gold foil skirt
  ctx.fillStyle = rgba(C.gold, 0.85); ctx.fillRect(-3 * k, (y0 + 24.4) * k, 6 * k, 1 * k);
  ctx.save(); ctx.translate(1.6 * k, (y0 + 25.4) * k); bell(ctx, 0, 0, 0.9, 2, 2.8, k); ctx.restore();
  navLight(ctx, -3.8, y0 + 18.4, k, 'red', t); navLight(ctx, 3.8, y0 + 18.4, k, 'green', t);
  ctx.restore();
}
function rings(ctx, k, t, f) {
  const R = RING_R, xs = RING_XS, RX = R * 0.3;
  // the hub: a long drum between the rings carrying the spin bearings, airlocks and the crew decks
  cylH(ctx, -48, 0, 186, 20, C.bone, k, { seg: 9, stringers: true, end: 'both' });
  tunnel(ctx, k, -55, -49, 4.2); tunnel(ctx, k, 139, 145, 4.2);                 // docked onto the spine at both ends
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
    // the bearing drum turns with its ring: bright index marks slide round it (the ship's body stays still)
    for (let j = 0; j < 8; j++) { const a = spin * 3 + j * Math.PI / 4, c = Math.cos(a); if (c < 0.1) continue;
      ctx.fillStyle = j % 4 ? `rgba(200,204,210,${0.5 * c})` : `rgba(240,106,44,${0.85 * c})`; ctx.fillRect((x - 6) * k, (Math.sin(a) * 11.5 - 0.5) * k, 12 * k, lw(k, 1)); }
    for (let s = 0; s < 4; s++) { const a = spin + s * Math.PI / 2; if (Math.cos(a) < 0) continue;
      truss(ctx, x + Math.cos(a) * 4, Math.sin(a) * 12, x + Math.cos(a) * rx * 0.97, Math.sin(a) * (ry - 5.5), 3.2, k, spokeCol(Math.cos(a)));
      // an elevator car riding the spoke between the hub and the ring, pausing at each end
      if (ff >= 1) { const ph = ((t * 0.05 + s * 0.27 + i * 0.4) % 1), u = 0.18 + 0.74 * Math.min(1, Math.max(0, Math.sin(ph * Math.PI * 2) * 0.75 + 0.5));
        const ex = x + Math.cos(a) * (4 + (rx * 0.96 - 4) * u), ey = Math.sin(a) * (12 + (ry * 0.96 - 12) * u);
        ctx.fillStyle = rgba(C.bone); ctx.fillRect((ex - 2) * k, (ey - 2.4) * k, 4 * k, 4.8 * k); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect((ex - 2) * k, (ey + 1.6) * k, 4 * k, 0.8 * k);
        ctx.fillStyle = night() > 0.3 ? rgba(C.warm) : rgba(C.glass); ctx.fillRect((ex - 1.2) * k, (ey - 1.6) * k, 2.4 * k, 1.4 * k); } }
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
// a habitat ring drawn in Station Alpha's ring style (a player asked for the two to match): a solid tube shaded round its
// section (a dark far half, a lit near half with a shadowed underside and a bright crown), segment joints, and lit
// windows on the near side, here and there a greenhouse bay under its grow-lights
function ringBand(ctx, x, rx, ry, th, k, spin, front) {
  const a0 = front ? 0 : Math.PI, aS = a0 - Math.PI / 2, aE = a0 + Math.PI / 2, tube = th;
  const arc = (dy, w, col) => { ctx.strokeStyle = col; ctx.lineWidth = lw(k, w); ctx.beginPath(); ctx.ellipse(x * k, 0, Math.max(0.1, rx) * k, Math.max(0.1, ry + dy) * k, 0, aS, aE); ctx.stroke(); };
  arc(0, tube, rgba(front ? [212, 207, 194] : [95, 92, 85]));
  arc(-tube * 0.3, tube * 0.4, front ? 'rgba(60,58,54,0.42)' : 'rgba(20,20,22,0.45)');
  arc(-tube * 0.44, tube * 0.12, 'rgba(10,10,12,0.35)');
  arc(tube * 0.24, tube * 0.26, rgba(front ? [246, 243, 234] : [150, 146, 136], front ? 0.75 : 0.35));
  if (!front) return;
  for (let j = 0; j < 36; j++) {
    const a = spin + j / 36 * Math.PI * 2, c = Math.cos(a); if (c < 0.1) continue;
    const px = (x + c * rx) * k, py = Math.sin(a) * ry * k;
    ctx.fillStyle = 'rgba(40,42,46,0.6)'; ctx.fillRect(px - lw(k, tube * 0.12), py - lw(k, 0.15), lw(k, tube * 0.24), lw(k, 0.3));      // segment joint
    if (j % 6 === 2) {      // a greenhouse bay: crops under pink grow-lights, the farms that feed the crossing
      ctx.fillStyle = `rgba(255,120,220,${0.55 * c})`; ctx.fillRect(px - lw(k, tube * 0.07), py + lw(k, 0.5), lw(k, tube * 0.14), lw(k, 1.6));
      continue;
    }
    if (j % 2) { ctx.fillStyle = `rgba(242,194,122,${0.85 * Math.min(1, c * 1.5)})`; ctx.fillRect(px - lw(k, tube * 0.04), py + lw(k, 0.5), lw(k, tube * 0.08), lw(k, 0.8)); }
  }
}
// the spokes, as Alpha's: their shade blends with the angle as they turn (nothing flips edge-on)
const spokeCol = c => { const f = Math.min(1, Math.max(0, (c + 0.35) / 0.7)), sm = f * f * (3 - 2 * f); return mix([90, 95, 102], [163, 169, 178], sm); };
// ---------------------------------------------------------------- colony kit cassettes
// Each kit is an 18 m flight cassette holding one part of a colony: a colour band and name for its contents, corrugated
// walls, corner castings, a door with locking bars, a manifest placard, a status light, and two clamp arms gripping
// the spine. y0 is its top edge; s is -1 above the spine, +1 below.
const KITS = [null, ['HABITAT', [214, 120, 64]], ['FARM', [96, 160, 84]], ['POWER', [226, 186, 70]], ['MINING', [150, 112, 80]], ['LAB', [86, 140, 200]], ['FUEL PLANT', [70, 170, 170]], ['ROVERS', [232, 106, 44]], ['MEDICAL', [210, 70, 70]]];
function kitCassette(ctx, x, y0, n, s, k, t, col) {
  const [name, band] = KITS[n], W = 18, H = 18, dk = detail(k), dark = col[0] < 120;
  // clamp arms from the spine to the cassette's inner face, hazard-striped jaws
  const yi = s < 0 ? y0 + H : y0, ys = s < 0 ? -4 : 4;
  for (const cx of [x + 4, x + W - 4]) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((cx - 0.9) * k, Math.min(yi, ys) * k, 1.8 * k, Math.abs(ys - yi) * k); ctx.fillStyle = rgba(C.hazard); ctx.fillRect((cx - 1.4) * k, (yi - (s < 0 ? 1 : 0)) * k, 2.8 * k, 1 * k); }
  // the body: a lit top, a shaded base, a contact shadow toward the spine
  const g = ctx.createLinearGradient(0, y0 * k, 0, (y0 + H) * k); g.addColorStop(0, rgba(shade(col, 1.12))); g.addColorStop(0.5, rgba(col)); g.addColorStop(1, rgba(shade(col, 0.72)));
  ctx.fillStyle = g; ctx.fillRect(x * k, y0 * k, W * k, H * k);
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x * k, y0 * k, W * k, lw(k, 0.4));
  if (dk > 0.05) {
    // corrugated side walls
    ctx.fillStyle = dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)'; for (let xx = x + 1.2; xx < x + W - 0.6; xx += 1.5) ctx.fillRect(xx * k, (y0 + 1.2) * k, lw(k, 0.4), (H - 2.4) * k);
    // corner castings and the frame edges
    ctx.fillStyle = rgba(shade(C.graphite, 0.8)); for (const cx of [x, x + W - 1.4]) for (const cy of [y0, y0 + H - 1.4]) ctx.fillRect(cx * k, cy * k, 1.4 * k, 1.4 * k);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = lw(k, 0.3); ctx.strokeRect(x * k, y0 * k, W * k, H * k);
  }
  // the contents band and the names
  ctx.fillStyle = rgba(band); ctx.fillRect(x * k, (y0 + 2.2) * k, W * k, 1.8 * k); ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(x * k, (y0 + 2.2) * k, W * k, lw(k, 0.3));
  stencil(ctx, `KIT ${n}`, x + 9, y0 + 8.4, k, 3, dark ? [190, 190, 185] : [60, 60, 60], 0.85, 'center');
  stencil(ctx, name, x + 9, y0 + 11.6, k, 1.6, dark ? [170, 170, 165] : [80, 80, 80], 0.8, 'center');
  if (dk > 0.08) {
    // the door: an outline, two locking bars with cam handles, hinges
    ctx.strokeStyle = dark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.22)'; ctx.lineWidth = lw(k, 0.3); ctx.strokeRect((x + 2) * k, (y0 + 12.8) * k, (W - 4) * k, (H - 14.2) * k);
    ctx.fillStyle = rgba(C.steel); for (const bx of [x + 6.5, x + W - 6.5]) { ctx.fillRect((bx - 0.25) * k, (y0 + 13) * k, 0.5 * k, (H - 14.6) * k); ctx.fillRect((bx - 0.9) * k, (y0 + 15.2) * k, 1.8 * k, 0.6 * k); }
    ctx.fillStyle = rgba(shade(C.graphite, 0.9)); for (const hy of [y0 + 13.6, y0 + H - 2.4]) ctx.fillRect((x + 1.5) * k, hy * k, 1 * k, 0.8 * k);
    // the manifest placard and a status light that blinks as the hold is monitored
    ctx.fillStyle = 'rgba(240,238,230,0.9)'; ctx.fillRect((x + W - 4.6) * k, (y0 + 5) * k, 3.2 * k, 2 * k);
    ctx.fillStyle = 'rgba(60,60,60,0.7)'; for (let r = 0; r < 3; r++) ctx.fillRect((x + W - 4.3) * k, (y0 + 5.4 + r * 0.5) * k, (2.6 - r * 0.6) * k, lw(k, 0.15));
    const on = ((t * 0.7 + n * 0.37) % 2) < 0.15;
    ctx.fillStyle = on ? 'rgba(130,240,160,1)' : 'rgba(60,110,70,0.9)'; ctx.fillRect((x + 1.6) * k, (y0 + 5.4) * k, Math.max(1, 0.8 * k), Math.max(1, 0.8 * k));
    if (on) { const gg = ctx.createRadialGradient((x + 2) * k, (y0 + 5.8) * k, 0, (x + 2) * k, (y0 + 5.8) * k, 2.2 * k); gg.addColorStop(0, 'rgba(130,240,160,0.6)'); gg.addColorStop(1, 'rgba(130,240,160,0)'); ctx.fillStyle = gg; ctx.fillRect((x - 0.2) * k, (y0 + 3.6) * k, 4.4 * k, 4.4 * k); }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x * k, (s < 0 ? y0 + H - 0.8 : y0) * k, W * k, 0.8 * k);   // the shadow where it sits against its clamps
}
// ---------------------------------------------------------------- the bridge section: command, cargo, comms
// ---------------------------------------------------------------- docking joints
// The Ark was assembled in orbit from modules flown up separately, so its joins are docking hardware: domed bulkheads
// on the module ends, short ribbed tunnels with docking rings, and raised bolted bosses where a tunnel meets a shell.
const boneG = (ctx, k, r) => { const g = ctx.createLinearGradient(0, -r * k, 0, r * k); g.addColorStop(0, rgba(shade(C.bone, 1.05))); g.addColorStop(0.3, rgba(shade(C.bone, 1))); g.addColorStop(1, rgba(shade(C.bone, 0.5))); return g; };
// a domed bulkhead closing a module of radius r at x, bulging toward dir (+1 forward, -1 aft)
function bulkhead(ctx, k, x, r, dir, rx = 2.6) {
  ctx.fillStyle = boneG(ctx, k, r); ctx.beginPath(); ctx.ellipse(x * k, 0, rx * k, r * k, 0, dir > 0 ? -Math.PI / 2 : Math.PI / 2, dir > 0 ? Math.PI / 2 : Math.PI * 1.5); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect((x - 0.2) * k, -r * k, lw(k, 0.4), 2 * r * k);
}
// a docking ring of radius r at x: a dark collar with an orange index band and a lit upper edge
function dockRing(ctx, k, x, r, w = 1.4) {
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - w / 2) * k, -r * k, w * k, 2 * r * k);
  ctx.fillStyle = rgba(C.orange); ctx.fillRect((x - 0.2) * k, -r * k, 0.4 * k, 2 * r * k);
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect((x - w / 2) * k, -r * k, w * k, lw(k, 0.4));
  if (detail(k) > 0.03) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; for (let j = -3; j <= 3; j++) ctx.fillRect((x - w / 2 - 0.3) * k, (j / 3.5 * r - 0.2) * k, 0.3 * k, 0.4 * k); }
}
// a short pressurised tunnel from x0 to x1 of radius r, ribbed, with a docking ring at its middle
function tunnel(ctx, k, x0, x1, r) {
  cylH(ctx, x0, 0, x1 - x0, 2 * r, C.graphite, k, { seg: x1 - x0 });
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; for (let x = x0 + 1; x < x1; x += 1) ctx.fillRect(x * k, -r * k, lw(k, 0.35), 2 * r * k);
  dockRing(ctx, k, (x0 + x1) / 2, r * 1.5);
}
// a raised boss on a shell: a flared base ring, a drum out to the lip, bolts, a lit edge. base is on the shell
function boss(ctx, k, base, lip, r, flare) {
  ctx.fillStyle = rgba(shade(C.bone, 0.75)); ctx.beginPath(); ctx.ellipse(base * k, 0, 1.2 * k, (r + flare) * k, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = boneG(ctx, k, r); ctx.fillRect(Math.min(base, lip) * k, -r * k, Math.abs(lip - base) * k, 2 * r * k);
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect((lip - 0.5) * k, -r * k, 1 * k, 2 * r * k);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; for (let j = -3; j <= 3; j++) ctx.fillRect(((base + lip) / 2 - 0.25) * k, (j / 3.6 * r - 0.25) * k, 0.5 * k, 0.5 * k);
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(Math.min(base, lip) * k, -r * k, Math.abs(lip - base) * k, lw(k, 0.4));
}
// the command pod: the crew hull runs forward to a spherical flight deck, its window band across the front like an eye
// under a sun visor, panel seams, RCS quads, a hatch with handrails, floodlights, a top antenna, and the pod bay
// underneath: three hangar doors for the work pods, one of them standing open with a pod inside
function commandPod(ctx, k, t) {
  const glass = a => night() > 0.3 ? rgba(C.warm, a) : rgba(C.glass, a), X = 298, R = 13.5, dt = detail(k) > 0.03;
  // the crew hull: pressurised body, deck windows, the program stripe and name
  cylH(ctx, 238, 0, 43, 16, C.bone, k, { seg: 5.375, stringers: true });
  { const g = ctx.createLinearGradient(0, -8 * k, 0, 8 * k); g.addColorStop(0.55, 'rgba(10,12,18,0)'); g.addColorStop(1, 'rgba(10,12,18,0.25)'); ctx.fillStyle = g; ctx.fillRect(238 * k, -8 * k, 46 * k, 16 * k); }
  stripe(ctx, 238, 4, 46, 0.7, k);
  mark(ctx, 245, -1.4, 3.4, k); stencil(ctx, 'TERMINUS · EXODUS', 249, -1.4, k, 1.6, [70, 70, 70], 0.8, 'left');
  ctx.fillStyle = glass(0.9); for (let x = 266; x < 282; x += 2.4) ctx.fillRect(x * k, -4.6 * k, 1.3 * k, 1.6 * k);        // crew deck portholes
  if (dt) { ctx.strokeStyle = rgba(C.gold, 0.8); ctx.lineWidth = lw(k, 0.3); ctx.beginPath(); ctx.moveTo(240 * k, -8.4 * k); ctx.lineTo(282 * k, -8.4 * k); ctx.stroke();
    for (let x = 240; x <= 282; x += 4) { ctx.fillStyle = rgba(C.gold, 0.75); ctx.fillRect(x * k, -8.4 * k, lw(k, 0.3), lw(k, 0.7)); } }
  // the hull's modules: domed bulkheads at both ends, a docking ring where its two halves were joined, the tunnel into
  // the pod (the pod's boss goes on after the sphere)
  bulkhead(ctx, k, 281, 8, 1); bulkhead(ctx, k, 238, 8, -1); dockRing(ctx, k, 259.5, 8.3, 1.6);
  tunnel(ctx, k, 283, 287, 3.2); ctx.fillStyle = rgba(C.steelD); ctx.fillRect(234.4 * k, -5 * k, 1.2 * k, 10 * k);
  // the sphere, lit from the upper left, with a soft shadow on its lower right and a rim light
  { const g = ctx.createRadialGradient((X - R * 0.4) * k, -R * 0.45 * k, R * 0.08 * k, X * k, 0, R * 1.02 * k);
    g.addColorStop(0, rgba(shade(C.bone, 1.12))); g.addColorStop(0.55, rgba(shade(C.bone, 0.9))); g.addColorStop(1, rgba(shade(C.bone, 0.5)));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X * k, 0, R * k, 0, Math.PI * 2); ctx.fill(); }
  ctx.save(); ctx.beginPath(); ctx.arc(X * k, 0, R * k, 0, Math.PI * 2); ctx.clip();
  // panel seams: latitude rings seen side-on and meridians, alternate panels a shade apart
  ctx.strokeStyle = 'rgba(30,30,34,0.16)'; ctx.lineWidth = lw(k, 0.18);
  for (const la of [-0.62, -0.3, 0.3, 0.62]) { const yy = la * R, rr = Math.sqrt(R * R - yy * yy); ctx.beginPath(); ctx.ellipse(X * k, yy * k, rr * k, rr * 0.16 * k, 0, 0, Math.PI); ctx.stroke(); }
  for (const f2 of [0.3, 0.62, 0.88]) { ctx.beginPath(); ctx.ellipse(X * k, 0, R * f2 * k, R * k, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke(); ctx.beginPath(); ctx.ellipse(X * k, 0, R * f2 * k, R * k, 0, Math.PI / 2, Math.PI * 1.5); ctx.stroke(); }
  if (dt) for (let i = 0; i < 10; i++) { const px = X - R + hash(i * 3) * R * 2, py = (hash(i * 5 + 1) * 2 - 1) * R * 0.8; ctx.fillStyle = 'rgba(0,0,0,0.05)'; ctx.fillRect(px * k, py * k, R * 0.22 * k, R * 0.16 * k); }
  // the eye: a dark band across the upper front of the pod with the flight deck's windows in it, under a sun visor.
  // The windows sit round the curve, so they narrow toward the limb
  const bt = -10.2, bb = -5.6, cl = Math.cos(0.6);
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect((X - 1) * k, bt * k, (R + 2) * k, (bb - bt) * k);
  for (let i = 0; i < 6; i++) {
    const t0 = (0.02 + i * 0.25), t1 = t0 + 0.19, x0 = X + R * cl * Math.sin(t0), x1 = X + R * cl * Math.sin(t1), e = Math.cos((t0 + t1) / 2);
    const g = ctx.createLinearGradient(0, (bt + 0.7) * k, 0, (bb - 0.7) * k); g.addColorStop(0, night() > 0.3 ? rgba(C.warm, 0.95) : 'rgba(180,215,240,0.95)'); g.addColorStop(1, night() > 0.3 ? rgba(C.warm, 0.6) : 'rgba(60,90,120,0.95)');
    ctx.fillStyle = g; ctx.fillRect(x0 * k, (bt + 0.7) * k, (x1 - x0) * k, (bb - bt - 1.4) * k);
    ctx.fillStyle = `rgba(255,255,255,${0.35 * e})`; ctx.fillRect(x0 * k, (bt + 0.7) * k, (x1 - x0) * 0.35 * k, (bb - bt - 1.4) * 0.45 * k);
  }
  if (night() > 0.3 && dt) { ctx.fillStyle = 'rgba(30,26,22,0.7)'; ctx.fillRect((X + 3.6) * k, (bb - 2.4) * k, 0.8 * k, 1.6 * k); }    // a pilot's silhouette
  { const g = ctx.createLinearGradient(0, (bt - 1.6) * k, 0, bt * k); g.addColorStop(0, rgba(shade(C.bone, 1.05))); g.addColorStop(1, rgba(shade(C.bone, 0.62)));        // the visor
    ctx.fillStyle = g; ctx.fillRect((X - 1.4) * k, (bt - 1.6) * k, (R + 2.4) * k, 1.6 * k); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect((X - 1.4) * k, bt * k, (R + 2.4) * k, lw(k, 0.4)); }
  // the pod bay underneath: three hangar doors, the middle one open with a work pod parked inside, lit
  for (let i = 0; i < 3; i++) {
    const dx = X - 4.4 + i * 4.4, top = 6.6 + Math.abs(i - 1) * 0.6, h = 4.4 - Math.abs(i - 1) * 0.9;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect((dx - 1.9) * k, (top - 0.3) * k, 3.8 * k, (h + 0.6) * k);
    if (i === 1) { ctx.fillStyle = night() > 0.3 ? 'rgba(255,214,150,0.9)' : 'rgba(70,74,82,1)'; ctx.fillRect((dx - 1.6) * k, top * k, 3.2 * k, h * k);
      pod(ctx, dx, top + h * 0.55, k, 0, 1); }
    else { ctx.fillStyle = rgba(shade(C.bone, 0.78 - Math.abs(i - 1) * 0.08)); ctx.fillRect((dx - 1.6) * k, top * k, 3.2 * k, h * k);
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect((dx - 0.05) * k, top * k, lw(k, 0.25), h * k); ctx.fillStyle = rgba(C.orange, 0.9); ctx.fillRect((dx - 1.6) * k, (top + h - 0.6) * k, 3.2 * k, 0.35 * k); }
    stencil(ctx, `POD ${i + 1}`, dx, top - 0.6, k, 0.7, [80, 80, 80], 0.8, 'center');
  }
  // the hatch on the upper aft quarter with its handrails, and a docking target
  if (dt) { ctx.strokeStyle = 'rgba(40,40,44,0.4)'; ctx.lineWidth = lw(k, 0.25); ctx.beginPath(); ctx.arc((X - 6) * k, -6.5 * k, 1.6 * k, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = rgba(C.gold, 0.85); ctx.lineWidth = lw(k, 0.3); for (const ox of [-3.4, 3.4]) { ctx.beginPath(); ctx.moveTo((X - 6 + ox) * k, -8.4 * k); ctx.lineTo((X - 6 + ox) * k, -4.6 * k); ctx.stroke(); }
    stencil(ctx, 'HATCH 1', X - 6, -3.4, k, 0.6, [80, 80, 80], 0.8, 'center'); }
  // a terminator shadow on the lower right, and the rim light up top
  { const g = ctx.createRadialGradient((X - R * 0.5) * k, -R * 0.5 * k, R * 0.9 * k, (X - R * 0.5) * k, -R * 0.5 * k, R * 1.9 * k); g.addColorStop(0, 'rgba(8,10,16,0)'); g.addColorStop(1, 'rgba(8,10,16,0.45)'); ctx.fillStyle = g; ctx.fillRect((X - R) * k, -R * k, 2 * R * k, 2 * R * k); }
  ctx.restore();
  ctx.strokeStyle = rgba(shade(C.bone, 1.2), 0.6); ctx.lineWidth = lw(k, 0.6); ctx.beginPath(); ctx.arc(X * k, 0, (R - 0.3) * k, Math.PI * 1.05, Math.PI * 1.65); ctx.stroke();
  // RCS quads at the pod's shoulders, the antenna on top, floodlights on the visor, the nose bulkhead ring
  for (const sy of [-1, 1]) rcs(ctx, X - 4, sy * 12.4, k);
  pipe(ctx, X - 2, -R, X - 2, -R - 5, k, 0.35, C.steel); ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.arc((X - 2) * k, (-R - 5.4) * k, 0.8 * k, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = rgba(C.steel); ctx.lineWidth = lw(k, 0.18); ctx.beginPath(); ctx.moveTo((X + 3) * k, -R * 0.96 * k); ctx.lineTo((X + 5.5) * k, (-R - 6) * k); ctx.stroke();
  if (dt) for (const fy of [-10.6, 4.2]) { const fx = X + Math.sqrt(R * R - fy * fy) - 1; ctx.fillStyle = rgba(C.steelD); ctx.fillRect((fx - 0.6) * k, (fy - 0.4) * k, 1.2 * k, 0.8 * k);
    if (night() > 0.3) { const g = ctx.createRadialGradient((fx + 1) * k, fy * k, 0, (fx + 1) * k, fy * k, 5 * k); g.addColorStop(0, 'rgba(255,240,210,0.6)'); g.addColorStop(1, 'rgba(255,240,210,0)'); ctx.fillStyle = g; ctx.fillRect(fx * k, (fy - 5) * k, 6 * k, 10 * k); } }
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect((X + R - 1.2) * k, -2.8 * k, 0.9 * k, 5.6 * k);
  navLight(ctx, X - R * 0.7, -R * 0.72, k, 'white', t, 1);
  // the boss where the aft tunnel meets the shell
  boss(ctx, k, 289.2, 286.2, 4.8, 1.6);
}
function bridge(ctx, k, t, f) {
  // cargo frames: colony kits and landers clamped around the spine
  const nC = Math.max(0, Math.round(4 * Math.min(1, f * 1.5)));
  for (let i = 0; i < nC; i++) {
    const x = 152 + i * 22;
    for (const s of [-1, 1]) {
      kitCassette(ctx, x, s < 0 ? -26 : 8, i * 2 + (s > 0 ? 2 : 1), s, k, t, i % 2 ? shade(C.bone, 0.92) : C.graphite);
    }
  }
  if (f < 0.5) return;
  commandPod(ctx, k, t);
  // the shield neck: a narrow graphite boom from the pod's nose out to the shield, a collar, the umbilical tray
  cylH(ctx, 311, 0, 19, 5, C.graphite, k, { seg: 4.75 }); ctx.fillStyle = rgba(C.steelD); ctx.fillRect(318 * k, -3.6 * k, 1.4 * k, 7.2 * k);
  ctx.fillStyle = rgba(C.orange); ctx.fillRect(311.5 * k, 1.6 * k, 18 * k, lw(k, 0.35));
  // the comms mast: a big high-gain dish on a boom (for talking home across light years), and whips
  pipe(ctx, 262, -9, 262, -30, k, 0.9, C.steelD);
  const DA = Math.atan2(-0.42, -1);                                                    // pointing home: up and back over the stern
  dish(ctx, 262, -36, 9, k, DA);
  // the laser link home: every so often the dish's emitter fires a thin pulse back toward the Sol system
  { const P = 16, ph = ((t % P) + P) % P; if (ph < 2.2 && f >= 1) { const a = Math.min(1, ph * 4) * Math.max(0, 1 - (ph - 1.4) / 0.8), L2 = 140 + ph * 200;
      const ang = DA + (style() >= 8 ? Math.sin(time() * 0.22 + 262 * 0.7 - 36) * 0.16 : 0), ux = Math.cos(ang), uy = Math.sin(ang), fx = 262 + ux * 8.4, fy = -36 + uy * 8.4;   // from the feed, along the dish's axis
      const g = ctx.createLinearGradient(fx * k, fy * k, (fx + ux * L2) * k, (fy + uy * L2) * k); g.addColorStop(0, `rgba(150,255,190,${0.9 * a})`); g.addColorStop(1, 'rgba(150,255,190,0)');
      ctx.strokeStyle = g; ctx.lineWidth = Math.max(1, 0.5 * k); ctx.beginPath(); ctx.moveTo(fx * k, fy * k); ctx.lineTo((fx + ux * L2) * k, (fy + uy * L2) * k); ctx.stroke();
      const cg = ctx.createRadialGradient(fx * k, fy * k, 0, fx * k, fy * k, 4 * k); cg.addColorStop(0, `rgba(210,255,225,${a})`); cg.addColorStop(1, 'rgba(150,255,190,0)'); ctx.fillStyle = cg; ctx.fillRect((fx - 4) * k, (fy - 4) * k, 8 * k, 8 * k); } }
  pipe(ctx, 276, -8, 276, -21, k, 0.6, C.steelD); pipe(ctx, 268, -8, 268, -15, k, 0.3, C.steel);
  { const c = Math.cos(t * 1.3), hw = 7 * Math.abs(c) + 0.6;                       // a rotating search/nav sensor bar
    ctx.fillStyle = rgba(c > 0 ? C.bone : shade(C.bone, 0.7)); ctx.fillRect((276 - hw) * k, -23.4 * k, 2 * hw * k, 2.2 * k);
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect((276 - hw) * k, -21.6 * k, 2 * hw * k, lw(k, 0.5)); ctx.fillStyle = rgba(C.steelD); ctx.fillRect(275 * k, -24.4 * k, 2 * k, 1.2 * k); }
  if (detail(k) > 0.03) {        // RCS blocks at the hull's corners, and two sensor booms with lights at their tips
    for (const x of [241, 279]) for (const y of [-8.2, 8.2]) rcs(ctx, x, y, k);
    pipe(ctx, 280, 8, 288, 22, k, 0.3, C.steel); pipe(ctx, 281, -8, 286, -24, k, 0.3, C.steel);
    navLight(ctx, 288, 22.5, k, 'green', t, 2); navLight(ctx, 286, -24.5, k, 'red', t, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; for (let x = 245; x < 284; x += 7) ctx.fillRect(x * k, -8 * k, lw(k, 0.25), 16 * k);
  }
  // the docking hub underneath, with a tug parked on it
  port(ctx, 250, 9, k, Math.PI / 2, 4);
  if (!LIVE) { cylH(ctx, 244, 17.5, 12, 6, C.bone, k, { end: 'right' }); rcs(ctx, 246, 15, k); stripe(ctx, 244, 18.5, 12, 0.4, k); }   // once underway the lander (below) uses this port
}
// ---------------------------------------------------------------- the depot cluster and the bow shield
// Eight small geodesic depots in four columns, above and below the spine, each column holding one kind of the stockpile
// (He-3, fuel, fuel, sleepers: fuel is the biggest load, so it has two). A kind's load fills its spheres in turn, top
// first, bay by bay; the bays are closed until then. Tenders hauling it out from the station berth at the next bay.
let STOCK = null;
const CL = { cols: 4, R: 16, gap: 2.5, cx: -140, kinds: ['he3', 'fuel', 'fuel', 'sleepers'], NB: 8 };
const KN = { he3: 'he3t', fuel: 'fuel', sleepers: 'cryo' };
// the spheres: centre, radius, kind, and the share of that kind's load each holds (lo .. lo + per)
function spheres() {
  const { cols, R, gap, cx, kinds } = CL, X0 = cx - (cols - 1) * (2 * R + gap) / 2, yc = 9 + R + 4, out = [];
  for (let c = 0; c < cols; c++) {
    const key = kinds[c], same = kinds.filter(q => q === key).length, mine = kinds.slice(0, c).filter(q => q === key).length, per = 1 / (same * 2);
    [-1, 1].forEach((sy, si) => out.push({ x: X0 + c * (2 * R + gap), y: sy * yc, sy, R, key, lo: (mine * 2 + si) * per, per, last: c === cols - 1 && sy < 0 }));
  }
  return out;
}
// a pylon from the spine out to a sphere: a pressurised tube with a collar at each end
function pylon(ctx, k, x, y0, y1, d) {
  const top = Math.min(y0, y1), h = Math.abs(y1 - y0);
  const g = ctx.createLinearGradient((x - d / 2) * k, 0, (x + d / 2) * k, 0); g.addColorStop(0, rgba(shade(C.bone, 1.05))); g.addColorStop(0.5, rgba(shade(C.bone, 0.85))); g.addColorStop(1, rgba(shade(C.bone, 0.55)));
  ctx.fillStyle = g; ctx.fillRect((x - d / 2) * k, top * k, d * k, h * k);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = top + 2; y < top + h; y += 2) ctx.fillRect((x - d / 2) * k, y * k, d * k, lw(k, 0.25));
  for (const yy of [y0, y1]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - d * 0.7) * k, (yy - 0.8) * k, d * 1.4 * k, 1.6 * k); ctx.fillStyle = rgba(C.orange); ctx.fillRect((x - d * 0.7) * k, (yy - 0.15) * k, d * 1.4 * k, 0.3 * k); }
}
function cluster(ctx, k, t, f) {
  const S = spheres(), { R, NB } = CL, x0 = S[0].x - R, x1 = S[S.length - 1].x + R, L = [];
  for (const sy of [-1, 1]) truss(ctx, x0, sy * 9, x1, sy * 9, 2.4, k, C.steel);
  for (const [i, s] of S.entries()) {
    const rf = Math.max(0, Math.min(1, f * CL.cols - Math.floor(i / 2))); if (rf <= 0) continue;          // (built out column by column, aft first)
    const fr = STOCK ? STOCK[s.key] || 0 : 0, n = Math.round(Math.max(0, Math.min(1, (fr - s.lo) / s.per)) * NB), bays = [];
    for (let j = 0; j < NB; j++) bays.push(j < n ? KN[s.key] : null);
    pylon(ctx, k, s.x, s.sy * 9, s.sy * (Math.abs(s.y) - R * 0.8), Math.max(3, R * 0.22));
    ctx.save(); ctx.translate(0, s.y * k); L.push(...drawGeoSphere(ctx, s.x * k, R * k, { t, bays, reveal: rf, ports: [], mast: s.last })); ctx.restore();
  }
  // a light frame tying each row together at the pylon roots
  if (f >= 1) for (const sy of [-1, 1]) truss(ctx, x0 + R * 0.5, sy * (Math.abs(S[0].y) - R - 1.6), x1 - R * 0.5, sy * (Math.abs(S[0].y) - R - 1.6), 1.6, k, C.steelD);
  return L;
}
// the shield: a stand-off Whipple shield, the way real dust shields are built. Three thin bumpers spaced out along a
// central mast and four truss booms: a dust grain hitting the front bumper at a few percent of light speed shatters and
// vaporises, and the cloud spreads out over the gap before it reaches the next. Front: a thin aluminium sheet, pitted and
// scorched by the crossing; middle: a ceramic-fabric blanket on a hoop; rear: the thick backstop. Each bumper is built
// of radial petals on a rim hoop truss, with tension stays between them and lights on the rims.
const WH = { x0: 330, xs: [338, 360, 382], Rs: [110, 104, 98], RX: 3.2 };
const BUMP = [{ c: [196, 192, 182], g: 0.95 }, { c: [214, 204, 178], g: 0.9 }, { c: [176, 180, 186], g: 1 }];          // rear, middle, front
function bumper(ctx, k, t, i, R, front) {
  const x = WH.xs[i], RX = WH.RX, B = BUMP[i], col = (c, f) => rgba(shade(c, f));
  // the disc, nearly edge-on: its aft face toward us, shaded across, darker toward the bottom
  const g = ctx.createLinearGradient(0, -R * k, 0, R * k); g.addColorStop(0, col(B.c, 1.1 * B.g)); g.addColorStop(0.45, col(B.c, 0.86 * B.g)); g.addColorStop(1, col(B.c, 0.5 * B.g));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x * k, 0, RX * k, R * k, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.ellipse(x * k, 0, RX * k, R * k, 0, 0, Math.PI * 2); ctx.clip();
  // the petals: radial seams, and every other petal a shade apart
  for (let j = 0; j < 24; j++) { const a0 = j / 24 * Math.PI * 2, a1 = (j + 1) / 24 * Math.PI * 2; if (j % 2) { ctx.fillStyle = 'rgba(0,0,0,0.06)'; ctx.beginPath(); ctx.moveTo(x * k, 0); ctx.ellipse(x * k, 0, RX * k, R * k, 0, a0, a1); ctx.closePath(); ctx.fill(); } }
  ctx.strokeStyle = 'rgba(30,32,36,0.35)'; ctx.lineWidth = lw(k, 0.25);
  for (let j = 0; j < 24; j++) { const a = j / 24 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(x * k, 0); ctx.lineTo((x + Math.cos(a) * RX) * k, Math.sin(a) * R * k); ctx.stroke(); }
  for (const f2 of [0.3, 0.55, 0.8]) { ctx.beginPath(); ctx.ellipse(x * k, 0, RX * f2 * k, R * f2 * k, 0, 0, Math.PI * 2); ctx.stroke(); }
  if (i === 1 && detail(k) > 0.03) { ctx.strokeStyle = 'rgba(120,100,70,0.12)'; ctx.lineWidth = lw(k, 0.15); for (let y = -R; y < R; y += 1.6) { ctx.beginPath(); ctx.moveTo((x - RX) * k, y * k); ctx.lineTo((x + RX) * k, y * k); ctx.stroke(); } }    // the blanket's weave
  if (front) {      // pitting and scorch from the crossing: holes punched clean through, burn halos round them
    const sc = ctx.createLinearGradient(0, -R * k, 0, R * k); sc.addColorStop(0, 'rgba(70,52,38,0.25)'); sc.addColorStop(0.5, 'rgba(70,52,38,0.1)'); sc.addColorStop(1, 'rgba(70,52,38,0.3)'); ctx.fillStyle = sc; ctx.fillRect((x - RX) * k, -R * k, 2 * RX * k, 2 * R * k);
    if (detail(k) > 0.02) for (let j = 0; j < 46; j++) { const yy = (hash(j * 3 + 1) * 2 - 1) * R * 0.95, xx = x + (hash(j * 5 + 2) * 2 - 1) * RX * Math.sqrt(Math.max(0, 1 - (yy / R) ** 2)) * 0.9, r = 0.3 + hash(j + 7) * 0.8;
      ctx.fillStyle = 'rgba(60,44,32,0.22)'; ctx.beginPath(); ctx.ellipse(xx * k, yy * k, r * 0.5 * k, r * 1.4 * k, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(8,10,14,0.85)'; ctx.beginPath(); ctx.ellipse(xx * k, yy * k, r * 0.22 * k, r * 0.6 * k, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
  // the rim hoop: a light box truss round the edge, lit along the top; bolted segment joints
  ctx.strokeStyle = col(C.steel, 0.9); ctx.lineWidth = lw(k, 1.6); ctx.beginPath(); ctx.ellipse(x * k, 0, RX * k, R * k, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = col(C.steel, 0.55); ctx.lineWidth = lw(k, 0.6); ctx.beginPath(); ctx.ellipse(x * k, 0, (RX + 1.1) * k, (R + 1.1) * k, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,252,240,0.55)'; ctx.lineWidth = lw(k, 0.7); ctx.beginPath(); ctx.ellipse(x * k, 0, RX * k, R * k, 0, Math.PI * 0.62, Math.PI * 1.32); ctx.stroke();
  if (detail(k) > 0.02) { ctx.fillStyle = 'rgba(20,22,26,0.6)'; for (let j = 0; j < 48; j++) { const a = j / 48 * Math.PI * 2; ctx.fillRect((x + Math.cos(a) * (RX + 0.5)) * k - lw(k, 0.4), Math.sin(a) * (R + 0.5) * k - lw(k, 0.3), lw(k, 0.8), lw(k, 0.6)); } }
  // the mast collar where the bumper rides on it
  ctx.fillStyle = col(C.graphite, 1); ctx.fillRect((x - 1.6) * k, -4.2 * k, 3.2 * k, 8.4 * k); ctx.fillStyle = col(C.orange, 1); ctx.fillRect((x - 0.25) * k, -4.2 * k, 0.5 * k, 8.4 * k);
}
function shield(ctx, k, t, f) {
  const { x0, xs, Rs } = WH, n = Math.min(3, f * 3), R = i => Rs[i] * Math.max(0.08, Math.min(1, n - i)), xe = xs[Math.min(2, Math.ceil(n) - 1)] || xs[0];
  // the adapter off the spine's nose, flaring out to the mast, and the mast itself through every bumper
  { ctx.fillStyle = rgba(C.graphite); ctx.beginPath(); ctx.moveTo(x0 * k, -4 * k); ctx.lineTo((x0 + 5) * k, -5.5 * k); ctx.lineTo((x0 + 5) * k, 5.5 * k); ctx.lineTo(x0 * k, 4 * k); ctx.fill(); }
  dockRing(ctx, k, x0 + 0.8, 5, 1.6);
  cylH(ctx, x0 + 5, 0, xe - x0 - 3, 6, C.steelD, k, { seg: 4, end: 'right' });
  if (detail(k) > 0.03) { ctx.strokeStyle = rgba(C.gold, 0.7); ctx.lineWidth = lw(k, 0.3); ctx.beginPath(); ctx.moveTo((x0 + 5) * k, -3.4 * k); ctx.lineTo(xe * k, -3.4 * k); ctx.stroke(); }
  // back to front: each bumper, then the booms and stays out to it from the one behind
  const BOOM = [0.9, 0.42];
  for (let i = 0; i < 3; i++) {
    if (n <= i) break;
    if (i > 0) {
      for (const sy of [-1, 1]) for (const fr of BOOM) truss(ctx, xs[i - 1], sy * R(i - 1) * fr, xs[i], sy * R(i) * fr, 2.2, k, C.steel);
      ctx.strokeStyle = 'rgba(190,196,204,0.55)'; ctx.lineWidth = lw(k, 0.25);                                  // crossed tension stays between the booms
      for (const sy of [-1, 1]) { ctx.beginPath(); ctx.moveTo(xs[i - 1] * k, sy * R(i - 1) * 0.9 * k); ctx.lineTo(xs[i] * k, sy * R(i) * 0.42 * k); ctx.moveTo(xs[i - 1] * k, sy * R(i - 1) * 0.42 * k); ctx.lineTo(xs[i] * k, sy * R(i) * 0.9 * k); ctx.stroke(); }
    } else {
      ctx.strokeStyle = rgba(C.steel); ctx.lineWidth = lw(k, 1);                                                    // the rear bumper's stays to the spine
      for (const sy of [-1, 1]) for (const fr of BOOM) { ctx.beginPath(); ctx.moveTo((x0 + 2) * k, sy * 4 * k); ctx.lineTo(xs[0] * k, sy * R(0) * fr * k); ctx.stroke(); }
    }
    bumper(ctx, k, t, i, R(i), i === 2);
  }
  if (n >= 3) {
    // the dust detector on the front bumper's hub, and nav lights at the rims' top and bottom
    block(ctx, xs[2] + 1.2, -2.4, 3.4, 4.8, C.graphite, k); ctx.fillStyle = rgba(C.glass); ctx.fillRect((xs[2] + 3.6) * k, -1.2 * k, 0.8 * k, 2.4 * k);
    for (let i = 0; i < 3; i++) { navLight(ctx, xs[i], -Rs[i] - 1.4, k, 'red', t + i * 0.3); navLight(ctx, xs[i], Rs[i] + 1.4, k, 'green', t + i * 0.3); }
  }
}
// tenders hauling the departure load out from the station: each comes in from aft, slides its cassette into the next
// empty bay of its kind, backs off and climbs away. h.u: 0..1 through the round trip (unloaded at 0.5)
function tenders(ctx, k, t, haul) {
  const S = spheres(), cr = CL.R * 0.22, ease = f => f * f * (3 - 2 * f), seg = (u, a, b) => Math.max(0, Math.min(1, (u - a) / (b - a)));
  const before = {};
  for (const h of haul) {
    const u = h.u; if (u < 0.3 || u > 0.68) continue;
    const fr = STOCK ? STOCK[h.k] || 0 : 0;
    const q = Math.max(0, Math.min(3, Math.floor(fr * 4 + 1e-6) - (u >= 0.5 ? 1 : 0) + (before[h.k] || 0))); if (u < 0.5) before[h.k] = (before[h.k] || 0) + 1;
    const ft = (q + 0.5) / 4, sp = S.find(s => s.key === h.k && ft >= s.lo - 1e-9 && ft < s.lo + s.per) || S[0];
    const j = Math.min(CL.NB - 1, Math.floor((ft - sp.lo) / sp.per * CL.NB)), b = bayAt(j);
    const bx = sp.x + b.x * sp.R, by = sp.y - b.y * sp.R;
    const dock = [bx - TENDER_CAS * cr, by], near = [dock[0] - 16, by + sp.sy * 4], from = [sp.x - 240, sp.sy * 200], away = [sp.x - 220, sp.sy * 190];
    let p, ang = 0, burn = 0, cas = 1, a = 1, flip = false;
    if (u < 0.42) { const e = ease(seg(u, 0.3, 0.42)); p = [from[0] + (near[0] - from[0]) * e, from[1] + (near[1] - from[1]) * e]; ang = Math.atan2(near[1] - from[1], near[0] - from[0]) * (1 - e) * 0.5; burn = 1 - e; a = Math.min(1, seg(u, 0.3, 0.32)); }
    else if (u < 0.45) { const e = ease(seg(u, 0.42, 0.45)); p = [near[0] + (dock[0] - near[0]) * e, near[1] + (dock[1] - near[1]) * e]; }
    else if (u < 0.53) { p = dock; cas = 1 - ease(seg(u, 0.46, 0.5)); }
    else if (u < 0.56) { const e = ease(seg(u, 0.53, 0.56)); p = [dock[0] + (near[0] - dock[0]) * e, dock[1] + (near[1] - dock[1]) * e]; cas = 0; }
    else { const e = ease(seg(u, 0.56, 0.68)); p = [near[0] + (away[0] - near[0]) * e * e, near[1] + (away[1] - near[1]) * e * e]; flip = e > 0.12; ang = Math.atan2(away[1] - near[1], near[0] - away[0]) * Math.min(1, e * 2); burn = e; cas = 0; a = 1 - seg(u, 0.64, 0.68); }
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(p[0] * k, p[1] * k); if (flip) ctx.scale(-1, 1); ctx.rotate(ang); drawTender(ctx, cr * k, KN[h.k], t, { burn, cas }); ctx.restore();
  }
}
const DRAW = { keel, drive, tanks, rings, shield, bridge };

// ---------------------------------------------------------------- construction and ghosts
function ghost(ctx, id, k) {
  const [x0, x1] = SPAN[id];
  ctx.save(); ctx.setLineDash([lw(k, 4), lw(k, 3)]); ctx.strokeStyle = rgba(C.orange, 0.45); ctx.lineWidth = Math.max(0.8, 0.4 * k);
  if (id === 'keel') { ctx.strokeRect(x0 * k, -3.5 * k, (x1 - x0) * k, 7 * k); }
  else if (id === 'drive') { ctx.beginPath(); ctx.rect(-540 * k, -8 * k, 218 * k, 16 * k); ctx.rect(-560 * k, -31 * k, 8 * k, 62 * k); ctx.moveTo(-552 * k, -30 * k); ctx.lineTo(-540 * k, -15 * k); ctx.moveTo(-552 * k, 30 * k); ctx.lineTo(-540 * k, 15 * k); ctx.rect(-316 * k, -34 * k, 15 * k, 68 * k); ctx.stroke(); }   // mirror reactor, nozzle coil, shield
  else if (id === 'tanks') { ctx.strokeRect(-296 * k, -112 * k, 82 * k, 224 * k); ctx.beginPath(); for (const sp of spheres()) { ctx.moveTo((sp.x + sp.R) * k, sp.y * k); ctx.arc(sp.x * k, sp.y * k, sp.R * k, 0, Math.PI * 2); } ctx.stroke(); }
  else if (id === 'rings') { for (const x of [8, 82]) { ctx.beginPath(); ctx.ellipse(x * k, 0, 11 * k, 88 * k, 0, 0, Math.PI * 2); ctx.stroke(); } ctx.strokeRect(-48 * k, -8 * k, 186 * k, 16 * k); }
  else if (id === 'bridge') { ctx.strokeRect(152 * k, -26 * k, 86 * k, 52 * k); ctx.strokeRect(238 * k, -9 * k, 68 * k, 18 * k); }
  else if (id === 'shield') { ctx.beginPath(); WH.xs.forEach((x, i) => { ctx.moveTo((x + WH.RX) * k, 0); ctx.ellipse(x * k, 0, WH.RX * k, WH.Rs[i] * k, 0, 0, Math.PI * 2); }); ctx.stroke(); }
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
let LIVE = false, ENGINE = 'mirror', RAD = 'belt';                                         // the main engine: 'daedalus' or one of ENGINES
export function drawArk3(ctx, k, st) {
  ENGINE = st.engine || 'mirror'; RAD = st.rad || 'belt'; STOCK = st.stock || null;                          // the game's Ark: the magnetic-mirror drive
  LIVE = style() >= 9 && (st.built || 0) >= 6 && !st.blueprint;
  drawArk3_(ctx, k, st);
  if (style() >= 9 && (st.built || 0) >= 6 && !st.blueprint) underway(ctx, k, time());
  else if (style() >= 9) { const T = time(); 
    // construction tugs bring structure to the build front: each docks a segment, the segment stays, the tug goes back
    for (let i = 0; i < 3; i++) { const tx = [-190, -40, 110][i], ty = [-16, 16, -16][i], r = dockRun(T, { from: [-420, ty * 2], near: [tx - 12, ty], dock: [tx - 3.6, ty], away: [-420, ty * 3], off: i * 13 });
      const carry = r.phase === 'in' || r.phase === 'final';
      ctx.save(); ctx.globalAlpha *= carry ? r.fade : r.phase === 'out' ? Math.max(0, 1 - r.u * 1.4) : 1;
      truss(ctx, (carry ? r.x : tx - 3.6) + 1.2, (carry ? r.y : ty), (carry ? r.x : tx - 3.6) + 7, (carry ? r.y : ty), 1.2, k, C.steel); ctx.restore();
      ctx.save(); ctx.globalAlpha *= r.fade; tug(ctx, r.x, r.y, k, 0, 1.2); ctx.restore(); } }
  else if (style() >= 8) { const T = time(); for (let i = 0; i < 3; i++) { const u = (T * 0.012 + i / 3) % 1; tug(ctx, -320 + u * 640, (i - 1) * 26 + Math.sin(T * 0.2 + i) * 3, k, 0, 1.2); } }
  if (st.haul && st.haul.length && (st.built || 0) >= 5) tenders(ctx, k, st.t || 0, st.haul);
}

// ---------------------------------------------------------------- the finished ship, alive
// The finished Ark is busy: a lander shuttles between the bridge port and the hub airlock, a cargo arm rides the keel
// loading colony kits, an inspection drone circles the tank farm with its floodlight, a chase of running lights sweeps
// the spine, and the bow shield sparks now and then as dust grains strike it.
function underway(ctx, k, T) {
  ferry(ctx, k, T);
  // running lights: a pulse travelling along the keel from bow to stern, like an approach light
  { const head = 300 - ((T * 140) % 900);
    for (let x = -296; x < 236; x += 12) { if (x > -54 && x < 144) continue;                // only on the open girder: not on the hub drum or the bridge
      const d = x - head, b = d >= 0 && d < 60 ? (1 - d / 60) : 0;
      ctx.fillStyle = 'rgba(90,70,50,0.9)'; ctx.fillRect((x - 0.6) * k, -4.6 * k, 1.2 * k, 0.8 * k);                       // the lamp housing on the top chord
      if (b <= 0.02) continue;
      const g = ctx.createRadialGradient(x * k, -4.6 * k, 0, x * k, -4.6 * k, 3 * k); g.addColorStop(0, `rgba(255,236,200,${0.9 * b})`); g.addColorStop(1, 'rgba(255,236,200,0)'); ctx.fillStyle = g; ctx.fillRect((x - 3) * k, -7.6 * k, 6 * k, 6 * k); } }
  // the cargo arm: a carriage on the keel among the kit frames, a two-boom arm lifting a crate from one frame to another
  { const P = 34, ph = ((T % P) + P) % P, ease = f => f * f * (3 - 2 * f);
    const spots = [[161, -27], [205, 27], [183, -27], [227, 27]], n = Math.floor(((T / P) % 2 + 2) % 2) * 2, A = spots[n], B = spots[n + 1];
    // phases: reach A (0-6) · lift (6-8) · carry to B (8-20) · set down (20-22) · return to rest (22-30) · rest
    const rest = [194, -16]; let tgt, carry = false;
    if (ph < 6) tgt = lerp2(rest, A, ease(ph / 6)); else if (ph < 8) { tgt = lerp2(A, [A[0], A[1] * 1.2], ease((ph - 6) / 2)); carry = true; }
    else if (ph < 20) { tgt = arc2([A[0], A[1] * 1.2], [B[0], B[1] * 1.2], ease((ph - 8) / 12)); carry = true; }
    else if (ph < 22) { tgt = lerp2([B[0], B[1] * 1.2], B, ease((ph - 20) / 2)); carry = true; } else if (ph < 30) tgt = lerp2(B, rest, ease((ph - 22) / 8)); else tgt = rest;
    const cx = Math.max(158, Math.min(230, tgt[0] * 0.8 + 194 * 0.2)), by = tgt[1] < 0 ? -4 : 4;
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect((cx - 4) * k, (by - (by < 0 ? 2 : 0)) * k, 8 * k, 2 * k); ctx.fillStyle = rgba(C.hazard); ctx.fillRect((cx - 4) * k, (by < 0 ? by - 2 : by + 1.4) * k, 8 * k, lw(k, 0.6));
    const sx = cx, sy = by < 0 ? by - 2 : by + 2, L1 = 16, L2 = 16, dx = tgt[0] - sx, dy = tgt[1] - sy, D = Math.min(L1 + L2 - 0.5, Math.hypot(dx, dy));
    const a0 = Math.atan2(dy, dx), cb = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)))), sh = a0 + (dy < 0 ? cb : -cb);
    const ex = sx + Math.cos(sh) * L1, ey = sy + Math.sin(sh) * L1, wx = sx + Math.cos(a0) * D, wy = sy + Math.sin(a0) * D;
    ctx.lineCap = 'round'; ctx.strokeStyle = rgba(C.bone); ctx.lineWidth = lw(k, 1.6); ctx.beginPath(); ctx.moveTo(sx * k, sy * k); ctx.lineTo(ex * k, ey * k); ctx.lineTo(wx * k, wy * k); ctx.stroke();
    ctx.strokeStyle = rgba(C.orange); ctx.lineWidth = lw(k, 0.5); ctx.beginPath(); ctx.moveTo(sx * k, sy * k); ctx.lineTo(ex * k, ey * k); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = rgba(C.graphite); for (const [jx, jy] of [[sx, sy], [ex, ey], [wx, wy]]) { ctx.beginPath(); ctx.arc(jx * k, jy * k, 1.3 * k, 0, Math.PI * 2); ctx.fill(); }
    if (carry) { block(ctx, wx - 5, wy + (wy < 0 ? -7.5 : 0.8), 10, 6.6, shade(C.bone, 0.9), k); ctx.fillStyle = rgba(C.orange); ctx.fillRect((wx - 5) * k, (wy + (wy < 0 ? -3 : 3.8)) * k, 10 * k, lw(k, 0.6)); } }
  // the inspection drone: a slow ellipse round the tank farm, floodlight on the tanks, beacon blinking; behind the farm on
  // its far pass (dimmed and small), in front on its near pass
  { const a = T * 0.07, x = -140 + Math.cos(a) * 82, y = Math.sin(a) * 50, near = Math.sin(a + Math.PI / 2) > 0, s = near ? 1.4 : 0.9;
    ctx.save(); ctx.globalAlpha *= near ? 1 : 0.55;
    const lx = -140 - x, ly = -y, ll = Math.hypot(lx, ly) || 1, ux = lx / ll, uy = ly / ll;
    const g = ctx.createLinearGradient(x * k, y * k, (x + ux * 34) * k, (y + uy * 34) * k); g.addColorStop(0, 'rgba(255,246,220,0.35)'); g.addColorStop(1, 'rgba(255,246,220,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x * k, y * k); ctx.lineTo((x + ux * 34 - uy * 9) * k, (y + uy * 34 + ux * 9) * k); ctx.lineTo((x + ux * 34 + uy * 9) * k, (y + uy * 34 - ux * 9) * k); ctx.closePath(); ctx.fill();
    tug(ctx, x, y, k, Math.atan2(uy, ux) * 0.15, s * 1.6);
    if ((T % 1.6) < 0.12) { const bg = ctx.createRadialGradient(x * k, (y - 2) * k, 0, x * k, (y - 2) * k, 3 * k); bg.addColorStop(0, 'rgba(255,80,60,0.95)'); bg.addColorStop(1, 'rgba(255,80,60,0)'); ctx.fillStyle = bg; ctx.fillRect((x - 3) * k, (y - 5) * k, 6 * k, 6 * k); }
    ctx.restore(); }
  // the lander: undocks from the bridge's lower port, flies over to the hub's airlock, docks, then goes home again
  { const P = 70, ph = ((T % P) + P) % P, ease = f => f * f * (3 - 2 * f);
    const PORT = [250, 18.8], PN = [250, 40], LOCK = [123, -24.8], LN = [123, -46];
    let p, puff = false;
    if (ph < 10) p = PORT; else if (ph < 14) { p = lerp2(PORT, PN, ease((ph - 10) / 4)); puff = true; }
    else if (ph < 30) p = arc2(PN, LN, ease((ph - 14) / 16), -60); else if (ph < 35) { p = lerp2(LN, LOCK, ease((ph - 30) / 5)); puff = true; }
    else if (ph < 45) p = LOCK; else if (ph < 49) { p = lerp2(LOCK, LN, ease((ph - 45) / 4)); puff = true; }
    else if (ph < 65) p = arc2(LN, PN, ease((ph - 49) / 16), -60); else { p = lerp2(PN, PORT, ease((ph - 65) / 5)); puff = true; }
    const up = ph >= 30 && ph < 49;                                              // docked nose-down on the hub, nose-up on the bridge port
    ctx.save(); ctx.translate(p[0] * k, p[1] * k); ctx.rotate(up ? Math.PI / 2 : -Math.PI / 2); ctx.scale(1.6, 1.6);
    cylH(ctx, -6, 0, 12, 6, C.bone, k, { end: 'right', seg: 3 }); stripe(ctx, -6, 1.6, 12, 0.5, k);
    ctx.fillStyle = rgba(C.glass); ctx.fillRect(3.4 * k, -1.8 * k, 1.6 * k, 1.2 * k);
    ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.5); ctx.beginPath();                     // splayed landing legs and their pads
    for (const s2 of [-1, 1]) { ctx.moveTo(-3 * k, s2 * 2.6 * k); ctx.lineTo(-7.4 * k, s2 * 5 * k); ctx.moveTo(-7.8 * k, s2 * 4.2 * k); ctx.lineTo(-7.8 * k, s2 * 5.8 * k); } ctx.stroke();
    ctx.fillStyle = rgba(C.gold, 0.8); ctx.fillRect(-5.6 * k, -3 * k, 2.4 * k, 6 * k);                       // foil-wrapped descent stage
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-7.2 * k, -2 * k, 1.2 * k, 4 * k);
    if (puff && (T * 3) % 1 < 0.5) { const g = ctx.createRadialGradient(6.5 * k, 0, 0, 6.5 * k, 0, 3 * k); g.addColorStop(0, 'rgba(240,244,250,0.7)'); g.addColorStop(1, 'rgba(240,244,250,0)'); ctx.fillStyle = g; ctx.fillRect(3.5 * k, -3 * k, 6 * k, 6 * k); }
    if (!puff && ph >= 14 && ph < 65 && !(ph >= 35 && ph < 45)) { const g = ctx.createRadialGradient(-8.5 * k, 0, 0, -8.5 * k, 0, 4 * k); g.addColorStop(0, 'rgba(255,230,190,0.75)'); g.addColorStop(1, 'rgba(255,200,150,0)'); ctx.fillStyle = g; ctx.fillRect(-12.5 * k, -4 * k, 8 * k, 8 * k); }
    ctx.restore(); }
  // dust strikes on the shield: a hard white flash on the front bumper, sparks thrown off it, and a moment later the
  // spreading debris cloud lighting a wider, fainter patch on the middle bumper
  for (let q = 0; q < 3; q++) { const P = 4.3 + q * 1.7, n = Math.floor(T / P), ph = T - n * P; if (ph > 0.75) continue;
    const xf = WH.xs[2], yy = (hash(n * 13 + q * 101) * 2 - 1) * WH.Rs[2] * 0.85, xx = xf + WH.RX * Math.sqrt(Math.max(0, 1 - (yy / WH.Rs[2]) ** 2)), f = Math.max(0, 1 - ph / 0.6);
    if (f > 0) { const g = ctx.createRadialGradient(xx * k, yy * k, 0, xx * k, yy * k, (2 + ph * 10) * k); g.addColorStop(0, `rgba(235,240,255,${0.95 * f})`); g.addColorStop(1, 'rgba(160,190,255,0)'); ctx.fillStyle = g; ctx.fillRect((xx - 9) * k, (yy - 9) * k, 18 * k, 18 * k);
      ctx.fillStyle = `rgba(255,236,200,${f})`; for (let j = 0; j < 5; j++) { const a = -1.2 + hash(n * 7 + j + q) * 2.4, r = ph * (14 + j * 4); ctx.fillRect((xx + Math.cos(a) * r) * k, (yy + Math.sin(a) * r) * k, lw(k, 0.6), lw(k, 0.6)); } }
    const p2 = ph - 0.12; if (p2 > 0 && p2 < 0.5) { const f2 = 1 - p2 / 0.5, xm = WH.xs[1] + WH.RX * 0.6, r = 4 + p2 * 30, g = ctx.createRadialGradient(xm * k, yy * k, 0, xm * k, yy * k, r * k); g.addColorStop(0, `rgba(255,200,150,${0.45 * f2})`); g.addColorStop(1, 'rgba(255,170,120,0)'); ctx.fillStyle = g; ctx.fillRect((xm - r) * k, (yy - r) * k, 2 * r * k, 2 * r * k); } }
}
function lerp2(a, b, f) { return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }
// a gentle arc between two points, bowed by `bow` metres (default: up)
function arc2(a, b, f, bow = -14) { const p = lerp2(a, b, f); return [p[0], p[1] + bow * Math.sin(f * Math.PI)]; }

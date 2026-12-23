// Proposed: satellites, station modules and the station, payloads as they ride in the stack, and the freighter.
// References: real hardware (Landsat/WorldView buses, Hubble and JWST, Intelsat/Eutelsat comsats, the ISS's nodes, the
// Bigelow B330 inflatable, Canadarm2), and The Martian / For All Mankind for how believable hardware is detailed.
// Everything is sized so that it fits the fairing that carried it: survey and comm birds ≤ 2.4 m wide stowed, station
// modules 2.6–3 m wide (the habitat inflates to 4 m once docked).
import { lightRect, ringSpokesNear, C, rgba, mix, shade, lw, detail, cylH, cylV, sphere, block, foil, truss, radiator, solarWing, dish, port, rcs, navLight, windows, stencil, stripe, ring, pipe, greeble, hash, night, bell, mark, style, time, growRack, plant, hazard } from '../kit.js';

// ================================================================ satellites (centred on the bus; f = how unfolded, 0..1)
export function drawSat2(ctx, id, k, t, f = 1) {
  if (id === 'comm1') return comm(ctx, k, t, f);
  if (id === 'sat2') return telescope(ctx, k, t, f);
  return survey(ctx, k, t, f);
}
// a wing that unfolds panel by panel along x (dir ±1): yoke, then n panels of w × h
function wing2(ctx, x, y, dir, n, w, h, k, f) {
  if (f < 0.04) {
    // stowed: the panels folded into a flat stack against the side of the bus, held by launch locks
    ctx.fillStyle = '#3a3c40'; ctx.fillRect((dir > 0 ? x : x - 0.28) * k, (y - h / 2) * k, 0.28 * k, h * k);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; for (let i = 1; i < n; i++) ctx.fillRect((dir > 0 ? x + i * 0.07 : x - i * 0.07) * k, (y - h / 2) * k, lw(k, 0.02), h * k);
    ctx.fillStyle = rgba(C.steelD); for (const yy of [-h * 0.35, h * 0.35]) ctx.fillRect((dir > 0 ? x : x - 0.34) * k, (y + yy - 0.06) * k, 0.34 * k, 0.12 * k);
    return;
  }
  const yoke = 0.5 + 0.6 * Math.min(1, f * 3);
  pipe(ctx, x, y, x + dir * yoke, y, k, 0.12, C.steel);
  ctx.strokeStyle = rgba(C.steel); ctx.lineWidth = lw(k, 0.06); ctx.beginPath(); ctx.moveTo(x * k, y * k); ctx.lineTo((x + dir * yoke) * k, (y - h * 0.4) * k); ctx.moveTo(x * k, y * k); ctx.lineTo((x + dir * yoke) * k, (y + h * 0.4) * k); ctx.stroke();
  for (let i = n - 1; i >= 0; i--) {
    const open = Math.max(0, Math.min(1, f * n * 1.2 - i * 0.9));
    const px = x + dir * (yoke + i * (w + 0.05) * open), x0 = dir > 0 ? px : px - w;
    // folded panels show their dark backs stacked at the yoke; open ones show cells
    const back = open < 0.5 && i > 0;
    const g = ctx.createLinearGradient(x0 * k, (y - h / 2) * k, (x0 + w) * k, (y + h / 2) * k);
    if (back) { g.addColorStop(0, '#4a4c50'); g.addColorStop(1, '#2a2b2e'); } else { g.addColorStop(0, rgba(mix(C.cell, [70, 92, 140], 0.3))); g.addColorStop(1, rgba(shade(C.cell, 0.75))); }
    ctx.fillStyle = g; ctx.fillRect(x0 * k, (y - h / 2) * k, w * k, h * k);
    if (!back && detail(k) > 0.3) { ctx.fillStyle = 'rgba(150,170,210,0.2)'; for (let c = 1; c < 4; c++) ctx.fillRect((x0 + c * w / 4) * k, (y - h / 2) * k, lw(k, 0.02), h * k); for (let r = 1; r < 6; r++) ctx.fillRect(x0 * k, (y - h / 2 + r * h / 6) * k, w * k, lw(k, 0.02)); }
    ctx.strokeStyle = rgba([196, 168, 108], 0.8); ctx.lineWidth = lw(k, 0.03); ctx.strokeRect(x0 * k, (y - h / 2) * k, w * k, h * k);
  }
}
// survey bird: an Earth-observation bus. Hex-ish box in gold and silver foil, a camera barrel pointing down (nadir),
// one three-panel wing on a yoke, star-tracker baffles, a whip antenna, the launch adapter ring
function survey(ctx, k, t, f) {
  wing2(ctx, 0.95, -0.2, 1, 3, 1.1, 1.5, k, f);
  // the bus: front face silver, side face in gold foil (seen in three-quarter)
  foil(ctx, -0.95, -1, 0.55, 1.9, k, 3, true);
  block(ctx, -0.4, -1, 1.35, 1.9, mix(C.silver, C.bone, 0.3), k);
  foil(ctx, -0.4, -0.55, 1.35, 0.95, k, 5, false);
  ctx.fillStyle = rgba(shade(C.bone, 0.95)); ctx.fillRect(-0.95 * k, -1.08 * k, 1.9 * k, lw(k, 0.08));   // top deck
  // the camera: a baffled barrel down from the bus
  cylV(ctx, 0.25, 1.75, 0.7, 0.85, C.graphite, k, {});
  ctx.fillStyle = '#0c0d0f'; ctx.beginPath(); ctx.ellipse(0.25 * k, 1.75 * k, 0.33 * k, 0.09 * k, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = rgba([90, 120, 170], 0.5); ctx.beginPath(); ctx.ellipse(0.25 * k, 1.73 * k, 0.18 * k, 0.04 * k, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-0.55 * k, 0.9 * k, 1.5 * k, lw(k, 0.12));                 // adapter ring
  // star trackers, a whip antenna, a thruster, the program mark
  for (const sx of [-0.7, -0.45]) { ctx.fillStyle = rgba(C.carbon); ctx.fillRect(sx * k, -1.38 * k, 0.18 * k, 0.3 * k); }
  pipe(ctx, 0.6, -1.05, 0.75, -1.9, k, 0.03, C.steel);
  ctx.fillStyle = rgba(C.orange); ctx.fillRect(-0.35 * k, -0.85 * k, 0.05 * k, 0.3 * k);
  rcs(ctx, -0.9, 0.8, k * 0.5);
}
// science bird: a space telescope. Long tube with its aperture door swinging open, a curved sunshade along the sunward
// side, a service bus with two wings at its base, a high-gain dish on a boom
function telescope(ctx, k, t, f) {
  // wings off the bus
  wing2(ctx, 1.3, 2.2, 1, 3, 1.15, 1.6, k, f); wing2(ctx, -1.3, 2.2, -1, 3, 1.15, 1.6, k, f);
  // service bus (hexagonal, gold foil)
  foil(ctx, -1.3, 1.3, 2.6, 1.8, k, 9, true);
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(0.5 * k, 1.3 * k, 0.8 * k, 1.8 * k);
  // the tube
  cylV(ctx, 0, 1.3, 2, 5.2, mix(C.silver, C.bone, 0.4), k, { seg: 1.3 });
  if (detail(k) > 0.2) foil(ctx, -1, -2.9, 2, 1.1, k, 4, false);
  // sunshade: a curved shell along the left (sunward) side
  ctx.fillStyle = rgba(shade(C.bone, 0.92)); ctx.beginPath(); ctx.moveTo(-1 * k, 0.8 * k); ctx.quadraticCurveTo(-1.7 * k, -1.6 * k, -1.35 * k, -4.4 * k); ctx.lineTo(-1 * k, -3.9 * k); ctx.closePath(); ctx.fill();
  // aperture ring and the door, hinged on the right, opening with f
  ctx.fillStyle = rgba(C.carbon); ctx.fillRect(-1.05 * k, -4.05 * k, 2.1 * k, 0.22 * k);
  ctx.fillStyle = '#08090a'; ctx.beginPath(); ctx.ellipse(0, -3.95 * k, 0.95 * k, 0.22 * k, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(1 * k, -4 * k); ctx.rotate(-Math.PI * 0.55 * f);
  ctx.fillStyle = rgba(shade(C.bone, 0.95)); ctx.beginPath(); ctx.ellipse(-1 * k, 0, 1 * k, 0.2 * k, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // high-gain dish on a boom, unfolding
  const ba = 2.5 - 0.9 * f; pipe(ctx, -1.2, 2.6, -1.2 + Math.cos(ba) * 1.6, 2.6 + Math.sin(ba) * 1.6, k, 0.06, C.steel);
  dish(ctx, -1.2 + Math.cos(ba) * 1.7, 2.6 + Math.sin(ba) * 1.7, 0.55, k, 2.4);
  ctx.fillStyle = rgba(C.orange); ctx.fillRect(0.6 * k, -1.4 * k, 0.06 * k, 0.5 * k);
  stencil(ctx, 'GF-SCI', 0.15, -0.6, k, 0.32, [60, 60, 60], 0.7, 'center', true);
}
// comm bird: a geostationary-class bus. Silver mirror radiators N/S, two long four-panel wings, two big deployable
// mesh reflectors that swing out on arms, a feed-horn deck
function comm(ctx, k, t, f) {
  wing2(ctx, 1.25, 0, 1, 4, 1.25, 1.9, k, f); wing2(ctx, -1.25, 0, -1, 4, 1.25, 1.9, k, f);
  block(ctx, -1.25, -1.5, 2.5, 3, mix(C.silver, C.bone, 0.25), k);
  foil(ctx, -1.25, -1.5, 2.5, 0.7, k, 11, true); foil(ctx, -1.25, 0.8, 2.5, 0.7, k, 13, true);
  // OSR mirror tiles in the middle band
  if (detail(k) > 0.2) for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = `rgba(${200 + hash(i + j * 9) * 40},${205 + hash(i * 3 + j) * 40},215,0.85)`; ctx.fillRect((-1.15 + i * 0.4) * k, (-0.7 + j * 0.72) * k, 0.36 * k, 0.66 * k); }
  // reflectors: gold mesh dishes folded flat against the east and west faces for launch, swung out on their arms to
  // hang beside the bus facing the planet (down) once deployed
  for (const sgn of [-1, 1]) {
    const e = f * f * (3 - 2 * f), cx = sgn * (1.42 + 1.25 * e), cy = -0.1 + 0.9 * e, rot = sgn * (Math.PI / 2) * (1 - e) + sgn * 0.35 * e;
    pipe(ctx, sgn * 1.25, 0.9, cx - sgn * 0.3 * e, cy - 0.15, k, 0.07, C.steel);
    ctx.save(); ctx.translate(cx * k, cy * k); ctx.rotate(rot);
    ctx.fillStyle = rgba(shade(C.gold, 0.7)); ctx.beginPath(); ctx.ellipse(0, -0.05 * k, 1.2 * k, 0.38 * k, 0, Math.PI, 0); ctx.fill();          // back of the dish
    ctx.fillStyle = rgba(mix(C.gold, C.bone, 0.18)); ctx.beginPath(); ctx.ellipse(0, 0, 1.2 * k, 0.4 * k, 0, 0, Math.PI); ctx.fill();               // the mesh face
    if (detail(k) > 0.25) { ctx.strokeStyle = 'rgba(90,70,30,0.4)'; ctx.lineWidth = lw(k, 0.02); for (let r = 1; r < 4; r++) { ctx.beginPath(); ctx.ellipse(0, 0, 1.2 * r / 4 * k, 0.4 * r / 4 * k, 0, 0, Math.PI); ctx.stroke(); } }
    ctx.restore();
  }
  // feed horns on the earth deck, a thruster, nav-free (satellites carry no lights), the program mark
  for (let i = -1; i <= 1; i++) { ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.moveTo((i * 0.5 - 0.15) * k, 1.5 * k); ctx.lineTo((i * 0.5 + 0.15) * k, 1.5 * k); ctx.lineTo((i * 0.5 + 0.22) * k, 1.95 * k); ctx.lineTo((i * 0.5 - 0.22) * k, 1.95 * k); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = rgba(C.orange); ctx.fillRect(-1.2 * k, -0.8 * k, 0.06 * k, 0.5 * k);
  bell(ctx, 0, -1.5, 0.15, 0.4, -0.5, k);
}

// ================================================================ station modules (horizontal, centred; v2 sizes)
export const MOD2 = { core: { L: 7.6, D: 3.8 }, lab: { L: 5.6, D: 2.8 }, hab: { L: 5.2, D: 4.2 }, depot: { L: 5, D: 2.8 }, bio: { L: 5.4, D: 3 }, air: { L: 3.4, D: 2.4 }, obs: { L: 5, D: 2.7 } };
// a pressurised hull: bone, quilted micrometeoroid blankets in rows, handrails, berthing rings at both ends
function hull(ctx, L, D, k, seed, col = C.bone) {
  // a barrel with conical end bulkheads (like the ISS's modules), quilted blankets, handrails, berthing rings
  const cone = Math.min(0.9, L * 0.14), body = L - 2 * cone, ring = D * 0.62;
  cylH(ctx, -body / 2, 0, body, D, col, k, { seg: body / 4, stringers: true });
  for (const s of [-1, 1]) {
    const x0 = s * body / 2, x1 = s * L / 2;
    const g = ctx.createLinearGradient(0, -D / 2 * k, 0, D / 2 * k);
    g.addColorStop(0, rgba(shade(col, 0.75))); g.addColorStop(0.24, rgba(shade(col, 0.98))); g.addColorStop(0.8, rgba(shade(col, 0.5))); g.addColorStop(1, rgba(shade(col, 0.42)));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0 * k, -D / 2 * k); ctx.lineTo(x1 * k, -ring / 2 * k); ctx.lineTo(x1 * k, ring / 2 * k); ctx.lineTo(x0 * k, D / 2 * k); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(Math.min(x0, x1) * k, -D / 2 * k, Math.abs(x1 - x0) * k, lw(k, 0.04));
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect((s > 0 ? x1 - 0.18 : x1) * k, -ring * 0.48 * k, 0.18 * k, ring * 0.96 * k);
  }
  const d = detail(k);
  if (d > 0.1) {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const f = hash(seed * 7 + i * 3 + j) * 0.08 - 0.04;
      ctx.fillStyle = f > 0 ? `rgba(255,255,255,${f * d})` : `rgba(0,0,0,${-f * d * 1.4})`;
      ctx.fillRect((-body / 2 + i * body / 4 + 0.05) * k, (-D / 2 + j * D / 3 + 0.05) * k, (body / 4 - 0.1) * k, (D / 3 - 0.1) * k);
    }
    ctx.fillStyle = rgba([186, 160, 96], 0.85 * d);
    for (let i = 0; i < 3; i++) ctx.fillRect((-body / 2 + 0.4 + i * body / 3) * k, (-D / 2 + 0.22) * k, (body / 3 - 0.8) * k, lw(k, 0.05));
    // an avionics box and a light fixture on the hull
    block(ctx, -body * 0.15, D / 2 - 0.05, body * 0.22, 0.28, C.graphite, k);
  }
}
export function drawModule2(ctx, m, k, t, seed = 1) {
  const d = MOD2[m] || MOD2.lab, L = d.L, D = d.D;
  if (m === 'core') {
    // the command core, the station's heart, and it looks it: a heavier hull with a double program stripe, a command
    // cupola, two rows of windows, control-moment-gyro housings, body radiators, RCS quads at both ends, the comms
    // mast, handrails, a docking target and nav lights
    hull(ctx, L, D, k, seed);
    { const g = ctx.createLinearGradient(0, -D / 2 * k, 0, D / 2 * k); g.addColorStop(0.6, 'rgba(10,12,18,0)'); g.addColorStop(1, 'rgba(10,12,18,0.28)'); ctx.fillStyle = g; ctx.fillRect(-L * 0.42 * k, -D / 2 * k, L * 0.84 * k, D * k); }
    stripe(ctx, -L / 2 + 0.3, D * 0.3, L - 0.6, 0.12, k); stripe(ctx, -L / 2 + 0.3, D * 0.3 - 0.22, L - 0.6, 0.05, k);
    port(ctx, 0, -D / 2, k, -Math.PI / 2, 1.2); port(ctx, 0, D / 2, k, Math.PI / 2, 1.2);    // radial ports (zenith/nadir)
    windows(ctx, -L / 2 + 0.8, -0.35, 4, 0.6, k, 0.3, 0.25, seed);
    windows(ctx, -L / 2 + 0.8, -0.85, 4, 0.6, k, 0.22, 0.16, seed + 5);
    mark(ctx, 0.95, 0.42, 0.5, k); stencil(ctx, 'GF STATION', 1.35, 0.42, k, 0.32, [70, 70, 70], 0.8, 'left');
    const dd = detail(k);
    if (dd > 0.08) {
      // the command cupola on the crown, ahead of the zenith port: a faceted dome of windows, lit from inside at night
      const cx = -L * 0.28, cy = -D / 2;
      ctx.fillStyle = rgba(shade(C.bone, 0.85)); ctx.fillRect((cx - 0.55) * k, (cy - 0.22) * k, 1.1 * k, 0.24 * k);
      ctx.fillStyle = rgba(C.graphite); ctx.beginPath(); ctx.moveTo((cx - 0.5) * k, (cy - 0.22) * k); ctx.lineTo((cx - 0.32) * k, (cy - 0.62) * k); ctx.lineTo((cx + 0.32) * k, (cy - 0.62) * k); ctx.lineTo((cx + 0.5) * k, (cy - 0.22) * k); ctx.closePath(); ctx.fill();
      ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.9) : rgba(mix(C.glass, [140, 170, 210], 0.25)); for (const dx of [-0.3, -0.08, 0.14]) { ctx.fillRect((cx + dx) * k, (cy - 0.55) * k, 0.16 * k, 0.28 * k); lightRect(ctx, (cx + dx) * k, (cy - 0.55) * k, 0.16 * k, 0.28 * k); }
      // control-moment-gyro housings under the hull (dark drums) and a pair of body-mounted radiator panels
      for (const x of [-L * 0.32, -L * 0.14]) { cylV(ctx, x, D / 2 + 0.42, 0.62, 0.42, C.graphite, k, {}); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect((x - 0.31) * k, (D / 2 + 0.02) * k, 0.62 * k, lw(k, 0.06)); }
      for (const x of [L * 0.12, L * 0.3]) { ctx.fillStyle = rgba([226, 228, 230]); ctx.fillRect((x - 0.4) * k, (D / 2 + 0.05) * k, 0.8 * k, 0.55 * k); ctx.fillStyle = 'rgba(0,0,0,0.14)'; for (let i = 1; i < 4; i++) ctx.fillRect((x - 0.4 + i * 0.2) * k, (D / 2 + 0.05) * k, lw(k, 0.02), 0.55 * k); }
      // RCS quads at both ends, the comms mast with a small dish, and a docking target by the zenith port
      for (const s2 of [-1, 1]) { rcs(ctx, s2 * (L / 2 - 1.1), -D / 2 + 0.05, k); rcs(ctx, s2 * (L / 2 - 1.1), D / 2 - 0.05, k); }
      pipe(ctx, L * 0.32, -D / 2, L * 0.32, -D / 2 - 1.1, k, 0.06, C.steel); dish(ctx, L * 0.32, -D / 2 - 1.25, 0.45, k, -0.6);
      ctx.strokeStyle = rgba(C.graphite); ctx.lineWidth = lw(k, 0.05); ctx.beginPath(); ctx.arc(0.75 * k, -D * 0.28 * k, 0.22 * k, 0, Math.PI * 2); ctx.moveTo(0.53 * k, -D * 0.28 * k); ctx.lineTo(0.97 * k, -D * 0.28 * k); ctx.stroke();
      // gold handrails along both flanks, and nav lights at the ends
      ctx.strokeStyle = rgba(C.gold, 0.85); ctx.lineWidth = lw(k, 0.06); ctx.beginPath();
      for (const y of [-D * 0.44, D * 0.44]) { ctx.moveTo(-L * 0.36 * k, y * k); ctx.lineTo(L * 0.36 * k, y * k); for (let x = -L * 0.36; x <= L * 0.36 + 0.01; x += L * 0.12) { ctx.moveTo(x * k, y * k); ctx.lineTo(x * k, (y - Math.sign(y) * 0.12) * k); } } ctx.stroke();
      navLight(ctx, -L / 2 + 0.25, -D * 0.3, k, 'red', t, seed); navLight(ctx, L / 2 - 0.25, -D * 0.3, k, 'green', t, seed + 1);
      stencil(ctx, 'COMMAND', -L * 0.2, D * 0.12, k, 0.26, [90, 90, 92], 0.75, 'center');
    }
  } else if (m === 'lab') {
    hull(ctx, L, D, k, seed);
    ctx.fillStyle = rgba(C.sci, 0.9); ctx.fillRect((-L / 2 + 0.3) * k, D * 0.28 * k, (L - 0.6) * k, Math.max(1, 0.1 * k));
    // the external experiment platform under it: a frame with payload boxes, and the science airlock
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-L * 0.35 * k, (D / 2) * k, L * 0.7 * k, 0.15 * k);
    for (let i = 0; i < 4; i++) block(ctx, -L * 0.33 + i * L * 0.17, D / 2 + 0.15, L * 0.14, 0.45 + hash(seed + i) * 0.25, i % 2 ? C.graphite : C.bone, k);
    cylV(ctx, L * 0.25, -D / 2, 0.9, 0.5, C.bone, k, {});
    windows(ctx, -L / 2 + 0.7, -D * 0.2, 3, 0.75, k, 0.35, 0.3, seed);          // (a row of portholes: the crew's side)
  } else if (m === 'hab') {
    // inflatable: fabric hull in soft bands with a rigid collar at each end and window clusters
    const g = ctx.createLinearGradient(0, -D / 2 * k, 0, D / 2 * k);
    g.addColorStop(0, rgba(shade([214, 206, 188], 0.85))); g.addColorStop(0.25, rgba([226, 218, 200])); g.addColorStop(0.8, rgba(shade([214, 206, 188], 0.6))); g.addColorStop(1, rgba(shade([214, 206, 188], 0.5)));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-L / 2 * k, -D * 0.36 * k); ctx.quadraticCurveTo(-L * 0.45 * k, -D / 2 * k, -L * 0.3 * k, -D / 2 * k); ctx.lineTo(L * 0.3 * k, -D / 2 * k); ctx.quadraticCurveTo(L * 0.45 * k, -D / 2 * k, L / 2 * k, -D * 0.36 * k);
    ctx.lineTo(L / 2 * k, D * 0.36 * k); ctx.quadraticCurveTo(L * 0.45 * k, D / 2 * k, L * 0.3 * k, D / 2 * k); ctx.lineTo(-L * 0.3 * k, D / 2 * k); ctx.quadraticCurveTo(-L * 0.45 * k, D / 2 * k, -L / 2 * k, D * 0.36 * k); ctx.closePath(); ctx.fill();
    if (detail(k) > 0.1) { ctx.strokeStyle = 'rgba(0,0,0,0.1)'; ctx.lineWidth = lw(k, 0.03); for (let i = 1; i < 7; i++) { const x = -L / 2 + i * L / 7; ctx.beginPath(); ctx.moveTo(x * k, -D / 2 * k); ctx.quadraticCurveTo((x + 0.1) * k, 0, x * k, D / 2 * k); ctx.stroke(); } }
    for (const s of [-1, 1]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect((s > 0 ? L / 2 - 0.35 : -L / 2) * k, -D * 0.36 * k, 0.35 * k, D * 0.72 * k); }
    // depth: the soft hull bulges between its straps (lit tops, shaded undersides), a darker band toward its underside
    // and shadow where the fabric tucks into each end collar
    if (detail(k) > 0.06) {
      for (let i = 0; i < 7; i++) { const x = -L / 2 + (i + 0.5) * L / 7, w = L / 7 * 0.42;
        const g2 = ctx.createLinearGradient(0, -D * 0.45 * k, 0, D * 0.45 * k); g2.addColorStop(0, 'rgba(255,255,255,0.10)'); g2.addColorStop(0.35, 'rgba(255,255,255,0)'); g2.addColorStop(0.7, 'rgba(0,0,0,0.06)'); g2.addColorStop(1, 'rgba(0,0,0,0.16)');
        ctx.fillStyle = g2; ctx.beginPath(); ctx.ellipse(x * k, 0, w * k, D * 0.45 * k, 0, 0, Math.PI * 2); ctx.fill(); }
      for (const s2 of [-1, 1]) { const g3 = ctx.createLinearGradient(s2 * L / 2 * k, 0, s2 * (L / 2 - 0.7) * k, 0); g3.addColorStop(0, 'rgba(0,0,0,0.3)'); g3.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g3; ctx.fillRect(Math.min(s2 * L / 2, s2 * (L / 2 - 0.7)) * k, -D * 0.4 * k, 0.7 * k, D * 0.8 * k); }
      for (const s2 of [-1, 1]) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; for (let y = -D * 0.32; y <= D * 0.32; y += D * 0.16) ctx.fillRect((s2 > 0 ? L / 2 - 0.22 : -L / 2 + 0.1) * k, y * k, lw(k, 0.08), lw(k, 0.08)); }   // collar bolts
    }
    windows(ctx, -0.9, -0.45, 3, 0.65, k, 0.42, 0.42, seed + 3);
    stripe(ctx, -L * 0.3, D * 0.34, L * 0.6, 0.1, k);
    if (detail(k) > 0.2) {
      // restraint straps over the soft hull, gold handrails, a small cupola of windows, stowed payload boxes and an
      // EVA floodlight; the name stencilled by the hatch
      ctx.strokeStyle = 'rgba(120,112,96,0.45)'; ctx.lineWidth = lw(k, 0.05);
      ctx.beginPath(); for (const y of [-D * 0.22, D * 0.12]) { ctx.moveTo(-L * 0.42 * k, y * k); ctx.lineTo(L * 0.42 * k, y * k); } ctx.stroke();
      ctx.strokeStyle = rgba(C.gold, 0.85); ctx.lineWidth = lw(k, 0.06); ctx.beginPath();
      for (const y of [-D * 0.42, D * 0.42]) { ctx.moveTo(-L * 0.28 * k, y * k); ctx.lineTo(L * 0.28 * k, y * k); for (let x = -L * 0.28; x <= L * 0.28; x += L * 0.14) { ctx.moveTo(x * k, y * k); ctx.lineTo(x * k, (y + Math.sign(y) * -0.12) * k); } } ctx.stroke();
      ctx.fillStyle = rgba(C.graphite); ctx.beginPath(); ctx.ellipse(L * 0.22 * k, -D / 2 * k, 0.55 * k, 0.35 * k, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.8) : rgba(C.glass); for (const dx of [-0.3, 0, 0.3]) { ctx.fillRect((L * 0.22 + dx - 0.1) * k, (-D / 2 - 0.25) * k, 0.18 * k, 0.16 * k); lightRect(ctx, (L * 0.22 + dx - 0.1) * k, (-D / 2 - 0.25) * k, 0.18 * k, 0.16 * k); }
      for (let i = 0; i < 2; i++) block(ctx, -L * 0.3 + i * 0.9, -D / 2 - 0.35, 0.7, 0.35, i ? C.graphite : C.bone, k);
      ctx.fillStyle = 'rgba(255,246,220,0.9)'; ctx.fillRect((-L * 0.42) * k, (D * 0.3) * k, 0.18 * k, 0.12 * k);
      stencil(ctx, 'HAB-' + (seed % 9 + 1), -L * 0.36, D * 0.04, k, 0.26, [90, 84, 70], 0.75, 'left');
    }
  } else if (m === 'depot') {
    // an open frame with two tanks and the transfer plumbing, berthing collars at both ends
    truss(ctx, -L / 2, -D / 2 + 0.1, L / 2, -D / 2 + 0.1, 0.3, k, C.steel); truss(ctx, -L / 2, D / 2 - 0.1, L / 2, D / 2 - 0.1, 0.3, k, C.steel);
    for (const x of [-L / 4, L / 4]) { sphere(ctx, x, 0, D * 0.42, mix(C.silver, C.bone, 0.35), k); ctx.fillStyle = rgba(C.fuel, 0.85); ctx.fillRect((x - D * 0.42) * k, -0.05 * k, D * 0.84 * k, Math.max(1, 0.12 * k)); }
    pipe(ctx, -L / 2, 0.6, L / 2, 0.6, k, 0.08, C.steelD);
    for (const s of [-1, 1]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect((s > 0 ? L / 2 - 0.3 : -L / 2) * k, -D * 0.38 * k, 0.3 * k, D * 0.76 * k); }
  } else if (m === 'bio') {
    // a biosphere: a hull with a long window band onto racks of plants under pink-violet grow-lights, and a greenhouse
    // dome on its back (leaves inside it stir in the fans' air)
    hull(ctx, L, D, k, seed, mix(C.bone, [214, 222, 206], 0.4));
    const wx = -L * 0.34, ww = L * 0.68, wy = -D * 0.26, wh = D * 0.46, T = time();
    ctx.fillStyle = 'rgba(24,26,30,0.96)'; ctx.fillRect(wx * k, wy * k, ww * k, wh * k);
    // inside: three shelves of crops (leafy greens, wheat, greens) in nutrient channels under LED bars
    ctx.save(); ctx.beginPath(); ctx.rect(wx * k, wy * k, ww * k, wh * k); ctx.clip(); growRack(ctx, wx, wx + ww, wy, 3, wh / 3, k, seed, T); ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(wx * k, wy * k, ww * k, wh * 0.18 * k);                                            // glass glint
    lightRect(ctx, wx * k, wy * k, ww * k, wh * k, [200, 120, 255]);                                                                         // (the grow-lights glow out at night)
    ctx.strokeStyle = 'rgba(40,40,46,0.8)'; ctx.lineWidth = lw(k, 0.06); for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo((wx + i * ww / 6) * k, wy * k); ctx.lineTo((wx + i * ww / 6) * k, (wy + wh) * k); ctx.stroke(); }
    // the dome: glass over a planted bed, glinting
    const dr = D * 0.42;
    ctx.fillStyle = 'rgba(70,120,70,0.95)'; ctx.fillRect(-dr * k, (-D / 2 - 0.12) * k, 2 * dr * k, 0.14 * k);
    for (let i = 0; i < 6; i++) { const x = -dr * 0.72 + i * dr * 0.29; plant(ctx, x, -D / 2 - 0.12, 0.35 + hash(i * 3 + seed) * 0.3, k, i % 3 === 1 ? 'tomato' : 'lettuce', seed * 11 + i, T); }   // the dome's bed: greens and a dwarf tomato
    const dg = ctx.createRadialGradient(-dr * 0.3 * k, (-D / 2 - dr * 0.6) * k, 0, 0, -D / 2 * k, dr * k); dg.addColorStop(0, 'rgba(255,255,255,0.45)'); dg.addColorStop(0.5, 'rgba(190,220,255,0.16)'); dg.addColorStop(1, 'rgba(160,200,240,0.28)');
    ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(0, -D / 2 * k, dr * k, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(200,210,220,0.7)'; ctx.lineWidth = lw(k, 0.05); ctx.beginPath(); ctx.arc(0, -D / 2 * k, dr * k, Math.PI, 0); for (const a of [0.35, 0.65]) { ctx.moveTo(0, -D / 2 * k); ctx.lineTo(Math.cos(Math.PI + a * Math.PI) * dr * k, (-D / 2 + Math.sin(Math.PI + a * Math.PI) * dr) * k); } ctx.stroke();
    stencil(ctx, 'BIO-' + (seed % 9 + 1), L * 0.36, D * 0.36, k, 0.24, [70, 80, 70], 0.75, 'right');
  } else if (m === 'air') {
    // an airlock: a short hull with a big round outer hatch, gold handrails, an EVA floodlight, and now and then a
    // spacewalk: the hatch swings open, a crew member climbs out on a tether and works along the rails, then goes back in
    hull(ctx, L, D, k, seed);
    const T = time(), P = 96, ph = ((T + seed * 13) % P + P) % P, out = ph > 6 && ph < 72, open = Math.min(1, Math.max(0, Math.min((ph - 2) / 3, (78 - ph) / 3)));
    const hx = 0, hy = -D * 0.08, hr = D * 0.3;
    ctx.fillStyle = rgba(C.graphite); ctx.beginPath(); ctx.arc(hx * k, hy * k, (hr + 0.12) * k, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(10,12,16,0.95)'; ctx.beginPath(); ctx.arc(hx * k, hy * k, hr * k, 0, Math.PI * 2); ctx.fill();          // the open doorway
    if (open > 0.02) { ctx.fillStyle = 'rgba(255,236,200,0.35)'; ctx.beginPath(); ctx.arc(hx * k, hy * k, hr * 0.8 * k, 0, Math.PI * 2); ctx.fill(); }
    ctx.save(); ctx.translate((hx + hr) * k, hy * k); ctx.scale(1 - open * 0.85, 1);                                                   // the hatch door on its hinge
    ctx.fillStyle = rgba(mix(C.bone, C.steel, 0.3)); ctx.beginPath(); ctx.arc(-hr * k, 0, hr * k, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = lw(k, 0.05); ctx.beginPath(); ctx.arc(-hr * k, 0, hr * 0.6 * k, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = rgba(C.gold, 0.9); ctx.lineWidth = lw(k, 0.07); ctx.beginPath();
    for (const y of [-D * 0.44, D * 0.44]) { ctx.moveTo(-L * 0.45 * k, y * k); ctx.lineTo(L * 0.45 * k, y * k); for (let x = -L * 0.4; x <= L * 0.42; x += L * 0.2) { ctx.moveTo(x * k, y * k); ctx.lineTo(x * k, (y - Math.sign(y) * 0.12) * k); } }
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,246,220,0.95)'; ctx.fillRect((L * 0.38) * k, (-D * 0.42) * k, 0.18 * k, 0.12 * k);
    stencil(ctx, 'AIRLOCK', -L * 0.42, D * 0.3, k, 0.22, [80, 80, 84], 0.75, 'left');
    if (out) {
      // the spacewalker: out of the hatch, up onto the top rail, along it and back, tether paying out behind
      const u = (ph - 6) / 66, along = Math.sin(Math.min(1, u * 1.15) * Math.PI), ax = hx + (u < 0.08 ? 0 : -L * 0.42 * along), ay = u < 0.08 ? hy - (u / 0.08) * (D * 0.5 + 0.35) + 0.0 : -D / 2 - 0.35;
      ctx.strokeStyle = 'rgba(230,230,224,0.8)'; ctx.lineWidth = Math.max(0.6, 0.04 * k); ctx.beginPath(); ctx.moveTo(hx * k, hy * k); ctx.quadraticCurveTo(((hx + ax) / 2) * k, (Math.min(hy, ay) - 0.4) * k, ax * k, ay * k); ctx.stroke();
      ctx.save(); ctx.translate(ax * k, ay * k); ctx.rotate(Math.sin(T * 0.7) * 0.15);
      const s = 0.32;                                                                                  // a white suit, backpack, gold visor
      ctx.fillStyle = '#ecebe6'; ctx.fillRect(-s * 0.55 * k, -s * 1.9 * k, s * 1.1 * k, s * 1.5 * k);
      ctx.fillStyle = '#d4d2cc'; ctx.fillRect(-s * 0.95 * k, -s * 1.85 * k, s * 0.4 * k, s * 1.2 * k);
      ctx.fillStyle = '#ecebe6'; ctx.beginPath(); ctx.arc(0, -s * 2.25 * k, s * 0.48 * k, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(214,164,60,0.95)'; ctx.beginPath(); ctx.arc(s * 0.12 * k, -s * 2.25 * k, s * 0.3 * k, -1.2, 1.2); ctx.fill();
      ctx.strokeStyle = '#ecebe6'; ctx.lineWidth = Math.max(0.7, s * 0.3 * k); ctx.lineCap = 'round'; ctx.beginPath();
      const reach = Math.sin(T * 1.3) * 0.3; ctx.moveTo(s * 0.4 * k, -s * 1.6 * k); ctx.lineTo(s * 1.1 * k, (-s * 1.0 + reach * s) * k);
      ctx.moveTo(-s * 0.2 * k, -s * 0.45 * k); ctx.lineTo(-s * 0.35 * k, s * 0.3 * k); ctx.moveTo(s * 0.2 * k, -s * 0.45 * k); ctx.lineTo(s * 0.4 * k, s * 0.25 * k); ctx.stroke(); ctx.lineCap = 'butt';
      ctx.fillStyle = 'rgba(255,250,230,0.9)'; ctx.fillRect(s * 0.3 * k, -s * 2.3 * k, s * 0.18 * k, s * 0.12 * k);           // helmet light
      ctx.restore();
    }
  } else if (m === 'obs') {
    // an observatory: a hull carrying a telescope on a yoke under it, looking down and slewing slowly between targets;
    // its sunshade, the secondary's spider and the star tracker on the yoke
    hull(ctx, L, D, k, seed);
    ctx.fillStyle = rgba(C.sci, 0.9); ctx.fillRect((-L / 2 + 0.3) * k, -D * 0.3 * k, (L - 0.6) * k, Math.max(1, 0.1 * k));
    windows(ctx, -L / 2 + 0.6, -D * 0.12, 2, 0.6, k, 0.3, 0.25, seed);
    const T = time(), aim = Math.sin(T * 0.05 + seed) * 0.45 + Math.sin(T * 0.013) * 0.2;
    block(ctx, -0.5, D / 2 - 0.05, 1, 0.45, C.graphite, k);                                            // the yoke's base
    ctx.save(); ctx.translate(0, (D / 2 + 0.9) * k); ctx.rotate(aim);
    ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.16); ctx.beginPath(); ctx.moveTo(-0.85 * k, -0.6 * k); ctx.lineTo(-0.85 * k, 0.2 * k); ctx.moveTo(0.85 * k, -0.6 * k); ctx.lineTo(0.85 * k, 0.2 * k); ctx.stroke();
    cylV(ctx, 0, 2.6, 1.4, 3.0, mix(C.silver, C.bone, 0.4), k, {});                                       // the tube, aperture down
    ctx.fillStyle = 'rgba(8,10,16,0.95)'; ctx.beginPath(); ctx.ellipse(0, 2.6 * k, 0.62 * k, 0.16 * k, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(200,200,200,0.5)'; ctx.lineWidth = Math.max(0.5, 0.03 * k); ctx.beginPath(); ctx.moveTo(-0.6 * k, 2.6 * k); ctx.lineTo(0.6 * k, 2.6 * k); ctx.stroke();
    ctx.fillStyle = rgba(C.gold, 0.85); ctx.fillRect(-0.7 * k, 1.5 * k, 1.4 * k, 0.12 * k);
    block(ctx, 0.75, -0.1, 0.35, 0.3, C.graphite, k);                                                    // star tracker
    ctx.restore();
    stencil(ctx, 'OBS-' + (seed % 9 + 1), L * 0.4, D * 0.36, k, 0.24, [70, 70, 74], 0.75, 'right');
  }
  if (style() >= 9) moduleDetail(ctx, m, L, D, k, t, seed);
}
// v9+: the hardware a real module carries on its skin (ISS references): blanket tiles with stitching, a cable harness and
// ammonia coolant lines along the hull, berthing-mechanism latches on the end rings, EVA floodlights, payload sockets,
// an S-band patch antenna. The inflatable gets its restraint webbing; the depot its couplings, valve panels and labels.
function moduleDetail(ctx, m, L, D, k, t, seed) {
  const d = detail(k); if (d < 0.2) return;
  const T = time(), thin = Math.max(0.7, 0.035 * k);
  if (m === 'hab') {
    // restraint webbing: longitudinal straps and hoop straps where they cross, stitch rows on the outer layer
    ctx.strokeStyle = 'rgba(120,110,90,0.45)'; ctx.lineWidth = Math.max(1, 0.06 * k);
    for (const f of [-0.3, 0, 0.3]) { ctx.beginPath(); ctx.moveTo(-L * 0.42 * k, f * D * k); ctx.lineTo(L * 0.42 * k, f * D * k); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let x = -L * 0.38; x < L * 0.4; x += 0.35) for (const f of [-0.15, 0.15]) ctx.fillRect(x * k, f * D * k, thin, thin);
    // a debris bumper ring at each collar, EVA lights, a camera on a short boom
    for (const s2 of [-1, 1]) { ctx.fillStyle = 'rgba(255,248,230,0.9)'; ctx.fillRect((s2 * L * 0.4 - 0.08) * k, (-D * 0.42) * k, 0.16 * k, 0.1 * k); }
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect(L * 0.18 * k, -D / 2 * k - 0.4 * k, 0.05 * k, 0.4 * k); ctx.fillRect((L * 0.18 - 0.12) * k, (-D / 2 - 0.55) * k, 0.3 * k, 0.16 * k);
    return;
  }
  if (m === 'depot') {
    for (const [x, lab] of [[-L / 4, 'LOX'], [L / 4, 'CH4']]) stencil(ctx, lab, x, -D * 0.18, k, 0.22, [80, 80, 80], 0.85, 'center');
    for (const s2 of [-1, 1]) { const x = s2 * (L / 2 - 0.55); ctx.fillStyle = rgba(C.hazard); ctx.fillRect((x - 0.18) * k, (D * 0.12) * k, 0.36 * k, 0.36 * k); ctx.fillStyle = '#111'; ctx.fillRect((x - 0.08) * k, (D * 0.12 + 0.1) * k, 0.16 * k, 0.16 * k); }   // refuel couplings
    block(ctx, -0.35, -D * 0.38, 0.7, 0.5, shade(C.graphite, 1.2), k); ctx.fillStyle = rgba(C.fuel); for (let i = 0; i < 3; i++) ctx.fillRect((-0.25 + i * 0.22) * k, (-D * 0.3) * k, 0.1 * k, 0.1 * k);   // valve panel
    ctx.strokeStyle = 'rgba(200,204,210,0.8)'; ctx.lineWidth = thin; ctx.beginPath(); ctx.moveTo(-L / 4 * k, -D * 0.42 * k); ctx.quadraticCurveTo(0, -D * 0.5 * k, L / 4 * k, -D * 0.42 * k); ctx.stroke();
    return;
  }
  const cone = Math.min(0.9, L * 0.14), body = L - 2 * cone, top = -D / 2, bot = D / 2;
  // blanket tiles: staggered rectangles with seams and a stitch dot at each corner
  ctx.strokeStyle = 'rgba(0,0,0,0.07)'; ctx.lineWidth = thin;
  for (let r = 0; r < 4; r++) { const y0 = top + (r + 0.5) * D / 4.6, off = (r % 2) * 0.45; for (let x = -body / 2 + off; x < body / 2 - 0.3; x += 0.9) { ctx.strokeRect(x * k, y0 * k, 0.9 * k, D / 4.6 * k); } }
  if (d > 0.5) { ctx.fillStyle = 'rgba(0,0,0,0.14)'; for (let r = 0; r < 4; r++) { const y0 = top + (r + 0.5) * D / 4.6, off = (r % 2) * 0.45; for (let x = -body / 2 + off; x < body / 2 - 0.3; x += 0.9) ctx.fillRect(x * k, y0 * k, thin, thin); } }
  // the cable harness along the upper hull, clamped every half-metre; two ammonia lines along the belly
  ctx.strokeStyle = 'rgba(30,32,36,0.65)'; ctx.lineWidth = Math.max(1, 0.05 * k); ctx.beginPath(); ctx.moveTo(-body / 2 * k, (top + D * 0.14) * k); ctx.lineTo(body / 2 * k, (top + D * 0.14) * k); ctx.stroke();
  ctx.fillStyle = 'rgba(30,32,36,0.8)'; for (let x = -body / 2 + 0.3; x < body / 2; x += 0.5) ctx.fillRect(x * k, (top + D * 0.14 - 0.04) * k, Math.max(1, 0.05 * k), 0.1 * k);
  ctx.strokeStyle = 'rgba(214,218,224,0.85)'; ctx.lineWidth = thin; ctx.beginPath(); for (const f of [0.84, 0.88]) { ctx.moveTo((-body / 2 - cone * 0.5) * k, (top + D * f) * k); ctx.lineTo((body / 2 + cone * 0.5) * k, (top + D * f) * k); } ctx.stroke();
  // berthing latches on the end rings: little petals
  const ring = D * 0.62; ctx.fillStyle = rgba(shade(C.steel, 0.8));
  for (const s2 of [-1, 1]) for (let i = -2; i <= 2; i++) { const x = s2 * L / 2, y = i * ring * 0.2; ctx.fillRect((x - (s2 > 0 ? 0.28 : -0.1)) * k, (y - 0.05) * k, 0.18 * k, 0.1 * k); }
  // EVA floodlights at the cone shoulders, payload sockets, an S-band patch on a mast
  for (const s2 of [-1, 1]) { const x = s2 * (body / 2 - 0.15); ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 0.1) * k, (top - 0.14) * k, 0.2 * k, 0.14 * k); ctx.fillStyle = night() > 0.3 ? 'rgba(255,248,230,0.95)' : 'rgba(210,214,220,0.9)'; ctx.fillRect((x - 0.07) * k, (top - 0.12) * k, 0.14 * k, 0.05 * k); }
  ctx.fillStyle = 'rgba(30,32,36,0.6)'; for (const f of [-0.25, 0.1]) ctx.fillRect((f * body) * k, (bot - 0.12) * k, 0.3 * k, 0.12 * k);
  if (m !== 'core') { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((-body * 0.3) * k, (top - 0.5) * k, Math.max(1, 0.04 * k), 0.5 * k); ctx.fillStyle = rgba(C.bone); ctx.fillRect((-body * 0.3 - 0.15) * k, (top - 0.6) * k, 0.3 * k, 0.12 * k); }
  // a blinking status light by the hatch
  if ((T + seed) % 2 < 0.15) { ctx.fillStyle = 'rgba(120,255,160,0.95)'; ctx.fillRect((body / 2 - 0.4) * k, (bot - 0.35) * k, Math.max(1, 0.08 * k), Math.max(1, 0.08 * k)); }
}
// the station: spine of modules out from the core, habitats on radial ports, a truss above with wings and radiators,
// a spinning ring once there are two habitats, a capsule docked at the forward port, Canadarm on the truss
export function stationLayout2(mods) {
  const out = [{ m: mods[0] || 'core', x: 0, y: 0, rot: 0 }];
  let right = MOD2.core.L / 2, left = -MOD2.core.L / 2, side = 0;
  const chain = [{ x: 0, D: MOD2.core.D }], used = new Set();
  for (let i = 1; i < mods.length; i++) {
    const m = mods[i], d = MOD2[m] || MOD2.lab;
    if (m === 'hab') {
      let placed = false;
      for (const h of chain) for (const dir of [1, -1]) { const key = `${h.x}|${dir}`; if (placed || used.has(key)) continue; used.add(key); placed = true; out.push({ m, x: h.x, y: dir * (h.D / 2 + 0.5 + d.L / 2), rot: Math.PI / 2 }); }
      if (placed) continue;
    }
    if (side++ % 2 === 0) { const x = right + 0.5 + d.L / 2; out.push({ m, x, y: 0, rot: 0 }); chain.push({ x, D: d.D }); right = x + d.L / 2; }
    else { const x = left - 0.5 - d.L / 2; out.push({ m, x, y: 0, rot: 0 }); chain.push({ x, D: d.D }); left = x - d.L / 2; }
  }
  return { mods: out, left, right, wings: Math.min(6, 1 + Math.floor(mods.length / 2)), ring: mods.filter(m => m === 'hab').length >= 2 };
}
export function drawStation2(ctx, mods, k, t) {
  const L = stationLayout2(mods), ty = -6.2, tl = L.left - 3 - Math.ceil(L.wings / 2) * 3.4, tr = L.right + 3 + Math.floor(L.wings / 2) * 3.4;
  const spin = t * 0.15;
  if (L.ring) ring(ctx, 0, 0, 2.2, 12, 1.4, k, C.bone, false, t, 4, spin, 1.2);
  // the truss with the pylon down to the core, radiators hanging below it, solar wing pairs at its ends
  pipe(ctx, 0, ty, 0, -MOD2.core.D / 2, k, 0.4, C.steelD);
  truss(ctx, tl, ty, tr, ty, 1.1, k, C.steel);
  const nr = Math.min(3, 1 + Math.floor(mods.length / 3));
  for (let q = 0; q < nr; q++) for (const s of [-1, 1]) radiator(ctx, s * (MOD2.core.L / 2 + 1.2 + q * 2.2) - 0.8, ty - 4.6, 1.6, 4, k, { root: 'bottom' });
  for (let i = 0; i < L.wings; i++) {
    const s = i % 2 ? -1 : 1, n = Math.floor(i / 2), x = s > 0 ? tr - 1.4 - n * 3.4 : tl + 1.4 + n * 3.4;
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 0.5) * k, (ty - 0.6) * k, 1 * k, 1.2 * k);
    solarWing(ctx, x, ty - 0.6, 10, 1.4, k, -1); solarWing(ctx, x, ty + 0.6, 10, 1.4, k, 1);
  }
  // Canadarm walking the truss
  { const ax = Math.sin(t * 0.05) * (L.right - L.left) * 0.3, a1 = -0.9 + Math.sin(t * 0.13) * 0.3, a2 = 1.8 + Math.sin(t * 0.17) * 0.3;
    const x0 = ax, y0 = ty + 0.6, x1 = x0 + Math.cos(a1) * 3.6, y1 = y0 - Math.sin(a1) * 3.6, x2 = x1 + Math.cos(a1 + a2) * 3.2, y2 = y1 - Math.sin(a1 + a2) * 3.2;
    ctx.strokeStyle = rgba(shade(C.bone, 1.02)); ctx.lineWidth = lw(k, 0.25); ctx.beginPath(); ctx.moveTo(x0 * k, y0 * k); ctx.lineTo(x1 * k, y1 * k); ctx.lineTo(x2 * k, y2 * k); ctx.stroke();
    ctx.fillStyle = rgba(C.graphite); for (const [x, y] of [[x0, y0], [x1, y1], [x2, y2]]) ctx.fillRect((x - 0.2) * k, (y - 0.2) * k, 0.4 * k, 0.4 * k); }
  // the modules
  L.mods.forEach((p, i) => { ctx.save(); ctx.translate(p.x * k, p.y * k); ctx.rotate(p.rot); drawModule2(ctx, p.m, k, t, i + 1); ctx.restore(); });
  if (L.ring) { ringSpokesNear(ctx, 0, 0, 2.2, 12, 1.4, k, C.bone, 4, spin, 1.2); ring(ctx, 0, 0, 2.2, 12, 1.4, k, C.bone, true, t, 0, spin); }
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
export function stationExtent2(mods) { const L = stationLayout2(mods), w = Math.ceil(L.wings / 2) * 3.4 + 4; return { left: L.left - w - 1, right: L.right + w + 5, top: -18, bottom: 13 }; }

// ================================================================ payloads in the stack (standing on y = 0, width ≤ 2.5)
// what the player sees with the fairing off: the real thing, stowed, on an adapter, not a coloured can
export function drawPayload2(ctx, id, k, t) {
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-1.1 * k, -0.35 * k, 2.2 * k, 0.35 * k);           // payload adapter
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-0.8 * k, -0.5 * k, 1.6 * k, 0.15 * k);
  ctx.save(); ctx.translate(0, -0.5 * k);
  const P = PAY2[id] || PAY2.generic; P(ctx, k, t, id);
  ctx.restore();
}
const modStowed = (m, band) => (ctx, k, t) => {
  // a station module rides up looking exactly like the module that will dock (the same art, stood on end); a hab is
  // inflatable, so it rides squeezed narrow and swells to full size at the station
  // the core is the station's biggest module, so it rides scaled to the fairing it always has (its old 6 m length)
  const d = MOD2[m], u = m === 'core' ? 6 / d.L : 1, H = d.L * u, sq = Math.min(1, 2.4 / (d.D * u));
  ctx.save(); ctx.translate(0, -H / 2 * k); ctx.rotate(-Math.PI / 2); ctx.scale(u, u * sq);
  drawModule2(ctx, m, k, t, 1);
  ctx.restore();
};
// a surface module rides folded on a little descent frame: legs tucked, the module's silhouette telling what it is
const surfStowed = (kind, band) => (ctx, k, t) => {
  const W = 2.2, H = 2.6;
  // folded legs
  ctx.strokeStyle = rgba(C.carbon); ctx.lineWidth = lw(k, 0.12);
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 0.9 * k, -0.2 * k); ctx.lineTo(s * 1.1 * k, -1.6 * k); ctx.stroke(); }
  block(ctx, -W / 2, -0.7, W, 0.5, C.graphite, k);                                // descent frame
  const y0 = -0.7;
  if (kind === 'hub') { cylV(ctx, 0, y0, 2.2, 1.8, C.bone, k, { dome: 0.6 }); stripe(ctx, -1.1, y0 - 0.7, 2.2, 0.1, k); pipe(ctx, 0.6, y0 - 2.4, 0.6, y0 - 3.4, k, 0.05, C.steel); }
  else if (kind === 'mine') { block(ctx, -1, y0 - 1.1, 2, 1.1, shade(C.steel, 0.9), k); truss(ctx, 0.4, y0 - 1.1, 0.4, y0 - 3.2, 0.5, k, C.steelD); cylV(ctx, -0.5, y0 - 1.1, 0.5, 0.8, C.graphite, k, {}); }
  else if (kind === 'hab') { cylV(ctx, 0, y0, 2.2, 1.5, [214, 206, 188], k, { dome: 0.7 }); windows(ctx, -0.5, y0 - 1.1, 3, 0.4, k, 0.25, 0.2, 2); }
  else if (kind === 'habx') {        // the expandable habitat, packed for the trip: folded fabric between two rigid end rings
    cylV(ctx, 0, y0, 2.2, 1.9, [226, 220, 204], k, { dome: 0.4 });
    ctx.fillStyle = 'rgba(0,0,0,0.13)'; for (let i = 1; i < 5; i++) ctx.fillRect(-1.1 * k, (y0 - i * 0.36) * k, 2.2 * k, lw(k, 0.06));
    block(ctx, -1.15, y0 - 0.18, 2.3, 0.18, C.steelD, k); block(ctx, -1.15, y0 - 1.95, 2.3, 0.18, C.steelD, k);
    ctx.fillStyle = 'rgba(240,106,44,0.9)'; ctx.fillRect(-1.1 * k, (y0 - 1.05) * k, 2.2 * k, lw(k, 0.08)); }
  else if (kind === 'ice') { cylV(ctx, -0.3, y0, 1.3, 1.6, mix(C.steel, C.bone, 0.3), k, { dome: 0.5 }); cylV(ctx, 0.7, y0, 0.6, 2.2, C.steelD, k, {}); }
  else if (kind === 'lab') { block(ctx, -1, y0 - 1.3, 2, 1.3, C.bone, k); dish(ctx, 0.3, y0 - 1.9, 0.5, k, -0.8); }
  else if (kind === 'he3') { cylV(ctx, 0, y0, 1.9, 1.3, C.graphite, k, {}); sphere(ctx, -0.4, y0 - 1.7, 0.45, mix(C.silver, C.bone, 0.3), k); sphere(ctx, 0.45, y0 - 1.7, 0.45, mix(C.silver, C.bone, 0.3), k); }
  else if (kind === 'farm') { for (let i = 0; i < 4; i++) { ctx.fillStyle = rgba([130, 150, 140], 0.85); ctx.fillRect((-1 + i * 0.5) * k, (y0 - 1.8) * k, 0.42 * k, 1.8 * k); } }
  else if (kind === 'solar') { for (let i = 0; i < 6; i++) { ctx.fillStyle = rgba(i % 2 ? C.cell : shade(C.cell, 0.7)); ctx.fillRect(-1 * k, (y0 - 0.3 - i * 0.3) * k, 2 * k, 0.26 * k); } }
  else if (kind === 'skimmer') { ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.moveTo(-0.9 * k, y0 * k); ctx.lineTo(0.9 * k, y0 * k); ctx.lineTo(0.3 * k, (y0 - 2.8) * k); ctx.lineTo(-0.3 * k, (y0 - 2.8) * k); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#2a2826'; ctx.fillRect(-0.9 * k, (y0 - 0.5) * k, 1.8 * k, 0.5 * k); }
  else if (kind === 'depot') { sphere(ctx, 0, y0 - 1, 1, mix(C.silver, C.bone, 0.3), k); }
  else { block(ctx, -1, y0 - 1.4, 2, 1.4, C.bone, k); }
  if (band) { ctx.fillStyle = rgba(band, 0.9); ctx.fillRect(-1.1 * k, (y0 - 0.15) * k, 2.2 * k, Math.max(1, 0.12 * k)); }
};
const PAY2 = {
  sat1: (ctx, k, t) => { ctx.save(); ctx.translate(0, -1.6 * k); drawSat2(ctx, 'sat1', k, t, 0); ctx.restore(); },
  sat2: (ctx, k, t) => { ctx.save(); ctx.translate(0, -3.4 * k); ctx.scale(0.85, 0.85); drawSat2(ctx, 'sat2', k, t, 0); ctx.restore(); },
  comm1: (ctx, k, t) => { ctx.save(); ctx.translate(0, -2.2 * k); ctx.scale(0.85, 0.85); drawSat2(ctx, 'comm1', k, t, 0); ctx.restore(); },
  stcore: modStowed('core'), mlab: modStowed('lab', C.sci), mhab: modStowed('hab'), mdepot: modStowed('depot', C.fuel), mbio: modStowed('bio'), mair: modStowed('air'), mobs: modStowed('obs'),
  // a Solar Array rides with its two wing blankets folded into boxes either side of the mast canister, the radiator
  // stowed on top
  marray: (ctx, k) => {
    block(ctx, -1.1, -0.5, 2.2, 0.5, C.graphite, k);
    for (const s of [-1, 1]) { block(ctx, s > 0 ? 0.25 : -1.05, -3.6, 0.8, 3.1, shade(C.cell, 0.8), k);
      ctx.fillStyle = 'rgba(160,180,210,0.25)'; for (let i = 1; i < 6; i++) ctx.fillRect((s > 0 ? 0.25 : -1.05) * k, (-0.5 - i * 0.52) * k, 0.8 * k, lw(k, 0.05)); }
    cylV(ctx, 0, -0.5, 0.5, 3.4, C.steel, k, {});
    block(ctx, -0.9, -4.2, 1.8, 0.45, C.bone, k);
  },
  // the Gravity Ring rides as its hub drum with the ring's curved segments stacked round it
  mring: (ctx, k) => {
    cylV(ctx, 0, 0, 2.2, 4.6, C.bone, k, { seg: 0.75 });
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; for (let i = 1; i < 6; i++) ctx.fillRect(-1.1 * k, -i * 0.76 * k, 2.2 * k, lw(k, 0.07));
    ctx.fillStyle = 'rgba(242,194,122,0.85)'; for (let i = 0; i < 6; i++) ctx.fillRect(0.55 * k, (-0.45 - i * 0.76) * k, 0.2 * k, 0.14 * k);
    cylV(ctx, 0, -4.6, 1.4, 0.9, C.steelD, k, {});
    ctx.fillStyle = 'rgba(240,106,44,0.9)'; ctx.fillRect(-0.7 * k, -5.0 * k, 1.4 * k, lw(k, 0.1));
  },
  mdock: (ctx, k, t) => {
    // the dock rides folded: the cradle's bays stacked flat, the cab on top, hazard bands round it
    block(ctx, -1.15, -4.6, 2.3, 3.4, shade(C.steel, 0.85), k); truss(ctx, -0.9, -1.3, -0.9, -4.5, 0.4, k); truss(ctx, 0.9, -1.3, 0.9, -4.5, 0.4, k);
    hazard(ctx, -1.15, -1.5, 2.3, 0.3, k); cylV(ctx, 0, -4.6, 2.1, 1.4, [222, 218, 208], k, {}); windows(ctx, -0.7, -5.4, 3, 0.55, k, 0.36, 0.26, 3);
  },
  arkpod: (ctx, k) => { block(ctx, -1.15, -4.2, 2.3, 4.2, shade(C.bone, 0.95), k); ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let i = 1; i < 4; i++) ctx.fillRect(-1.15 * k, -i * 1.05 * k, 2.3 * k, lw(k, 0.05)); stripe(ctx, -1.15, -3.6, 2.3, 0.12, k); ctx.fillStyle = rgba(C.carbon); ctx.fillRect(0.95 * k, -2.4 * k, 0.2 * k, 0.4 * k); stencil(ctx, 'ARK SUPPLY', 0, -1.6, k, 0.32, [60, 60, 60], 0.8, 'center'); },
  freighter: (ctx, k, t) => drawFreighter2(ctx, k * 0.55, t, { legs: 0 }),
  outpost: surfStowed('hub'), lmine: surfStowed('mine'), lhab: surfStowed('hab'), lhabx: surfStowed('habx'), lice: surfStowed('ice', C.fuel), llab: surfStowed('lab', C.sci), lhe3: surfStowed('he3', C.he3),
  generic: (ctx, k, t, id) => {
    const p = id.split('_')[1] || 'hub';
    surfStowed(p === 'skimmer' ? 'skimmer' : p, p === 'lab' ? C.sci : p === 'he3' || p === 'skimmer' ? C.he3 : p === 'ice' || p === 'depot' ? C.fuel : null)(ctx, k, t);
  },
};

// ================================================================ the freighter (standing on y = 0)
// off-white propellant section with the stripe, a carbon cargo bay with hinged doors, an avionics cap with a docking
// ring, four carbon A-frame legs with pusher struts, a three-engine cluster under a heat shield
export function drawFreighter2(ctx, k, t, o = {}) {
  const W = 4.2, eng = 1.3, prop = 3.8, bay = 3.6, cap = 1.4, legs = o.legs ?? 1;
  let y = -eng;
  // engines
  for (const dx of [-1.1, 0, 1.1]) bell(ctx, dx, y, 0.35, 0.9, eng - 0.1, k);
  ctx.fillStyle = rgba(C.carbon); ctx.fillRect(-W / 2 * k, (y - 0.35) * k, W * k, 0.35 * k);
  y -= 0.35;
  // propellant section
  cylV(ctx, 0, y, W, prop, C.bone, k, { seg: prop / 3 });
  stripe(ctx, -W / 2, y - prop * 0.72, W, 0.18, k);
  stencil(ctx, 'GF CARGO', 0, y - prop * 0.4, k, 0.5, [70, 70, 70], 0.8, 'center');
  y -= prop;
  // cargo bay: carbon, two doors with hinge lines and latches
  cylV(ctx, 0, y, W * 0.96, bay, C.carbon, k, { seg: bay / 2 });
  if (detail(k) > 0.2) { ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(-0.03 * k, (y - bay) * k, lw(k, 0.06), bay * k); for (const yy of [0.3, bay / 2, bay - 0.3]) for (const s of [-1, 1]) ctx.fillRect((s * 0.3 - 0.08) * k, (y - yy) * k, 0.16 * k, 0.08 * k); }
  y -= bay;
  // avionics cap, docking ring, RCS and a light
  ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.moveTo(-W * 0.48 * k, y * k); ctx.lineTo(-W * 0.32 * k, (y - cap) * k); ctx.lineTo(W * 0.32 * k, (y - cap) * k); ctx.lineTo(W * 0.48 * k, y * k); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.moveTo(W * 0.1 * k, y * k); ctx.lineTo(W * 0.08 * k, (y - cap) * k); ctx.lineTo(W * 0.32 * k, (y - cap) * k); ctx.lineTo(W * 0.48 * k, y * k); ctx.fill();
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-0.7 * k, (y - cap - 0.3) * k, 1.4 * k, 0.3 * k);
  rcs(ctx, -W * 0.42, y - 0.3, k * 0.6); rcs(ctx, W * 0.42, y - 0.3, k * 0.6);
  navLight(ctx, 0, y - cap - 0.45, k, 'strobe', t, 0.2);
  // legs: carbon A-frames with pusher struts, folded flat against the hull when stowed
  if (legs) for (const s of [-1, 1]) {
    const hx = s * W / 2, hy = -eng - 0.35 - 0.6, fx = s * (W / 2 + 2.2 * legs), fy = 0;
    ctx.strokeStyle = rgba(C.carbon); ctx.lineWidth = lw(k, 0.22); ctx.beginPath(); ctx.moveTo(hx * k, hy * k); ctx.lineTo(fx * k, fy * k); ctx.stroke();
    ctx.lineWidth = lw(k, 0.12); ctx.beginPath(); ctx.moveTo(hx * k, (hy - 1.6) * k); ctx.lineTo((hx + (fx - hx) * 0.55) * k, (hy + (fy - hy) * 0.55) * k); ctx.stroke();
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((fx - 0.45) * k, (fy - 0.15) * k, 0.9 * k, 0.15 * k);
  }
}

// a berthing / docking adapter in the gap between two modules (centre x, y; axis 'h' or 'v'; gap length; hull D):
// the passage tube, a heavy flange at each mating face with its bolt ring and latch petals, a power/data jumper cable
// looping across the joint, alignment guides, and a status light. Drawn before the modules so their ends sit on it.
export function berth(ctx, x, y, axis, gap, D, k, t = 0, seed = 1) {
  ctx.save(); ctx.translate(x * k, y * k); if (axis === 'v') ctx.rotate(Math.PI / 2);
  const r = D * 0.31, len = gap + 0.5;
  // passage tube
  const g = ctx.createLinearGradient(0, -r * k, 0, r * k); g.addColorStop(0, rgba(shade(C.bone, 0.8))); g.addColorStop(0.3, rgba(shade(C.bone, 1))); g.addColorStop(1, rgba(shade(C.bone, 0.5)));
  ctx.fillStyle = g; ctx.fillRect(-len / 2 * k, -r * k, len * k, 2 * r * k);
  // flanges at both mating faces, slightly larger than the tube
  for (const s2 of [-1, 1]) {
    const fx = s2 * gap / 2, fr = D * 0.36;
    ctx.fillStyle = rgba(shade(C.steel, 0.75)); ctx.fillRect((fx - 0.09) * k, -fr * k, 0.18 * k, 2 * fr * k);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect((fx - 0.09) * k, -fr * k, 0.18 * k, Math.max(0.6, 0.05 * k));
    if (detail(k) > 0.4) { ctx.fillStyle = 'rgba(20,22,26,0.7)'; for (let q = -3; q <= 3; q++) ctx.fillRect((fx - 0.03) * k, (q * fr / 3.6 - 0.03) * k, Math.max(0.6, 0.06 * k), Math.max(0.6, 0.06 * k)); }
  }
  // latch petals (four, seen two) and alignment guides
  ctx.fillStyle = rgba(shade(C.graphite, 1.3));
  for (const sy of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-gap / 2 * k, sy * r * k); ctx.lineTo(-gap / 4 * k, sy * (r + 0.16) * k); ctx.lineTo(gap / 4 * k, sy * (r + 0.16) * k); ctx.lineTo(gap / 2 * k, sy * r * k); ctx.closePath(); ctx.fill(); }
  // jumper cable looping over the joint, with connector boots at each end
  ctx.strokeStyle = 'rgba(28,30,34,0.9)'; ctx.lineWidth = Math.max(0.8, 0.06 * k); ctx.beginPath();
  ctx.moveTo((-len / 2 - 0.35) * k, -(r + 0.2) * k); ctx.quadraticCurveTo(0, -(r + 0.9) * k, (len / 2 + 0.35) * k, -(r + 0.2) * k); ctx.stroke();
  ctx.fillStyle = rgba(C.hazard); for (const s2 of [-1, 1]) ctx.fillRect((s2 * (len / 2 + 0.35) - 0.08) * k, -(r + 0.28) * k, 0.16 * k, 0.16 * k);
  // the status light: green when the hatch is open and the seal is good
  if ((t * 0.7 + seed) % 2 < 1.6) { ctx.fillStyle = 'rgba(110,255,150,0.95)'; ctx.fillRect(-0.05 * k, (r - 0.18) * k, Math.max(1, 0.1 * k), Math.max(1, 0.1 * k)); }
  ctx.restore();
}
// adapters for every module of a layout: spine modules join toward the core, radial habitats join their parent
export function berths(ctx, L, k, t, gap, yUp = false) {
  L.mods.forEach((p, i) => {
    if (i === 0) return;
    const d = MOD2[p.m] || MOD2.lab, py = yUp ? -p.y : p.y;
    if (Math.abs(p.rot) < 0.1) { const s2 = Math.sign(p.x) || 1; berth(ctx, p.x - s2 * (d.L / 2 + gap / 2), py, 'h', gap, Math.min(d.D, MOD2.core.D), k, t, i); }
    else { const s2 = Math.sign(py) || 1; berth(ctx, p.x, py - s2 * (d.L / 2 + gap / 2), 'v', gap, MOD2.core.D * 0.9, k, t, i); }
  });
}

// ---------------------------------------------------------------- station storage modules (v11)
// Drawn along x, centred, in the game's metres (L, D: the module's berth length and its clearance). Each is a proper
// piece of station hardware in the same language as the pressurised modules: a barrel with conical end bulkheads and
// berthing rings, debris-shield tiles, gold handrails.
//  · Metal Silo: a fat white bulk store, two orange hoops, a big round bulk-transfer hatch and grapple fixtures
//  · He-3 Tank: three cryogenic spheres in white insulation (each with the He-3 sage band and a strap ring) on struts
//    from a slim manifold spine, between two berthing adapters; frost glints on the cold lines
//  · Exotics Vault: an armoured barrel, standoff shield plates, hazard chevrons at both ends, and a row of portholes
//    onto the canister racks inside, each glowing in its material's colour
function endCones(ctx, body, L, D, ring, col, k) {
  for (const s of [-1, 1]) {
    const x0 = s * body / 2, x1 = s * L / 2;
    const g = ctx.createLinearGradient(0, -D / 2 * k, 0, D / 2 * k);
    g.addColorStop(0, rgba(shade(col, 0.75))); g.addColorStop(0.24, rgba(shade(col, 0.98))); g.addColorStop(0.8, rgba(shade(col, 0.5))); g.addColorStop(1, rgba(shade(col, 0.42)));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0 * k, -D / 2 * k); ctx.lineTo(x1 * k, -ring / 2 * k); ctx.lineTo(x1 * k, ring / 2 * k); ctx.lineTo(x0 * k, D / 2 * k); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect((x0 - (s > 0 ? 0 : lw(k, 0.06) / k)) * k, -D / 2 * k, lw(k, 0.06), D * k);
    // the berthing ring at the end, with its latches
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect((s > 0 ? x1 - 0.3 : x1) * k, -ring * 0.5 * k, 0.3 * k, ring * k);
    if (detail(k) > 0.25) { ctx.fillStyle = rgba(C.steel); for (const f of [-0.36, -0.12, 0.12, 0.36]) ctx.fillRect((s > 0 ? x1 - 0.42 : x1 + 0.3) * k, (f * ring - 0.08) * k, 0.12 * k, 0.16 * k); }
  }
}
function tiles(ctx, x0, w, D, k, seed, nx, ny) {
  const d = detail(k); if (d <= 0.1) return;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const f = hash(seed * 7 + i * 3 + j * 11) * 0.08 - 0.04;
    ctx.fillStyle = f > 0 ? `rgba(255,255,255,${f * d})` : `rgba(0,0,0,${-f * d * 1.4})`;
    ctx.fillRect((x0 + i * w / nx + 0.05) * k, (-D / 2 + j * D / ny + 0.05) * k, (w / nx - 0.1) * k, (D / ny - 0.1) * k);
  }
}
function rails(ctx, x0, x1, D, k) {
  if (detail(k) < 0.15) return;
  ctx.strokeStyle = rgba(C.gold, 0.85); ctx.lineWidth = lw(k, 0.06); ctx.beginPath();
  for (const y of [-D * 0.43, D * 0.43]) { ctx.moveTo(x0 * k, y * k); ctx.lineTo(x1 * k, y * k); for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 6) { ctx.moveTo(x * k, y * k); ctx.lineTo(x * k, (y - Math.sign(y) * 0.14) * k); } }
  ctx.stroke();
}
function grapple(ctx, x, y, k) {
  if (detail(k) < 0.3) return;
  ctx.fillStyle = 'rgba(40,42,46,0.8)'; ctx.fillRect((x - 0.28) * k, (y - 0.28) * k, 0.56 * k, 0.56 * k);
  ctx.fillStyle = 'rgba(226,228,230,0.95)'; ctx.fillRect((x - 0.06) * k, (y - 0.2) * k, Math.max(1, 0.12 * k), 0.4 * k);
}
export function drawStore2(ctx, m, L, Dc, k, t, seed = 1) {
  if (m === 'dock') {
    // the Construction Dock: an open box-truss cradle (the berth the Ark's sections are built against), a pressurised
    // control cab with windows at the root end, two crane booms over the work face, hazard bands and floodlights
    const D = Dc * 0.9, cab = L * 0.2, x0 = -L / 2 + cab, x1 = L / 2 - 0.4;
    // the cradle: top and bottom chords and the bays between them
    truss(ctx, x0, -D / 2 + 0.35, x1, -D / 2 + 0.35, 0.7, k, C.steel);
    truss(ctx, x0, D / 2 - 0.35, x1, D / 2 - 0.35, 0.7, k, C.steel);
    const nb = 5, bw = (x1 - x0) / nb;
    ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.14); ctx.beginPath();
    for (let i = 0; i <= nb; i++) { const x = x0 + i * bw; ctx.moveTo(x * k, (-D / 2 + 0.35) * k); ctx.lineTo(x * k, (D / 2 - 0.35) * k); if (i < nb) { ctx.moveTo(x * k, (-D / 2 + 0.35) * k); ctx.lineTo((x + bw) * k, (D / 2 - 0.35) * k); } }
    ctx.stroke();
    // the work face: a run of grapple fixtures along the inner chord
    if (detail(k) > 0.2) for (let i = 0; i < nb; i++) { const x = x0 + (i + 0.5) * bw; block(ctx, x - 0.3, -0.35, 0.6, 0.7, C.graphite, k); }
    // hazard bands at both ends of the cradle
    hazard(ctx, x0, -D / 2, 0.45, D, k); hazard(ctx, x1 - 0.45, -D / 2, 0.45, D, k);
    // the control cab
    cylH(ctx, -L / 2, 0, cab, D * 0.62, [222, 218, 208], k, { seg: cab / 2 });
    windows(ctx, -L / 2 + 0.5, -D * 0.12, Math.max(2, Math.round(cab / 0.9)), 0.8, k, 0.42, 0.3, seed + 5);
    stencil(ctx, 'CONSTRUCTION DOCK', -L / 2 + 0.4, D * 0.2, k, 0.3, [90, 90, 92], 0.8, 'left');
    ctx.fillStyle = rgba(C.orange, 0.95); ctx.fillRect((-L / 2 + cab - 0.3) * k, -D * 0.31 * k, Math.max(1, 0.22 * k), D * 0.62 * k);
    // two crane booms, slewing slowly over the work face
    for (const [bx, ph] of [[x0 + bw * 1.2, 0], [x0 + bw * 3.6, 2.1]]) {
      const a = -Math.PI / 2 + 0.55 * Math.sin(t * 0.13 + ph + seed), len = D * 0.75, ex = bx + Math.cos(a) * len, ey = -D / 2 + 0.35 + Math.sin(a) * len;
      block(ctx, bx - 0.35, -D / 2 + 0.05, 0.7, 0.5, C.graphite, k);
      truss(ctx, bx, -D / 2 + 0.3, ex, ey, 0.32, k, [226, 196, 120]);
      if (detail(k) > 0.25) { ctx.strokeStyle = 'rgba(30,30,32,0.8)'; ctx.lineWidth = lw(k, 0.05); ctx.beginPath(); ctx.moveTo(ex * k, ey * k); ctx.lineTo(ex * k, (ey + 1.2) * k); ctx.stroke(); block(ctx, ex - 0.18, ey + 1.2, 0.36, 0.3, C.graphite, k); }
    }
    // floodlights on the chord ends
    navLight(ctx, x1 - 0.2, -D / 2 + 0.2, k, 'white', t, seed); navLight(ctx, x1 - 0.2, D / 2 - 0.2, k, 'white', t, seed + 1.3);
    navLight(ctx, -L / 2 + 0.3, -D * 0.28, k, 'strobe', t, seed);
    return;
  }
  if (m === 'silo') {
    const D = Dc * 0.8, cone = L * 0.1, body = L - 2 * cone, col = [218, 214, 204];
    cylH(ctx, -body / 2, 0, body, D, col, k, { seg: body / 6, stringers: true });
    endCones(ctx, body, L, D, D * 0.46, col, k);
    tiles(ctx, -body / 2, body, D, k, seed, 6, 3);
    // two orange hoops and the name
    for (const f of [-0.43, 0.43]) { ctx.fillStyle = rgba(C.orange, 0.95); ctx.fillRect((f * body - 0.14) * k, -D / 2 * k, Math.max(1, 0.28 * k), D * k); }
    stencil(ctx, 'METAL SILO', -body * 0.37, D * 0.22, k, 0.62, [80, 80, 82], 0.8, 'left');
    stencil(ctx, 'BULK STORE', -body * 0.37, D * 0.33, k, 0.34, [110, 110, 112], 0.7, 'left');
    // the bulk-transfer hatch: a big round door in a dark ring, bolted
    { const hx = body * 0.2, r = D * 0.2;
      ctx.fillStyle = rgba(C.graphite); ctx.beginPath(); ctx.arc(hx * k, -D * 0.04 * k, (r + 0.25) * k, 0, Math.PI * 2); ctx.fill();
      const g = ctx.createRadialGradient((hx - r * 0.3) * k, (-D * 0.04 - r * 0.3) * k, 0, hx * k, -D * 0.04 * k, r * k); g.addColorStop(0, rgba(shade(col, 1.05))); g.addColorStop(1, rgba(shade(col, 0.7)));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hx * k, -D * 0.04 * k, r * k, 0, Math.PI * 2); ctx.fill();
      if (detail(k) > 0.2) { ctx.fillStyle = rgba(C.steelD); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.fillRect((hx + Math.cos(a) * (r + 0.12) - 0.06) * k, (-D * 0.04 + Math.sin(a) * (r + 0.12) - 0.06) * k, 0.12 * k, 0.12 * k); }
        ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = lw(k, 0.05); ctx.beginPath(); ctx.moveTo((hx - r * 0.6) * k, -D * 0.04 * k); ctx.lineTo((hx + r * 0.6) * k, -D * 0.04 * k); ctx.stroke(); } }
    rails(ctx, -body * 0.46, body * 0.46, D, k);
    grapple(ctx, -body * 0.2, -D * 0.22, k); grapple(ctx, body * 0.36, D * 0.2, k);
    if (detail(k) > 0.2) { block(ctx, body * 0.32, -D / 2 - 0.3, body * 0.12, 0.32, C.graphite, k); navLight(ctx, -body / 2 + 0.3, -D * 0.4, k, 'strobe', t, seed); }
  } else if (m === 'he3t') {
    const D = Dc * 0.86, ad = 1.2, ring = D * 0.4, sp = D * 0.2;
    // the manifold spine and its cold lines
    cylH(ctx, -L / 2 + ad, 0, L - 2 * ad, sp, C.steel, k, {});
    pipe(ctx, -L / 2 + ad, -sp * 0.7, L / 2 - ad, -sp * 0.7, k, 0.12, [196, 204, 210]);
    pipe(ctx, -L / 2 + ad, sp * 0.7, L / 2 - ad, sp * 0.7, k, 0.12, [196, 204, 210]);
    // berthing adapters at both ends
    for (const s of [-1, 1]) { const x0 = s > 0 ? L / 2 - ad : -L / 2; cylH(ctx, x0, 0, ad, ring, C.bone, k, {}); ctx.fillStyle = rgba(C.graphite); ctx.fillRect((s > 0 ? L / 2 - 0.3 : -L / 2) * k, -ring * 0.55 * k, 0.3 * k, ring * 1.1 * k); }
    const r = Math.min(D / 2, (L - 2 * ad - 0.8) / 6), gap = (L - 2 * ad - 6 * r) / 4;
    for (let i = 0; i < 3; i++) {
      const x = -L / 2 + ad + gap + r + i * (2 * r + gap);
      // struts out to the spine (behind the tank)
      ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.16); ctx.beginPath();
      for (const s of [-1, 1]) { ctx.moveTo((x - r * 0.7) * k, s * r * 0.72 * k); ctx.lineTo((x - r * 1.05) * k, s * sp * 0.4 * k); ctx.moveTo((x + r * 0.7) * k, s * r * 0.72 * k); ctx.lineTo((x + r * 1.05) * k, s * sp * 0.4 * k); }
      ctx.stroke();
      sphere(ctx, x, 0, r, [232, 230, 222], k);
      // insulation quilting, the He-3 band and a strap ring
      ctx.save(); ctx.beginPath(); ctx.arc(x * k, 0, r * k, 0, Math.PI * 2); ctx.clip();
      if (detail(k) > 0.2) { ctx.strokeStyle = 'rgba(0,0,0,0.07)'; ctx.lineWidth = lw(k, 0.04); ctx.beginPath(); for (let j = -2; j <= 2; j++) { ctx.moveTo((x + j * r * 0.38) * k, -r * k); ctx.quadraticCurveTo((x + j * r * 0.5) * k, 0, (x + j * r * 0.38) * k, r * k); } ctx.stroke(); }
      const g = ctx.createLinearGradient(0, -r * k, 0, r * k); g.addColorStop(0, rgba(shade(C.he3, 1.1), 0.95)); g.addColorStop(1, rgba(shade(C.he3, 0.6), 0.95));
      ctx.fillStyle = g; ctx.fillRect((x - r) * k, -r * 0.16 * k, 2 * r * k, r * 0.32 * k);
      ctx.strokeStyle = rgba(C.gold, 0.8); ctx.lineWidth = lw(k, 0.08); ctx.beginPath(); ctx.ellipse(x * k, 0, r * 0.2 * k, r * k, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      stencil(ctx, 'He-3', x, -r * 0.48, k, Math.min(0.6, r * 0.22), [80, 84, 86], 0.8, 'center');
      // the cryocooler's little radiator fin on top
      if (detail(k) > 0.15) { ctx.fillStyle = rgba(C.radiator); ctx.fillRect((x - r * 0.22) * k, (-r - 0.55) * k, r * 0.44 * k, 0.5 * k); ctx.fillStyle = 'rgba(0,0,0,0.15)'; for (let q = 1; q < 4; q++) ctx.fillRect((x - r * 0.22 + q * r * 0.11) * k, (-r - 0.55) * k, lw(k, 0.03), 0.5 * k); }
    }
    // a frost glint now and then where the cold lines run
    if (Math.sin(t * 0.7 + seed) > 0.9) { ctx.fillStyle = 'rgba(220,240,255,0.55)'; ctx.fillRect((-L * 0.3) * k, (-sp * 0.7 - 0.06) * k, L * 0.6 * k, Math.max(1, 0.12 * k)); }
  } else {
    const D = Dc * 0.74, cone = L * 0.1, body = L - 2 * cone, col = [150, 156, 166];
    cylH(ctx, -body / 2, 0, body, D, col, k, { seg: body / 5 });
    endCones(ctx, body, L, D, D * 0.5, shade(col, 0.85), k);
    // standoff shield plates along the crown and the keel, each a lit edge over a shadow gap
    const np = 5, pw = body / np;
    for (let i = 0; i < np; i++) for (const s of [-1, 1]) {
      const x = -body / 2 + i * pw + 0.12, y = s < 0 ? -D / 2 - 0.22 : D / 2 - 0.55, w = pw - 0.24, h = 0.77;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x * k, (y + 0.1) * k, w * k, h * k);
      const g = ctx.createLinearGradient(0, y * k, 0, (y + h) * k); g.addColorStop(0, rgba(shade(col, s < 0 ? 1.2 : 0.95))); g.addColorStop(1, rgba(shade(col, s < 0 ? 0.9 : 0.6)));
      ctx.fillStyle = g; ctx.fillRect(x * k, y * k, w * k, (h - 0.1) * k);
      if (detail(k) > 0.3) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; for (const fx of [0.15, w - 0.25]) ctx.fillRect((x + fx) * k, (y + h * 0.4) * k, 0.1 * k, 0.1 * k); }
    }
    // hazard chevrons at both ends
    for (const s of [-1, 1]) { const x = s < 0 ? -body / 2 + 0.2 : body / 2 - 0.2 - 0.7; hazard(ctx, x, -D * 0.28, 0.7, D * 0.56, k); }
    // a row of portholes onto the canister racks, each glowing in its material's colour
    const cols = [[196, 170, 255], [120, 210, 140], [150, 210, 255], [255, 190, 140]], n = 4, rr = Math.min(D * 0.17, body / (n * 3.2));
    for (let i = 0; i < n; i++) {
      const x = -body * 0.32 + i * body * 0.64 / (n - 1), c = cols[i % 4], pulse = 0.7 + 0.25 * Math.sin(t * 1.3 + i * 1.7);
      ctx.fillStyle = rgba(C.graphite); ctx.beginPath(); ctx.arc(x * k, -D * 0.02 * k, (rr + 0.18) * k, 0, Math.PI * 2); ctx.fill();
      const g = ctx.createRadialGradient(x * k, -D * 0.02 * k, 0, x * k, -D * 0.02 * k, rr * k); g.addColorStop(0, glowC(c, pulse)); g.addColorStop(0.7, glowC(shade(c, 0.6), pulse * 0.8)); g.addColorStop(1, 'rgba(10,12,16,0.95)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x * k, -D * 0.02 * k, rr * k, 0, Math.PI * 2); ctx.fill();
      if (detail(k) > 0.25) { ctx.fillStyle = 'rgba(0,0,0,0.45)'; for (const dx of [-0.45, 0, 0.45]) ctx.fillRect((x + dx * rr - 0.04) * k, (-D * 0.02 - rr) * k, lw(k, 0.08), 2 * rr * k); }   // the canisters' outlines
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc((x - rr * 0.35) * k, (-D * 0.02 - rr * 0.35) * k, rr * 0.22 * k, 0, Math.PI * 2); ctx.fill();
      lightRect(ctx, (x - rr) * k, (-D * 0.02 - rr) * k, 2 * rr * k, 2 * rr * k, c);
    }
    stencil(ctx, 'EXOTICS VAULT', -body * 0.32 - rr, D * 0.3, k, 0.5, [40, 42, 46], 0.85, 'left');
    stripe(ctx, -body / 2 + 0.2, -D * 0.36, body - 0.4, 0.14, k);
    grapple(ctx, body * 0.42, D * 0.18, k);
  }
}
const glowC = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${Math.max(0, Math.min(1, a))})`;

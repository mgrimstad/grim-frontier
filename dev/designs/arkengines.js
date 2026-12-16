// Grim Frontier · Ark engine options (Dec 2026)
// Six dramatically different main engines for the Ark, each at the ship's true scale (the Ark is ~800 m long; each of
// these runs 150-300 m). They all bolt to the same engine bay: x = -301 is the aft face of the shadow shield, the ship's
// axis is y = 0, everything here is drawn aft of that (negative x). `fire` is true once the ship is finished: the
// engine runs; otherwise it is cold. Units: metres; k = pixels per metre.
import { C, rgba, shade, mix, lw, hash, detail, cylH, block, sphere, pipe, truss, stencil, radiator, bell, tug, navLight } from '../kit.js';

const glow = (ctx, x, y, r, a, k, c1 = [255, 250, 238], c2 = [150, 200, 255]) => { if (a <= 0.01 || r <= 0) return; const g = ctx.createRadialGradient(x * k, y * k, 0, x * k, y * k, r * k); g.addColorStop(0, rgba(c1, a)); g.addColorStop(0.35, rgba(c2, a * 0.45)); g.addColorStop(1, rgba(c2, 0)); ctx.fillStyle = g; ctx.fillRect((x - r) * k, (y - r) * k, 2 * r * k, 2 * r * k); };
const shieldStack = (ctx, k) => { [[-316, 34], [-311, 26], [-306, 18]].forEach(([x, h], i) => { ctx.fillStyle = rgba(shade(C.graphite, 1.05 - i * 0.08)); ctx.fillRect(x * k, -h * k, 5 * k, 2 * h * k); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x * k, -h * k, 5 * k, lw(k, 0.6)); }); stencil(ctx, 'DANGER · RADIATION', -309, 26, k, 2.2, [210, 200, 180], 0.6, 'center', true); };
const bolts = (ctx, x0, x1, y, k, step = 3) => { if (detail(k) < 0.15) return; ctx.fillStyle = 'rgba(40,42,46,0.7)'; for (let x = x0 + step / 2; x < x1; x += step) ctx.fillRect((x - 0.25) * k, (y - 0.25) * k, Math.max(0.8, 0.5 * k), Math.max(0.8, 0.5 * k)); };
const windows = (ctx, x0, x1, y, k, step = 4) => { if (detail(k) < 0.1) return; ctx.fillStyle = 'rgba(255,226,170,0.8)'; for (let x = x0; x < x1; x += step) ctx.fillRect(x * k, y * k, Math.max(0.8, 1.2 * k), Math.max(0.8, 0.8 * k)); };
const piston = (ctx, x0, x1, xr, y, d, k) => {                // a hydraulic piston: barrel from x0 to x1 (fixed), chrome rod from x1 to xr
  ctx.fillStyle = rgba(C.steel); ctx.fillRect(Math.min(x1, xr) * k, (y - d * 0.22) * k, Math.abs(xr - x1) * k, d * 0.44 * k); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(Math.min(x1, xr) * k, (y - d * 0.2) * k, Math.abs(xr - x1) * k, lw(k, d * 0.08));
  const g = ctx.createLinearGradient(0, (y - d / 2) * k, 0, (y + d / 2) * k); g.addColorStop(0, rgba(shade(C.graphite, 1.3))); g.addColorStop(0.4, rgba(C.graphite)); g.addColorStop(1, rgba(shade(C.graphite, 0.6)));
  ctx.fillStyle = g; ctx.fillRect(Math.min(x0, x1) * k, (y - d / 2) * k, Math.abs(x1 - x0) * k, d * k); ctx.fillStyle = rgba(C.hazard); ctx.fillRect((Math.min(x0, x1)) * k, (y - d / 2) * k, lw(k, 0.8), d * k); };

const rad = (ctx, x, y, w, h, k, fire, root = 'top') => {
  const g = ctx.createLinearGradient(x * k, 0, (x + w) * k, 0); g.addColorStop(0, '#b9b8b0'); g.addColorStop(0.5, '#a3a29b'); g.addColorStop(1, '#7f7e78');
  ctx.fillStyle = g; ctx.fillRect(x * k, y * k, w * k, h * k);
  const ry = root === 'top' ? y : y + h;
  if (fire) { const hg = ctx.createLinearGradient(0, ry * k, 0, (root === 'top' ? y + h : y) * k); hg.addColorStop(0, 'rgba(255,130,70,0.45)'); hg.addColorStop(0.35, 'rgba(220,90,50,0.15)'); hg.addColorStop(1, 'rgba(220,90,50,0)'); ctx.fillStyle = hg; ctx.fillRect(x * k, y * k, w * k, h * k); }
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; for (let xx = x + 2.5; xx < x + w; xx += 2.5) ctx.fillRect(xx * k, y * k, lw(k, 0.35), h * k);                     // coolant tubes
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let yy = y + 12; yy < y + h; yy += 12) ctx.fillRect(x * k, yy * k, w * k, lw(k, 0.5));                      // panel joints
  ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.8); ctx.strokeRect(x * k, y * k, w * k, h * k);
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect(x * k, (ry - 1.2) * k, w * k, 2.4 * k); ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(x * k, (ry - 1.2) * k, w * k, lw(k, 0.4));   // the header pipe
};
// ---------------------------------------------------------------- 1 · ORION: nuclear pulse with a pusher plate
function orion(ctx, k, t, fire) {
  const P = 1.6, ph = ((t % P) + P) % P / P, kick = fire ? Math.max(0, 1 - ph * 2.2) ** 2 : 0;
  const rec = 7 * kick, rec2 = 3.5 * kick, PX = -462 + rec, IP = -442 + rec2;            // plate and intermediate platform positions
  // the magazine: a 44 m drum of pulse units with an open inspection bay showing the racks, a delivery tube aft
  cylH(ctx, -384, 0, 68, 46, C.steelD, k, { seg: 8, stringers: true });
  ctx.fillStyle = '#16181c'; ctx.fillRect(-372 * k, -14 * k, 40 * k, 12 * k);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 12; c++) { const x = -371 + c * 3.3, y = -13 + r * 3.8; ctx.fillStyle = rgba(shade(C.bone, 0.85)); ctx.fillRect(x * k, y * k, 2.4 * k, 3 * k); ctx.fillStyle = rgba(C.hazard); ctx.fillRect(x * k, y * k, 2.4 * k, lw(k, 0.6)); }
  stencil(ctx, 'PULSE UNIT MAGAZINE · 1,200 UNITS', -350, 6, k, 2.2, [200, 200, 200], 0.7, 'center'); windows(ctx, -380, -320, 14, k, 5);
  ctx.fillStyle = rgba(C.steel); ctx.fillRect(PX * k, -1.6 * k, (-384 - PX) * k, 3.2 * k);                     // the delivery tube down the axis
  // second stage: long pistons from the magazine to the intermediate platform
  for (const y of [-38, -20, 20, 38]) piston(ctx, -384, -406, IP + 2, y, 6, k);
  // the intermediate platform
  ctx.fillStyle = rgba(shade(C.graphite, 1.1)); ctx.fillRect((IP - 3) * k, -50 * k, 4 * k, 100 * k); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect((IP - 3) * k, -50 * k, lw(k, 0.8), 100 * k);
  // first stage: six tall gas-filled bellows between the platform and the plate, pleated, squashed by each kick
  { const x0 = PX + 6, x1 = IP - 3, w = x1 - x0;
    for (let j = 0; j < 6; j++) { const y = -62 + j * 21 + 10.5, h = 19, n = 6;
      const g = ctx.createLinearGradient(0, (y - h / 2) * k, 0, (y + h / 2) * k); g.addColorStop(0, '#c99560'); g.addColorStop(0.5, '#a3713f'); g.addColorStop(1, '#5e3c20');
      ctx.fillStyle = g; ctx.fillRect(x0 * k, (y - h / 2) * k, Math.max(1, w * k), h * k);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; for (let q = 1; q < n; q++) ctx.fillRect((x0 + w * q / n) * k, (y - h / 2) * k, lw(k, 0.35), h * k);        // the pleats
      ctx.fillStyle = 'rgba(255,230,190,0.18)'; ctx.fillRect(x0 * k, (y - h / 2) * k, Math.max(1, w * k), lw(k, 0.5));
      ctx.fillStyle = rgba(C.steelD); ctx.fillRect(x0 * k, (y - h / 2 - 0.6) * k, Math.max(1, w * k), 1.2 * k); } }
  // the pusher plate: 150 m across, 8 m thick at the centre tapering to 2 m at the rim, its aft face dished and sooted
  { ctx.save(); ctx.translate(PX * k, 0);
    const path = () => { ctx.beginPath(); ctx.moveTo(4 * k, -75 * k); ctx.quadraticCurveTo(7 * k, 0, 4 * k, 75 * k); ctx.lineTo(-2 * k, 75 * k); ctx.quadraticCurveTo(-1 * k, 0, -2 * k, -75 * k); ctx.closePath(); };
    const g = ctx.createLinearGradient(0, -75 * k, 0, 75 * k); g.addColorStop(0, '#9da2a8'); g.addColorStop(0.3, '#6d7177'); g.addColorStop(0.7, '#4a4d52'); g.addColorStop(1, '#2a2c30');
    ctx.fillStyle = g; path(); ctx.fill();
    ctx.fillStyle = 'rgba(20,18,16,0.55)'; ctx.beginPath(); ctx.moveTo(-2 * k, -75 * k); ctx.quadraticCurveTo(-1 * k, 0, -2 * k, 75 * k); ctx.lineTo(0.2 * k, 75 * k); ctx.quadraticCurveTo(1 * k, 0, 0.2 * k, -75 * k); ctx.fill();   // soot on the aft face
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = lw(k, 0.5); ctx.beginPath(); ctx.moveTo(4 * k, -75 * k); ctx.quadraticCurveTo(7 * k, 0, 4 * k, 75 * k); ctx.stroke();
    ctx.fillStyle = '#16181c'; ctx.fillRect(-2 * k, -2.2 * k, 9 * k, 4.4 * k);                                    // the centre hole
    for (const y of [-74, -50, 50, 74]) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect(3 * k, (y - 1.5) * k, 3 * k, 3 * k); }      // ablation-oil spray heads on the rim
    if (fire && ph > 0.05 && ph < 0.4) { const a = 0.4 * (1 - (ph - 0.05) / 0.35); for (const y of [-74, -50, 50, 74]) glow(ctx, -6, y * 0.92, 10, a, k, [220, 210, 190], [150, 140, 120]); }
    stencil(ctx, 'PUSHER PLATE · 150 M', 2.5, -30, k, 2.6, [215, 215, 215], 0.6, 'center', true);
    ctx.restore(); }
  // the next pulse unit leaving the hole, then the detonation 40 m behind the plate and its plasma slamming the plate
  if (fire) {
    if (ph > 0.55) { const u = (ph - 0.55) / 0.45, x = PX - 4 - u * 36; ctx.fillStyle = rgba(shade(C.bone, 0.9)); ctx.fillRect((x - 1.2) * k, -1.4 * k, 2.4 * k, 2.8 * k); ctx.fillStyle = rgba(C.hazard); ctx.fillRect((x - 1.2) * k, -1.4 * k, 2.4 * k, lw(k, 0.6)); }
    const a = Math.max(0, 1 - ph * 2.5); glow(ctx, -502, 0, 14 + ph * 120, a, k, [255, 252, 240], [255, 170, 90]);
    if (ph < 0.5) { const r = 10 + ph * 140, al = 0.5 * (1 - ph * 2); ctx.strokeStyle = `rgba(255,190,120,${al})`; ctx.lineWidth = Math.max(1, 3 * k); ctx.beginPath(); ctx.ellipse(-502 * k, 0, r * 0.7 * k, r * k, 0, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke(); }
  }
  shieldStack(ctx, k); tug(ctx, -350, -46, k, 0, 2.2); navLight(ctx, -384, -23, k, 'red', t); navLight(ctx, -384, 23, k, 'green', t);
}

// ---------------------------------------------------------------- 2 · TORCH CLUSTER: six gimballed fusion torches
function torch(ctx, k, t, fire) {
  // the thrust cone: a triangulated truss from the shield out to a 150 m mounting ring
  ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 1.4); ctx.beginPath();
  for (const s of [-1, 1]) { for (let j = 0; j <= 4; j++) { const y0 = s * (8 + j * 6), y1 = s * (20 + j * 14); ctx.moveTo(-316 * k, y0 * k); ctx.lineTo(-366 * k, y1 * k); if (j < 4) { ctx.moveTo(-316 * k, y0 * k); ctx.lineTo(-366 * k, s * (34 + j * 14) * k); } } } ctx.stroke();
  ctx.fillStyle = rgba(shade(C.graphite, 1.15)); ctx.fillRect(-372 * k, -78 * k, 6 * k, 156 * k); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(-372 * k, -78 * k, lw(k, 1), 156 * k);
  bolts(ctx, -78, 78, 0, k);
  ctx.fillStyle = rgba(C.hazard); for (const s of [-1, 1]) ctx.fillRect(-372 * k, (s * 78 - (s > 0 ? 2 : 0)) * k, 6 * k, 2 * k);
  stencil(ctx, 'THRUST RING · 150 M', -369, 0, k, 2.4, [210, 210, 210], 0.6, 'center', true);
  // two far engines (dimmer, partly hidden) then three near ones
  const engines = [[-25, 0.62, 1.7], [25, 0.62, 4.1], [-52, 1, 0.3], [0, 1, 2.2], [52, 1, 5.3]];
  for (const [y, sc, ph] of engines) {
    const far = sc < 1, gim = 0.035 * Math.sin(t * 0.3 + ph);
    ctx.save(); ctx.translate(-372 * k, y * k); if (far) ctx.globalAlpha *= 0.75;
    // reactor housing with coil bands and a turbopump, then the bell, all gimballing together
    ctx.rotate(gim);
    cylH(ctx, -30, 0, 30, 22, far ? shade(C.steelD, 0.8) : C.steelD, k, { seg: 5, stringers: true });
    for (let x = -28; x < -2; x += 5) { ctx.fillStyle = rgba(shade(C.graphite, 1.2)); ctx.fillRect(x * k, -11.6 * k, 2 * k, 23.2 * k); }
    if (!far) { cylH(ctx, -20, -15, 12, 6, C.bone, k, { seg: 2 }); pipe(ctx, -14, -12, -14, -8, k, 1.2, C.steel); windows(ctx, -27, -4, 8, k, 5); }
    ctx.save(); ctx.translate(-30 * k, 0); ctx.rotate(Math.PI / 2); bell(ctx, 0, 0, 12, 40, 62, k, fire ? 0.5 : 0); ctx.restore();
    if (detail(k) > 0.12) { ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = lw(k, 0.3); for (let j = 1; j < 6; j++) { const f = j / 6, x = -30 - 62 * f, h = (6 + 14 * Math.pow(f, 1.6)); ctx.beginPath(); ctx.moveTo(x * k, -h * k); ctx.lineTo(x * k, h * k); ctx.stroke(); } }   // cooling-jacket bands
    // the flame: white at the throat, blue outward, with shock diamonds that shimmer
    if (fire) {
      const fx = -92, len = 220;
      const g = ctx.createLinearGradient(fx * k, 0, (fx - len) * k, 0); g.addColorStop(0, 'rgba(235,245,255,0.85)'); g.addColorStop(0.25, 'rgba(150,200,255,0.45)'); g.addColorStop(1, 'rgba(120,170,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(fx * k, -19 * k); ctx.quadraticCurveTo((fx - 40) * k, -9 * k, (fx - len) * k, -5 * k); ctx.lineTo((fx - len) * k, 5 * k); ctx.quadraticCurveTo((fx - 40) * k, 9 * k, fx * k, 19 * k); ctx.closePath(); ctx.fill();
      for (let d = 0; d < 5; d++) { const x = fx - 18 - d * 26 + Math.sin(t * 9 + d + ph) * 0.8; glow(ctx, x, 0, 6 - d * 0.7, 0.55 - d * 0.08, k, [255, 255, 250], [170, 210, 255]); }
    }
    // gimbal actuators from the ring to the bell's shoulder
    ctx.restore();
    if (!far) for (const s of [-1, 1]) piston(ctx, -372, -382, -394, y + s * 9 + gim * 30, 3, k);
  }
  shieldStack(ctx, k); tug(ctx, -340, 60, k, 0, 2);
}

// ---------------------------------------------------------------- 3 · MAGNETIC MIRROR: a long tandem-mirror fusion reactor
function mirror(ctx, k, t, fire, rv = 'belt') {
  const X0 = -322, X1 = -540, NZ = -556;
  // the radiators (behind the reactor for the layouts that sit there), the support trusses, the reactor tube and coils
  const R = RADS[rv] || RADS.belt; R.back && R.back(ctx, k, t, fire);
  // thrust frame from the shield to the front plug, and fuel lines (deuterium, helium-3) from the keel into it
  ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 1.2); ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo(-316 * k, s * 28 * k); ctx.lineTo(-324 * k, s * 17 * k); ctx.moveTo(-316 * k, s * 12 * k); ctx.lineTo(-326 * k, s * 26 * k); } ctx.stroke();
  for (const [y, col] of [[-5, [196, 210, 226]], [5, [226, 214, 170]]]) pipe(ctx, -301, y, -322, y, k, 1.2, col);
  for (const s of [-1, 1]) truss(ctx, X0, s * 15, X1, s * 15, 3, k, C.steelD);
  // the catwalk along the top truss: deck, rail, lamps
  ctx.fillStyle = rgba(shade(C.steelD, 0.9)); ctx.fillRect((X1 + 4) * k, -17.4 * k, (X0 - X1 - 8) * k, 0.8 * k);
  ctx.strokeStyle = rgba(C.hazard, 0.8); ctx.lineWidth = lw(k, 0.3); ctx.beginPath(); ctx.moveTo((X1 + 4) * k, -19.2 * k); ctx.lineTo((X0 - 4) * k, -19.2 * k); for (let x = X1 + 4; x <= X0 - 4; x += 6) { ctx.moveTo(x * k, -17.4 * k); ctx.lineTo(x * k, -19.2 * k); } ctx.stroke();
  // vacuum pumps slung under the tube, plumbed up into it
  for (const x of [-345, -430, -522]) { pipe(ctx, x, 8, x, 18, k, 1, C.steel); block(ctx, x - 4, 18, 8, 6, C.graphite, k); ctx.fillStyle = 'rgba(255,255,255,0.12)'; for (let j = 0; j < 3; j++) ctx.fillRect((x - 3) * k, (19.5 + j * 1.4) * k, 6 * k, lw(k, 0.3)); navLight(ctx, x + 3, 23.5, k, 'green', t, x); }
  cylH(ctx, X1, 0, X0 - X1, 16, C.steelD, k, { seg: 18, stringers: true });
  // diagnostic windows between the coils, glowing with the plasma inside
  for (let x = X1 + 9.5, j = 0; x < X0 - 6; x += 14, j++) { const a = fire ? 0.55 + 0.35 * Math.sin(t * 5 + j * 1.3) : 0;
    ctx.fillStyle = '#121316'; ctx.fillRect((x - 1) * k, -2 * k, 2 * k, 4 * k); if (a) { ctx.fillStyle = `rgba(255,${200 + 40 * a | 0},${160 + 60 * a | 0},${a})`; ctx.fillRect((x - 0.7) * k, -1.6 * k, 1.4 * k, 3.2 * k); glow(ctx, x, 0, 4, a * 0.35, k, [255, 230, 200], [180, 210, 255]); } }
  for (let x = X1 + 6, j = 0; x < X0 - 4; x += 7, j++) {
    const big = j % 6 === 0, ry = big ? 15 : 12, glw = fire ? 0.25 + 0.2 * Math.sin(t * 2 - j * 0.5) : 0;
    ctx.fillStyle = rgba(shade(C.graphite, big ? 1.2 : 1)); ctx.beginPath(); ctx.ellipse(x * k, 0, (big ? 2.2 : 1.4) * k, ry * k, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(200,130,70,${0.55 + glw})`; ctx.fillRect((x - 0.4) * k, -ry * k, 0.8 * k, 2 * ry * k);                      // the copper winding showing at the coil's face
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect((x - 1.2) * k, -ry * k, lw(k, 0.5), ry * k);
    if (big) { ctx.fillStyle = 'rgba(232,236,240,0.9)'; ctx.fillRect((x - 2.6) * k, (-ry - 1.4) * k, 5.2 * k, 1.4 * k); ctx.fillRect((x - 2.6) * k, ry * k, 5.2 * k, 1.4 * k); }   // the big coils' cryostat jackets
  }
  // cryogenic lines along the tube, frosted, clamped at every coil
  for (const y of [-9.6, 9.6]) { pipe(ctx, X1 + 4, y, X0 - 4, y, k, 0.9, [214, 226, 236]); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect((X1 + 4) * k, (y - 0.45) * k, (X0 - X1 - 8) * k, lw(k, 0.25));
    ctx.fillStyle = rgba(C.graphite); for (let x = X1 + 6; x < X0 - 4; x += 7) ctx.fillRect((x - 0.5) * k, (y - 0.9) * k, 1 * k, 1.8 * k); }
  // neutral-beam injectors: long ion-source guns angled into the plasma, heating it (top two, one below)
  for (const [bx, s] of [[-345, -1], [-430, -1], [-520, 1]]) { const L = 26, dx = 0.62, dy = s * 0.78;   // (dx, dy): from the tube wall outward and forward
    ctx.save(); ctx.translate(bx * k, s * 9 * k); ctx.rotate(Math.atan2(-dy, -dx));
    cylH(ctx, -L, 0, L, 4.6, C.bone, k, { seg: 3, end: 'left' }); block(ctx, -L - 6, -4.2, 7, 8.4, C.steelD, k);
    ctx.fillStyle = rgba(C.orange); ctx.fillRect(-L * 0.4 * k, -2.3 * k, 1.2 * k, 4.6 * k);
    if (fire) glow(ctx, -1, 0, 3.5, 0.5 + 0.3 * Math.sin(t * 7 + bx), k, [200, 240, 255], [140, 200, 255]);
    ctx.restore();
    stencil(ctx, 'NBI', bx + 16, s * 32, k, 1.6, [200, 200, 200], 0.7, 'center'); }
  // pellet injectors feeding the front plug
  for (const s of [-1, 1]) { ctx.save(); ctx.translate(-327 * k, s * 18 * k); ctx.rotate(s * 0.5); cylH(ctx, -2, 0, 12, 2.6, C.steel, k, { seg: 2 }); ctx.restore(); }
  // end plugs: big coils at both ends of the confinement zone
  for (const x of [X0 - 3, X1 + 2]) { cylH(ctx, x - 4, 0, 6, 34, C.graphite, k, { seg: 2 }); ctx.fillStyle = 'rgba(200,130,70,0.7)'; ctx.fillRect((x - 1.6) * k, -17 * k, 1.2 * k, 34 * k); }
  stencil(ctx, 'TANDEM MIRROR · 220 M CONFINEMENT', (X0 + X1) / 2, 0.8, k, 2.2, [205, 205, 205], 0.65, 'center');
  // a gantry crane riding the top rail end to end
  { const u = (Math.sin(t * 0.06) + 1) / 2, gx = X1 + 12 + u * (X0 - X1 - 24), hook = 2 + 3 * (Math.sin(t * 0.4) + 1) / 2;
    ctx.fillStyle = rgba(C.steelD); for (const dx of [-4, 3]) ctx.fillRect((gx + dx) * k, -24 * k, 1 * k, 7 * k);                      // the gantry's legs on the rail
    block(ctx, gx - 5, -27, 10, 3.4, C.hazard, k); ctx.fillStyle = 'rgba(30,30,30,0.6)'; for (let q = -4; q < 5; q += 2) ctx.fillRect((gx + q) * k, -27 * k, 0.9 * k, 3.4 * k);
    block(ctx, gx + 2, -30.4, 3, 3.4, C.bone, k); ctx.fillStyle = 'rgba(255,226,170,0.9)'; ctx.fillRect((gx + 2.5) * k, -29.6 * k, 2 * k, 1.2 * k);   // the cab
    ctx.strokeStyle = rgba(C.steel); ctx.lineWidth = lw(k, 0.2); ctx.beginPath(); ctx.moveTo((gx - 1) * k, -23.6 * k); ctx.lineTo((gx - 1) * k, (-23.6 + hook) * k); ctx.stroke(); ctx.fillStyle = rgba(C.hazard); ctx.fillRect((gx - 1.6) * k, (-23.6 + hook) * k, 1.2 * k, 0.8 * k);
    navLight(ctx, gx - 4, -27.6, k, 'white', t); }
  // the magnetic nozzle: a huge coil, its field lines flaring aft (they flow), and the plasma jet threading it
  cylH(ctx, NZ, 0, 8, 62, C.graphite, k, { seg: 2 }); ctx.fillStyle = 'rgba(200,130,70,0.75)'; ctx.fillRect((NZ + 3.4) * k, -31 * k, 1.4 * k, 62 * k);
  ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 1.1); ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo((NZ + 8) * k, s * 30 * k); ctx.lineTo(X1 * k, s * 15 * k); ctx.moveTo((NZ + 8) * k, s * 18 * k); ctx.lineTo(X1 * k, s * 8 * k); ctx.moveTo((NZ + 8) * k, s * 30 * k); ctx.lineTo(X1 * k, s * 8 * k); } ctx.stroke();
  ctx.fillStyle = 'rgba(232,236,240,0.9)'; ctx.fillRect((NZ + 0.6) * k, -33 * k, 6.8 * k, 2 * k); ctx.fillRect((NZ + 0.6) * k, 31 * k, 6.8 * k, 2 * k);   // the nozzle coil's cryostat
  stencil(ctx, 'MAGNETIC NOZZLE', NZ + 4, 0, k, 1.8, [210, 210, 210], 0.7, 'center', true); navLight(ctx, NZ + 4, -34.5, k, 'strobe', t); navLight(ctx, NZ + 4, 34.5, k, 'strobe', t, 0.7);
  if (fire) {
    ctx.save(); ctx.setLineDash([3 * k, 4 * k]); ctx.lineDashOffset = (t * 12 * k) % (7 * k); ctx.lineWidth = lw(k, 0.4);
    for (const r of [6, 12, 18, 24]) { ctx.strokeStyle = `rgba(160,205,255,${0.35 - r * 0.009})`; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo((NZ + 20) * k, s * r * 0.4 * k); ctx.bezierCurveTo((NZ + 2) * k, s * r * 0.6 * k, (NZ - 20) * k, s * r * 1.6 * k, (NZ - 120) * k, s * r * 3 * k); ctx.stroke(); } }
    ctx.restore();
    const g = ctx.createLinearGradient(NZ * k, 0, (NZ - 260) * k, 0); g.addColorStop(0, 'rgba(255,255,250,0.95)'); g.addColorStop(0.15, 'rgba(170,215,255,0.55)'); g.addColorStop(1, 'rgba(150,200,255,0)');
    ctx.fillStyle = g; const w0 = 3 + Math.sin(t * 13) * 0.3; ctx.beginPath(); ctx.moveTo(NZ * k, -w0 * k); ctx.lineTo((NZ - 260) * k, -9 * k); ctx.lineTo((NZ - 260) * k, 9 * k); ctx.lineTo(NZ * k, w0 * k); ctx.fill();
    glow(ctx, NZ + 2, 0, 9, 0.9, k);
  }
  R.front && R.front(ctx, k, t, fire);
  shieldStack(ctx, k); tug(ctx, -470, 40 + (rv === 'panels' ? 0 : 60), k, 0, 2);
}

// ---------------------------------------------------------------- radiator options for the magnetic mirror
// Each puts the reactor's waste heat somewhere you can see: `back` is drawn before the reactor (behind it), `front`
// after it (in front). The reactor spans x -322..-540 on the axis; the solar wings start at -299, so all stay aft of that.
const hotCol = (u, a) => `rgba(${Math.round(255 - u * 90)},${Math.round(150 - u * 100)},${Math.round(80 - u * 50)},${a})`;   // hot orange at u=0 to dull red at u=1
const RADS = {
  panels: { name: 'Panels', blurb: 'two big flat panels by the engine bay', back(ctx, k, t, fire) { for (const s of [-1, 1]) rad(ctx, -380, s < 0 ? -92 : 16, 52, 76, k, fire, s < 0 ? 'bottom' : 'top'); } },
  fins: { name: 'Swept fins', blurb: 'tapered fins along the reactor, glowing from the root', back(ctx, k, t, fire) {
    for (const s of [-1, 1]) { const x0 = -336, x1 = -528, r0 = 16, tip = 96;
      const path = () => { ctx.beginPath(); ctx.moveTo(x0 * k, s * r0 * k); ctx.lineTo((x0 - 26) * k, s * (tip - 14) * k); ctx.lineTo((x1 + 40) * k, s * tip * k); ctx.lineTo(x1 * k, s * r0 * k); ctx.closePath(); };
      const g = ctx.createLinearGradient(0, s * r0 * k, 0, s * tip * k); g.addColorStop(0, '#a9a8a1'); g.addColorStop(1, '#6f6e69'); ctx.fillStyle = g; path(); ctx.fill();
      if (fire) { const h = ctx.createLinearGradient(0, s * r0 * k, 0, s * tip * k); h.addColorStop(0, hotCol(0, 0.75 + 0.1 * Math.sin(t))); h.addColorStop(0.5, hotCol(0.6, 0.35)); h.addColorStop(1, hotCol(1, 0.05)); ctx.fillStyle = h; path(); ctx.fill(); }
      ctx.save(); path(); ctx.clip(); ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = lw(k, 0.4); for (let x = x0 - 6; x > x1; x -= 6) { ctx.beginPath(); ctx.moveTo(x * k, s * r0 * k); ctx.lineTo(x * k, s * tip * k); ctx.stroke(); } ctx.restore();
      ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 1); path(); ctx.stroke(); }
    stencil(ctx, 'HEAT REJECTION · 3.1 GW', -430, -60, k, 2.6, [255, 230, 210], 0.55, 'center'); } },
  droplet: { name: 'Liquid droplet', blurb: 'sheets of hot droplets sprayed out and caught again', back(ctx, k, t, fire) {
    for (const s of [-1, 1]) { const x0 = -350, x1 = -512, ye = s * 20, yc = s * 110;
      // emitter bar by the reactor, collector trough far out, the frame between them
      ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 1); ctx.beginPath(); ctx.moveTo(x0 * k, ye * k); ctx.lineTo((x0 - 10) * k, yc * k); ctx.moveTo(x1 * k, ye * k); ctx.lineTo((x1 + 10) * k, yc * k); ctx.stroke();
      if (fire) { const sg = ctx.createLinearGradient(0, ye * k, 0, yc * k); sg.addColorStop(0, hotCol(0, 0.32)); sg.addColorStop(0.6, hotCol(0.6, 0.12)); sg.addColorStop(1, hotCol(1, 0.04));
        ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(x0 * k, ye * k); ctx.lineTo((x0 - 10) * k, yc * k); ctx.lineTo((x1 + 10) * k, yc * k); ctx.lineTo(x1 * k, ye * k); ctx.fill(); }
      const n = 34, cols = 60;
      for (let c = 0; c < cols; c++) { const xx = x0 - 4 - c * (x0 - x1 - 8) / (cols - 1);
        for (let q = 0; q < n; q++) { const u = ((q / n) + t * (fire ? 0.12 : 0.02) + hash(c) * 0.05) % 1, y = ye + (yc - ye) * u, x = xx + (u * (c - cols / 2) * -0.4);
          ctx.fillStyle = fire ? hotCol(u, 1 - u * 0.45) : `rgba(120,110,100,${0.5 - u * 0.3})`; ctx.fillRect((x - 0.6) * k, (y - 0.6) * k, Math.max(1.1, 1.2 * k), Math.max(1.1, 1.2 * k)); } }
      block(ctx, x1, ye - (s < 0 ? 3 : 0), x0 - x1, 3, C.steelD, k);                                        // the emitter
      block(ctx, x1 + 10, yc - (s < 0 ? 0 : 5), x0 - x1 - 20, 5, C.graphite, k);                            // the collector
      ctx.fillStyle = rgba(C.hazard); ctx.fillRect((x1 + 10) * k, (yc - (s < 0 ? 0 : 5)) * k, (x0 - x1 - 20) * k, lw(k, 0.8));
      pipe(ctx, x1 + 6, yc, x1 + 2, ye, k, 1.4, C.steelD); }                                                // the return line
    stencil(ctx, 'LIQUID DROPLET RADIATOR · TIN 900 K', -430, -116, k, 2.4, [230, 210, 190], 0.6, 'center'); } },
  comb: { name: 'Comb fins', blurb: 'dozens of slender fins along the reactor, like a heat sink', back(ctx, k, t, fire) {
    for (const s of [-1, 1]) {
      pipe(ctx, -332, s * 20, -530, s * 20, k, 2.4, C.steelD);
      for (let j = 0, x = -336; x > -530; x -= 7, j++) { const h = 46 + 26 * Math.sin(j * 0.55) ** 2, y0 = s * 21;
        const g = ctx.createLinearGradient(0, y0 * k, 0, s * (21 + h) * k); g.addColorStop(0, '#b3b2ab'); g.addColorStop(1, '#78776f'); ctx.fillStyle = g; ctx.fillRect((x - 2.2) * k, Math.min(y0, s * (21 + h)) * k, 4.4 * k, h * k);
        if (fire) { const hg = ctx.createLinearGradient(0, y0 * k, 0, s * (21 + h) * k); hg.addColorStop(0, hotCol(0, 0.7)); hg.addColorStop(0.4, hotCol(0.5, 0.25)); hg.addColorStop(1, hotCol(1, 0)); ctx.fillStyle = hg; ctx.fillRect((x - 2.2) * k, Math.min(y0, s * (21 + h)) * k, 4.4 * k, h * k); }
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect((x + 1.8) * k, Math.min(y0, s * (21 + h)) * k, lw(k, 0.5), h * k); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect((x - 2.2) * k, Math.min(y0, s * (21 + h)) * k, lw(k, 0.4), h * k); } } } },
  petals: { name: 'Petals', blurb: 'six blades fanned around the reactor at 60° steps', back(ctx, k, t, fire) { petals(ctx, k, t, fire, false); }, front(ctx, k, t, fire) { petals(ctx, k, t, fire, true); } },
  belt: { name: 'Moving belts', blurb: 'four belt loops carry heat out over far drums and back', back(ctx, k, t, fire) {
    const sp = fire ? 7 : 0.7;
    for (const s of [-1, 1]) for (const [bi, xc] of [[0, -385], [1, -475]]) {
      const y0 = s * 22, y1 = s * 122, bw = 34, r = 5, x0 = xc - bw / 2, len = Math.abs(y1 - y0), no = (s < 0 ? 1 : 3) + bi;
      // stay cables from the far drum back to the reactor truss, and the boom
      ctx.strokeStyle = 'rgba(200,204,210,0.45)'; ctx.lineWidth = lw(k, 0.25); ctx.beginPath(); for (const dx of [-30, 30]) { ctx.moveTo(xc * k, y1 * k); ctx.lineTo((xc + dx) * k, s * 15 * k); } ctx.stroke();
      truss(ctx, xc, y0, xc, y1, 3, k, C.steelD);
      // the loop: an outgoing run (hot) and a returning run (cooler), 12 m wide each, with edge rails, links that travel
      // with it, guide rollers along the boom, and heat shimmer off the hot run
      for (const [rx, ret] of [[x0, 0], [x0 + bw - 12, 1]]) {
        const g = ctx.createLinearGradient(0, y0 * k, 0, y1 * k);
        if (!ret) { g.addColorStop(0, fire ? hotCol(0, 0.95) : '#8d8b84'); g.addColorStop(1, fire ? hotCol(0.8, 0.6) : '#6f6d68'); }
        else { g.addColorStop(0, fire ? hotCol(0.95, 0.5) : '#6c6a65'); g.addColorStop(1, fire ? hotCol(0.8, 0.6) : '#6f6d68'); }
        ctx.fillStyle = g; ctx.fillRect(rx * k, Math.min(y0, y1) * k, 12 * k, len * k);
        const dir = ret ? -1 : 1, off = ((t * sp * dir) % 4 + 4) % 4;
        ctx.fillStyle = 'rgba(0,0,0,0.28)'; for (let y = off; y < len; y += 4) ctx.fillRect(rx * k, (y0 + s * y) * k, 12 * k, lw(k, 0.3));                         // links
        ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect((rx + 5.8) * k, Math.min(y0, y1) * k, lw(k, 0.3), len * k);                                                  // the centre seam
        ctx.fillStyle = rgba(shade(C.graphite, 1.1)); ctx.fillRect(rx * k, Math.min(y0, y1) * k, 0.8 * k, len * k); ctx.fillRect((rx + 11.2) * k, Math.min(y0, y1) * k, 0.8 * k, len * k);   // edge rails
        ctx.fillStyle = rgba(C.steelD); for (let y = 14; y < len - 8; y += 20) { ctx.fillRect((rx - 1) * k, (y0 + s * y - 1.2) * k, 1.4 * k, 2.4 * k); ctx.fillRect((rx + 11.6) * k, (y0 + s * y - 1.2) * k, 1.4 * k, 2.4 * k); }   // guide rollers
        if (fire && !ret) for (let q = 0; q < 4; q++) { const yy = y0 + s * (8 + q * 9 + Math.sin(t * 3 + q) * 1.5); ctx.strokeStyle = `rgba(255,200,150,${0.12 - q * 0.025})`; ctx.lineWidth = lw(k, 0.5); ctx.beginPath(); ctx.moveTo(rx * k, yy * k); ctx.quadraticCurveTo((rx + 6) * k, (yy + Math.sin(t * 4 + q) * 1.2) * k, (rx + 12) * k, yy * k); ctx.stroke(); }
      }
      // the heat-exchanger housing behind the drive drum, with its coolant pipes from the reactor
      block(ctx, x0 + 4, y0 - (s < 0 ? 0 : 9) + s * -1, bw - 8, 9, C.graphite, k);
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; for (let q = 0; q < 4; q++) ctx.fillRect((x0 + 6 + q * 6.5) * k, (y0 - (s < 0 ? -1 : 8) - s) * k, 4.6 * k, lw(k, 0.4));
      pipe(ctx, xc - 8, s * 9, xc - 8, y0 - s * 1, k, 1.4, fire ? [210, 120, 70] : C.steel); pipe(ctx, xc + 8, s * 9, xc + 8, y0 - s * 1, k, 1.4, C.steel);
      // the drums, their surfaces turning with the belt: the heated drive drum by the reactor, the idler far out
      for (const [y, col, far] of [[y0, C.graphite, 0], [y1, C.steelD, 1]]) {
        ctx.fillStyle = rgba(col); ctx.beginPath(); ctx.roundRect((x0 - 1) * k, (y - r) * k, (bw + 2) * k, 2 * r * k, r * k); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.roundRect((x0 - 1) * k, (y - r) * k, (bw + 2) * k, 2 * r * k, r * k); ctx.clip();
        const ph = (t * sp / r) % (Math.PI / 4); ctx.fillStyle = 'rgba(255,255,255,0.12)';
        for (let j = -1; j < 5; j++) { const a = ph + j * Math.PI / 4 - Math.PI / 2; if (Math.cos(a) <= 0) continue; ctx.fillRect((x0 - 1) * k, (y + Math.sin(a) * r - 0.3) * k, (bw + 2) * k, lw(k, 0.6)); }
        ctx.restore();
        ctx.fillStyle = rgba(C.hazard); ctx.fillRect((xc - 1.5) * k, (y - 1.5) * k, 3 * k, 3 * k);
        if (far) { piston(ctx, xc, xc - 9, xc - 13 - Math.sin(t * 0.5 + xc) * 0.8, y - s * 8, 2.4, k); navLight(ctx, xc, y + s * (r + 1), k, 'red', t, xc * 0.01); }   // the tensioner
      }
      // an inspection crawler riding the boom, its lamp on the belt
      { const u = (Math.sin(t * 0.09 + xc * 0.1 + s) + 1) / 2, cy = y0 + s * (12 + u * (len - 24)); block(ctx, xc - 2, cy - 2, 4, 4, C.hazard, k); navLight(ctx, xc, cy - s * 2.6, k, 'white', t, xc); }
      stencil(ctx, `BELT ${no}`, xc, y0 + s * (len * 0.55), k, 1.8, [230, 230, 230], 0.75, 'center', true);
    }
    stencil(ctx, 'BELT RADIATORS · 4 × 100 M · 2.8 GW', -430, -136, k, 2.4, [220, 220, 220], 0.6, 'center'); } },
};
// six blades round the reactor: up and down show full length; the four at ±60° from those show half length, two
// toward you (drawn after the reactor, brighter) and two away (drawn before it, darker)
function petals(ctx, k, t, fire, front) {
  const L = 92;
  for (const th of [0, 60, 120, 180, 240, 300]) { const a = th * Math.PI / 180, cy = Math.cos(a), sz = Math.sin(a);   // sz > 0: toward the viewer
    const isFront = sz > 0.1, isBack = sz < -0.1; if ((front && !isFront) || (!front && isFront)) continue;
    const full = !isFront && !isBack, s = cy >= 0 ? -1 : 1, len = L * Math.abs(cy), r0 = 14 * Math.abs(cy) + 2;
    // the full-length blades run the reactor's length; the angled ones are shorter blades set inboard, so their
    // edges show as steps
    const x0 = full ? -338 : isFront ? -360 : -350, x1 = full ? -522 : isFront ? -500 : -510, shadeF = isFront ? 1.12 : isBack ? 0.55 : 0.85;
    const y0 = s * r0, y1 = s * (r0 + len);
    const path = () => { ctx.beginPath(); ctx.moveTo(x0 * k, y0 * k); ctx.lineTo((x0 - 14) * k, y1 * k); ctx.lineTo((x1 + 14) * k, y1 * k); ctx.lineTo(x1 * k, y0 * k); ctx.closePath(); };
    const g = ctx.createLinearGradient(0, y0 * k, 0, y1 * k); g.addColorStop(0, rgba(shade([178, 177, 170], shadeF))); g.addColorStop(1, rgba(shade([120, 119, 112], shadeF)));
    ctx.fillStyle = g; path(); ctx.fill();
    if (fire) { const h = ctx.createLinearGradient(0, y0 * k, 0, y1 * k); h.addColorStop(0, hotCol(0, 0.65 * shadeF)); h.addColorStop(0.45, hotCol(0.6, 0.18 * shadeF)); h.addColorStop(1, hotCol(1, 0)); ctx.fillStyle = h; path(); ctx.fill(); }
    ctx.save(); path(); ctx.clip(); ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = lw(k, 0.4); for (let x = x0 - 8; x > x1; x -= 8) { ctx.beginPath(); ctx.moveTo(x * k, y0 * k); ctx.lineTo(x * k, y1 * k); ctx.stroke(); } ctx.restore();
    ctx.strokeStyle = isFront ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.55)'; ctx.lineWidth = lw(k, 1); ctx.beginPath(); ctx.moveTo((x0 - 14) * k, y1 * k); ctx.lineTo((x1 + 14) * k, y1 * k); ctx.stroke();   // the tip edge
    ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.8); path(); ctx.stroke();
    if (isFront) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect((x1 + 14) * k, (y1 + s * 1) * k, (x0 - x1 - 28) * k, s * 3 * k); }      // its shadow on the blade behind
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect(x1 * k, (y0 - 1) * k, (x0 - x1) * k, 2 * k);
  }
}
export const MIRROR_RADS = RADS;

// ---------------------------------------------------------------- 4 · ION WALL: a grid of big gridded-ion thrusters
function ion(ctx, k, t, fire) {
  // propellant spheres and power-processing cabinets behind the wall, then the 180 m thrust wall itself
  for (const y of [-28, 0, 28]) sphere(ctx, -324, y, 8, mix(C.silver, C.bone, 0.3), k);
  for (let j = 0; j < 8; j++) { const y = -84 + j * 21; block(ctx, -338, y, 8, 16, j % 2 ? C.steelD : shade(C.steelD, 0.85), k); if (detail(k) > 0.12) { ctx.fillStyle = 'rgba(120,230,150,0.85)'; ctx.fillRect(-336 * k, (y + 2) * k, 0.8 * k, 0.6 * k); } }
  truss(ctx, -316, -30, -338, -84, 2, k, C.steelD); truss(ctx, -316, 30, -338, 84, 2, k, C.steelD);
  ctx.fillStyle = rgba(shade(C.graphite, 1.1)); ctx.fillRect(-346 * k, -92 * k, 8 * k, 184 * k);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = lw(k, 0.4); ctx.beginPath(); for (let y = -92; y < 92; y += 8) { ctx.moveTo(-346 * k, y * k); ctx.lineTo(-338 * k, (y + 8) * k); } ctx.stroke();
  stencil(ctx, 'ION WALL · 180 M · 96 THRUSTERS', -342, 0, k, 2.4, [200, 200, 200], 0.65, 'center', true);
  // three staggered columns of thruster heads: each a short drum with a dark grid face and a blue beam
  const rows = 15;
  for (let c = 2; c >= 0; c--) for (let r = 0; r < rows; r++) {
    const y = -84 + r * 12 + (c % 2) * 6; if (Math.abs(y) > 86) continue;
    const x = -346 - c * 3, sc = 1 - c * 0.12, th = fire ? 0.55 + 0.45 * Math.max(0, Math.sin(t * 1.4 - r * 0.45 + c)) : 0;
    if (fire) { const L = 90 + 50 * th, g = ctx.createLinearGradient((x - 6) * k, 0, (x - 6 - L) * k, 0); g.addColorStop(0, `rgba(120,190,255,${0.35 * th * sc})`); g.addColorStop(1, 'rgba(100,170,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo((x - 6) * k, (y - 4 * sc) * k); ctx.lineTo((x - 6 - L) * k, (y - 7 * sc) * k); ctx.lineTo((x - 6 - L) * k, (y + 7 * sc) * k); ctx.lineTo((x - 6) * k, (y + 4 * sc) * k); ctx.fill(); }
    cylH(ctx, x - 6, y, 6, 9 * sc, shade(C.steelD, sc), k, { seg: 1 });
    ctx.fillStyle = '#141619'; ctx.beginPath(); ctx.ellipse((x - 6) * k, y * k, 1.2 * sc * k, 4.2 * sc * k, 0, 0, Math.PI * 2); ctx.fill();
    if (fire) { ctx.strokeStyle = `rgba(150,210,255,${0.5 + 0.4 * th})`; ctx.lineWidth = lw(k, 0.5); ctx.beginPath(); ctx.ellipse((x - 6) * k, y * k, 1.2 * sc * k, 4.2 * sc * k, 0, 0, Math.PI * 2); ctx.stroke(); }
    if (fire && hash(r * 7 + c + Math.floor(t * 3)) > 0.93) glow(ctx, x - 6, y + 4.6 * sc, 1.6, 0.8, k, [255, 255, 240], [170, 210, 255]);   // a neutraliser spark
  }
  // the reactor's huge radiators fanned above and below the wall
  for (const s of [-1, 1]) { rad(ctx, -410, s < 0 ? -156 : 96, 64, 60, k, fire, s < 0 ? 'bottom' : 'top'); truss(ctx, -346, s * 94, -378, s * 94, 2, k, C.steelD); }
  shieldStack(ctx, k); tug(ctx, -360, -100, k, 0, 2);
}

// ---------------------------------------------------------------- 5 · ANTIMATTER BEAM-CORE: the engine at the end of a long boom
function antimatter(ctx, k, t, fire) {
  const E = -570;
  // the 250 m boom, triangulated, with a cable run and lights
  for (const s of [-1, 1]) truss(ctx, -316, s * 5, E + 20, s * 5, 2.6, k, C.steelD);
  ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.6); ctx.beginPath(); for (let x = -316; x > E + 20; x -= 12) { ctx.moveTo(x * k, -5 * k); ctx.lineTo((x - 6) * k, 5 * k); ctx.lineTo((x - 12) * k, -5 * k); } ctx.stroke();
  for (let x = -330; x > E + 30; x -= 24) navLight(ctx, x, -6, k, 'white', t, x * 0.01);
  // Venture Star-style radiators: huge tapered fins along the boom, glowing dull red-orange as they shed the engine's heat
  for (const s of [-1, 1]) {
    ctx.save(); const x0 = -340, x1 = -520;
    const g = ctx.createLinearGradient(0, s * 6 * k, 0, s * 80 * k); const hot = fire ? 0.6 + 0.15 * Math.sin(t * 0.8) : 0.15;
    g.addColorStop(0, `rgba(255,120,50,${hot})`); g.addColorStop(0.5, `rgba(200,70,30,${hot * 0.8})`); g.addColorStop(1, `rgba(110,40,20,${hot * 0.6})`);
    ctx.fillStyle = rgba(shade(C.radiator, 0.7)); ctx.beginPath(); ctx.moveTo(x0 * k, s * 6 * k); ctx.lineTo((x0 - 30) * k, s * 70 * k); ctx.lineTo((x1 + 30) * k, s * 84 * k); ctx.lineTo(x1 * k, s * 6 * k); ctx.closePath(); ctx.fill();
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = lw(k, 0.4); for (let x = x0 - 10; x > x1; x -= 10) { ctx.beginPath(); ctx.moveTo(x * k, s * 6 * k); ctx.lineTo(x * k, s * (70 + (x0 - x) * 0.08) * k); ctx.stroke(); }
    ctx.restore(); }
  stencil(ctx, 'HEAT REJECTION · 2.4 GW', -430, -40, k, 2.6, [255, 230, 210], 0.55, 'center');
  // the engine end: its own shadow shield, the antimatter traps (red when armed), the annihilation chamber, the nozzle ring
  const S = E + 22;
  ctx.fillStyle = rgba(shade(C.graphite, 1.1)); ctx.beginPath(); ctx.ellipse(S * k, 0, 3 * k, 26 * k, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect((S - 1) * k, -26 * k, lw(k, 0.6), 52 * k);
  for (const [dx, dy] of [[8, -14], [8, 14], [14, -8], [14, 8]]) { sphere(ctx, S - dx + 26, dy, 4, C.bone, k); if (fire && (t * 1.2 + dx) % 2 < 1) glow(ctx, S - dx + 26, dy - 4.2, 2, 0.9, k, [255, 90, 70], [255, 60, 40]); }
  stencil(ctx, 'ANTIMATTER · PENNING TRAPS', S + 18, -22, k, 1.8, [230, 120, 110], 0.8, 'center');
  sphere(ctx, E + 8, 0, 9, C.steelD, k);
  cylH(ctx, E - 6, 0, 6, 40, C.graphite, k, { seg: 1 }); ctx.fillStyle = 'rgba(200,130,70,0.7)'; ctx.fillRect((E - 3.6) * k, -20 * k, 1 * k, 40 * k);
  if (fire) { const g = ctx.createLinearGradient(E * k, 0, (E - 320) * k, 0); g.addColorStop(0, 'rgba(240,250,255,0.95)'); g.addColorStop(0.2, 'rgba(160,210,255,0.5)'); g.addColorStop(1, 'rgba(140,190,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo((E - 6) * k, -2.4 * k); ctx.lineTo((E - 320) * k, -6 * k); ctx.lineTo((E - 320) * k, 6 * k); ctx.lineTo((E - 6) * k, 2.4 * k); ctx.fill(); glow(ctx, E - 4, 0, 12, 0.9, k); }
  stencil(ctx, '250 M BOOM', -440, 9.5, k, 2.2, [200, 200, 200], 0.6, 'center');
  shieldStack(ctx, k); tug(ctx, -460, -96, k, 0, 2);
}

// ---------------------------------------------------------------- 6 · FISSION-FRAGMENT: spinning reactor discs
function fission(ctx, k, t, fire) {
  const CX = -392, R = 44, spin = t * (fire ? 0.5 : 0.05);
  // the core housing the discs' rims pass through, and its frame back to the bay
  for (const s of [-1, 1]) truss(ctx, -316, s * 12, CX + 10, s * 12, 3, k, C.steelD);
  for (const s of [-1, 1]) {
    const cy = s * (R + 4);
    // a 90 m disc of carbon fibre thinly coated in fuel, face-on, turning: sector shading, spokes and a hot arc where its
    // rim has just left the core
    const g = ctx.createRadialGradient(CX * k, cy * k, R * 0.2 * k, CX * k, cy * k, R * k); g.addColorStop(0, '#3a3d43'); g.addColorStop(0.85, '#24262a'); g.addColorStop(1, '#17181b');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(CX * k, cy * k, R * k, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = lw(k, 0.5);
    for (let j = 0; j < 16; j++) { const a = spin * -s + j * Math.PI / 8; ctx.beginPath(); ctx.moveTo((CX + Math.cos(a) * 8) * k, (cy + Math.sin(a) * 8) * k); ctx.lineTo((CX + Math.cos(a) * R) * k, (cy + Math.sin(a) * R) * k); ctx.stroke(); }
    for (const rr of [0.45, 0.75]) { ctx.beginPath(); ctx.arc(CX * k, cy * k, R * rr * k, 0, Math.PI * 2); ctx.stroke(); }
    if (fire) { const a0 = s < 0 ? Math.PI / 2 : -Math.PI / 2, dir = -s;
      for (let q = 0; q < 10; q++) { const a = a0 + dir * q * 0.12; ctx.strokeStyle = `rgba(255,${150 - q * 8},70,${0.75 * (1 - q / 10)})`; ctx.lineWidth = lw(k, 2.2); ctx.beginPath(); ctx.arc(CX * k, cy * k, (R - 1.2) * k, a, a + dir * 0.13, dir < 0); ctx.stroke(); } }
    sphere(ctx, CX, cy, 6, C.steelD, k); ctx.fillStyle = rgba(C.hazard); ctx.fillRect((CX - 1) * k, (cy - 1) * k, 2 * k, 2 * k);                       // the disc's hub bearing
    ctx.fillStyle = rgba(C.hazard); for (let j = 0; j < 4; j++) { const a = spin * -s + j * Math.PI / 2; ctx.fillRect((CX + Math.cos(a) * (R - 3) - 1) * k, (cy + Math.sin(a) * (R - 3) - 1) * k, 2 * k, 2 * k); }   // rim markers, to see it turn
  }
  // the core: a shielded box the rims run through, its fragment window aft
  block(ctx, CX - 16, -10, 32, 20, C.graphite, k); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect((CX - 16) * k, -10 * k, 32 * k, lw(k, 0.8));
  stencil(ctx, 'REACTOR CORE', CX, 0.8, k, 2.2, [210, 210, 210], 0.7, 'center');
  // the magnetic bottle: coil rings aft of the core funnelling the fragments into a beam
  for (let j = 0; j < 7; j++) { const x = CX - 22 - j * 12, ry = 16 - j * 0.9; ctx.fillStyle = rgba(C.graphite); ctx.beginPath(); ctx.ellipse(x * k, 0, 1.8 * k, ry * k, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(200,130,70,0.7)'; ctx.fillRect((x - 0.4) * k, -ry * k, 0.8 * k, 2 * ry * k); }
  for (const s of [-1, 1]) pipe(ctx, CX - 20, s * 15, CX - 96, s * 10, k, 1, C.steelD);
  if (fire) { const x0 = CX - 16; const g = ctx.createLinearGradient(x0 * k, 0, (x0 - 300) * k, 0); g.addColorStop(0, 'rgba(255,240,200,0.9)'); g.addColorStop(0.3, 'rgba(255,210,150,0.4)'); g.addColorStop(1, 'rgba(255,200,140,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0 * k, -8 * k); ctx.lineTo((x0 - 100) * k, -3 * k); ctx.lineTo((x0 - 300) * k, -5 * k); ctx.lineTo((x0 - 300) * k, 5 * k); ctx.lineTo((x0 - 100) * k, 3 * k); ctx.lineTo(x0 * k, 8 * k); ctx.fill(); }
  for (const s of [-1, 1]) { rad(ctx, -536, s < 0 ? -84 : 12, 30, 72, k, fire, s < 0 ? 'bottom' : 'top'); pipe(ctx, CX - 16, s * 10, -506, s * 12, k, 1.2, C.steelD); }
  stencil(ctx, 'FISSION FRAGMENT · 90 M DISCS', CX, -100, k, 2.4, [210, 210, 210], 0.6, 'center');
  shieldStack(ctx, k); tug(ctx, -470, -60, k, 0, 2);
}

export const ENGINES = {
  orion: { name: 'Orion pulse', blurb: 'nuclear pulse units detonated behind a 150 m pusher plate on two stages of shock absorbers', draw: orion },
  torch: { name: 'Torch cluster', blurb: 'six gimballed fusion torches on a 150 m thrust ring, flames with shock diamonds', draw: torch },
  mirror: { name: 'Magnetic mirror', blurb: 'a 220 m tandem-mirror fusion reactor ending in a magnetic nozzle', draw: mirror },
  ion: { name: 'Ion wall', blurb: 'a 180 m wall of 96 ion thrusters with long blue beams, power units and big radiators', draw: ion },
  antimatter: { name: 'Antimatter beam-core', blurb: 'the engine at the end of a 250 m boom behind its own shield; huge glowing radiators', draw: antimatter },
  fission: { name: 'Fission fragment', blurb: 'two 90 m reactor discs spinning through the core, fragments funnelled into a beam', draw: fission },
};

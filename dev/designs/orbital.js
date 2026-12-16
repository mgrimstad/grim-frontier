// Proposed: the two orbital colonies.
//
// JOVUS REFINERY — heavy industry in a radiation belt. References: Tycho Station (The Expanse), the gas-mining rigs of
// Outland/Alien-era industrial design, real cryogenic distillation plants. Signature elements: a magnetic shield torus
// round the crew drum (Jovus' radiation would kill an unshielded crew), skimmer lifting-bodies hanging in cradles under
// the spine (they dive into the clouds and come back full), a cluster of distillation columns, sage-banded He-3
// spheres, and big radiator fans on top because refining is hot work. Darker, weathered, working-class palette.
//
// AURELIA SKYHOOK — a tether station over a cloud world. References: rotating skyhook / momentum-exchange tether
// studies, Sunshine (2007) for a sun-hardened hull. Signature elements: a long tether hanging into the cloud tops with
// a scoop "kite" at its tip, a counterweight cluster up-tether, a gold sunshade on the sunward side (Aurelia sits close
// to the sun), climbers riding the tether, the hub drum at the balance point.
import { ringSpokesNear, C, rgba, mix, shade, lw, detail, cylH, cylV, sphere, truss, radiator, solarWing, dish, port, rcs, navLight, windows, stencil, stripe, foil, ring, cable, block, pipe, greeble, hash, night } from '../kit.js';

// ---------------------------------------------------------------- Jovus refinery (spine along x, Jovus below, +y)
// mods: ['hub', 'skimmer', 'hab', 'lab', 'depot', ...] in build order
export function jovusExtent(mods) { const n = mods.length; return { left: -34, right: 26 + Math.max(0, n - 1) * 26, top: -46, bottom: 30 }; }
export function drawJovus2(ctx, mods, k, t) {
  const n = mods.length, xR = 22 + Math.max(0, n - 1) * 26;
  // the spine: a heavy box truss with a service tunnel; length grows with the modules
  truss(ctx, -26, 0, xR + 4, 0, 4.5, k, shade(C.steel, 0.85));
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-26 * k, -0.7 * k, (xR + 30) * k, lw(k, 1.4));
  // the processing block: the refinery proper, a framed industrial box over the middle of the spine, always present
  { const bx = xR * 0.5 - 14, bw = 28;
    block(ctx, bx, -15, bw, 12, shade(C.graphite, 1.1), k);
    if (detail(k) > 0.05) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 1; i < 7; i++) ctx.fillRect((bx + i * 4) * k, -15 * k, lw(k, 0.15), 12 * k);
      ctx.fillStyle = rgba(C.hazard, 0.75); ctx.fillRect(bx * k, -4.4 * k, bw * k, lw(k, 0.35)); }
    for (const [dx, h, d] of [[5, 24, 3.4], [10, 31, 4.4], [15, 21, 3]]) cylV(ctx, bx + dx, -15, d, h, mix(C.steel, C.bone, 0.45), k, { seg: 4.5, dome: 0.4 });
    for (let y = -21; y > -42; y -= 7) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((bx + 2) * k, y * k, 16 * k, lw(k, 0.45)); }
    pipe(ctx, bx + 20, -9, bx + 26, -9, k, 0.6, C.steel); pipe(ctx, bx + 22, -15, bx + 22, -22, k, 0.6, C.steel);
    cylH(ctx, bx + 19, -24, 8, 3.2, C.steelD, k, { end: 'both' });       // cryo-cooler
    stencil(ctx, 'FRACTIONATION', bx + bw / 2, -9.5, k, 1.6, [200, 196, 186], 0.6, 'center'); }
  // the heat sink at the far end: two splayed radiator fans, warm at the roots
  for (const [dx, lean] of [[-5, -0.22], [5, 0.22]]) {
    ctx.save(); ctx.translate((xR + dx - 6) * k, -3 * k); ctx.rotate(lean);
    const g = ctx.createLinearGradient(0, 0, 0, -30 * k); g.addColorStop(0, rgba(mix(C.radiator, [140, 96, 80], 0.35))); g.addColorStop(0.3, rgba(shade(C.radiator, 0.92))); g.addColorStop(1, rgba(C.radiator));
    ctx.fillStyle = g; ctx.fillRect(-4 * k, -30 * k, 8 * k, 30 * k);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(1 * k, -30 * k, 3 * k, 30 * k);
    ctx.fillStyle = rgba(C.graphite); for (let q = 1; q < 4; q++) ctx.fillRect(-4 * k, -q * 7.5 * k, 8 * k, lw(k, 0.4));
    ctx.restore();
  }
  // modules, left to right
  let x = 0;
  mods.forEach((m, i) => { JMOD[m] ? JMOD[m](ctx, x, k, t, i) : JMOD.hab(ctx, x, k, t, i); x += 26; });
  // nav lights at the ends
  navLight(ctx, -30, 0, k, 'red', t, 0); navLight(ctx, xR + 6, 0, k, 'green', t, 1); navLight(ctx, xR / 2, -2, k, 'strobe', t, 0.3);
  stencil(ctx, 'JOVUS REFINERY · GF-04', xR / 2, 5.5, k, 2.2, [200, 196, 186], 0.7, 'center');
}
const JMOD = {
  // the crew drum inside its magnetic shield torus, the docking face at the left end
  hub(ctx, x, k, t) {
    port(ctx, x - 26, 0, k, Math.PI, 3);
    cylH(ctx, x - 22, 0, 26, 13, mix(C.graphite, C.bone, 0.35), k, { seg: 3.2, stringers: true, end: 'left' });
    // armoured plating: a grid of slightly differing tiles
    if (detail(k) > 0.05) for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) { if (hash(i * 5 + j) < 0.5) continue; ctx.fillStyle = `rgba(0,0,0,${0.05 + hash(i + j * 3) * 0.08})`; ctx.fillRect((x - 22 + i * 3.25) * k, (-6.5 + j * 4.33) * k, 3.25 * k, 4.33 * k); }
    windows(ctx, x - 19, -2.2, 6, 2.6, k, 0.9, 0.6, 4);
    stripe(ctx, x - 22, 3.6, 26, 0.5, k);
    // the shield torus: a superconducting coil ring, edge-on, with its cryostat collar
    ring(ctx, x - 9, 0, 4.5, 21, 3.2, k, shade(C.steel, 1.05), false, t, 6, 0, 2);
    ringSpokesNear(ctx, x - 9, 0, 4.5, 21, 3.2, k, shade(C.steel, 1.05), 6, 0, 2); ring(ctx, x - 9, 0, 4.5, 21, 3.2, k, shade(C.steel, 1.05), true, t, 0);
    for (const s of [-1, 1]) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 10.5) * k, s * 21 * k - 1.5 * k, 3 * k, 3 * k); }
    stencil(ctx, 'RAD SHIELD', x - 9, -24.5, k, 1.6, [190, 190, 186], 0.6, 'center');
    dish(ctx, x - 2, -12, 3.2, k, -0.5); pipe(ctx, x - 2, -6.5, x - 2, -9, k, 0.4);
  },
  // a skimmer docked in its cradle under the spine: a scorched lifting body with an intake mouth
  skimmer(ctx, x, k, t, i) {
    const y = 15, L = 24;
    truss(ctx, x - 4, 2.5, x - 4, y - 4, 2, k, C.steelD); truss(ctx, x + 6, 2.5, x + 6, y - 4, 2, k, C.steelD);
    ctx.save(); ctx.translate(x * k, y * k);
    // upper hull, bone; lower hull, a heat shield blackened and streaked from the dives
    ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.moveTo(-L / 2 * k, 0); ctx.quadraticCurveTo(-L * 0.2 * k, -3.6 * k, L / 2 * k, -1.2 * k); ctx.lineTo(L / 2 * k, 0.6 * k); ctx.closePath(); ctx.fill();
    const g = ctx.createLinearGradient(0, 0, 0, 3.6 * k); g.addColorStop(0, '#3a3836'); g.addColorStop(1, '#171615');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-L / 2 * k, 0); ctx.lineTo(L / 2 * k, 0.6 * k); ctx.quadraticCurveTo(L * 0.1 * k, 3.6 * k, -L / 2 * k, 1.2 * k); ctx.closePath(); ctx.fill();
    if (detail(k) > 0.05) { ctx.strokeStyle = 'rgba(120,100,80,0.35)'; ctx.lineWidth = lw(k, 0.08); for (let q = 0; q < 6; q++) { ctx.beginPath(); ctx.moveTo((-L / 2 + q * 3) * k, (1.0 + q * 0.2) * k); ctx.lineTo((-L / 2 + q * 3 + 4) * k, (1.4 + q * 0.25) * k); ctx.stroke(); } }
    ctx.fillStyle = '#0b0c0d'; ctx.fillRect(-L / 2 * k, -0.6 * k, 1.4 * k, 1.6 * k);                          // the intake mouth
    ctx.fillStyle = rgba(C.he3, 0.9); ctx.fillRect(-2 * k, -1.9 * k, 7 * k, lw(k, 0.35));                     // He-3 cargo band
    ctx.fillStyle = rgba(C.glass); ctx.fillRect((L / 2 - 4) * k, -1.6 * k, 2 * k, 0.7 * k);
    for (const ex of [L / 2]) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect(ex * k, -0.9 * k, 1.2 * k, 1.8 * k); }
    stencil(ctx, `SK-${i}`, 2, -0.6, k, 1.1, [60, 60, 60], 0.8, 'center');
    ctx.restore();
  },
  // a habitat drum, standing proud of the spine, with its own small shield collar
  hab(ctx, x, k, t, i) {
    cylV(ctx, x, -2.5, 9, 13, mix(C.graphite, C.bone, 0.45), k, { seg: 3.2, dome: 0.35 });
    windows(ctx, x - 3.2, -12, 4, 1.7, k, 0.8, 0.6, 9 + i);
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 5.2) * k, -9 * k, 10.4 * k, 1.2 * k);
    stripe(ctx, x - 4.5, -4.5, 9, 0.4, k);
    navLight(ctx, x, -16.5, k, 'strobe', t, i * 0.4);
  },
  // the lab: a sensor boom aimed down at Jovus, a cloud-sounding laser and magnetometers on a long arm
  lab(ctx, x, k, t) {
    cylH(ctx, x - 10, -6, 20, 7, C.bone, k, { seg: 4, end: 'both' });
    pipe(ctx, x - 6, -2.5, x - 6, 0, k, 0.8); pipe(ctx, x + 6, -2.5, x + 6, 0, k, 0.8);
    windows(ctx, x - 7, -7.2, 4, 2.4, k, 0.8, 0.5, 2);
    ctx.fillStyle = rgba(C.sci, 0.9); ctx.fillRect((x - 10) * k, (-3.4) * k, 20 * k, lw(k, 0.35));
    truss(ctx, x + 2, 2, x + 14, 24, 1.2, k, C.steel);
    cylH(ctx, x + 12, 24, 5, 2.2, C.graphite, k, { end: 'right' });
    ctx.fillStyle = rgba(C.glass); ctx.beginPath(); ctx.ellipse((x + 17) * k, 24 * k, 0.5 * k, 1 * k, 0, 0, Math.PI * 2); ctx.fill();
    dish(ctx, x - 4, -12.5, 2.4, k, 1.0);
  },
  // the propellant depot: amber-banded tanks in a frame, a tanker berth
  depot(ctx, x, k, t, i) {
    // under the spine, out of the way of the processing block: three amber-banded tanks in a cradle, a tanker port
    for (const [dx, dy] of [[-6.5, 9], [6.5, 9], [0, 18.5]]) { pipe(ctx, x + dx, 2.5, x + dx, dy, k, 0.5, C.steelD); sphere(ctx, x + dx, dy, 5, mix(C.silver, C.bone, 0.3), k); ctx.fillStyle = rgba(C.fuel, 0.85); ctx.fillRect((x + dx - 5) * k, (dy - 0.4) * k, 10 * k, lw(k, 0.8)); }
    ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.5); ctx.strokeRect((x - 12) * k, 3 * k, 24 * k, 21.5 * k);
    port(ctx, x + 12, 13, k, 0, 2.4);
  },
  // more processing: the distillation column cluster and cryo-coolers (used for extra skimmer/processing growth)
  column(ctx, x, k, t) {
    for (const [dx, h, d] of [[-5, 30, 4], [0, 38, 5], [5, 26, 3.6]]) { cylV(ctx, x + dx, -2.5, d, h, mix(C.steel, C.bone, 0.4), k, { seg: 5, dome: 0.4 }); }
    for (let y = -10; y > -34; y -= 8) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 8) * k, y * k, 16 * k, lw(k, 0.5)); }
  },
};
// any skimmer beyond the first also gets a distillation tower on top (the refinery grows taller with its output)
const baseSkimmer = JMOD.skimmer;
JMOD.skimmer = (ctx, x, k, t, i) => baseSkimmer(ctx, x, k, t, i);

// ---------------------------------------------------------------- Aurelia skyhook (vertical: sky up, Aurelia down)
// mods: ['hub', 'skimmer', 'hab', 'lab', 'depot', ...]
export function skyhookExtent(mods) { return { left: -40, right: 40, top: -150, bottom: 160 }; }
export function drawSkyhook2(ctx, mods, k, t, o = {}) {
  const nScoop = mods.filter(m => m === 'skimmer').length, nHab = mods.filter(m => m === 'hab').length, lab = mods.includes('lab'), depot = mods.includes('depot');
  const tip = o.tether ?? 150;                                     // how far the lower tether reaches (the full one runs to the clouds)
  // the tether: a braided band, up to the counterweight and down to the scoop, with climbers riding it
  const sway = Math.sin(t * 0.2) * 3;
  ctx.strokeStyle = rgba([168, 162, 150]); ctx.lineWidth = Math.max(1.4, 1.1 * k);
  ctx.beginPath(); ctx.moveTo(0, -12 * k); ctx.lineTo(0, -128 * k); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 12 * k); ctx.quadraticCurveTo(sway * 0.5 * k, tip * 0.5 * k, sway * k, tip * k); ctx.stroke();
  if (detail(k) > 0.05) { ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = Math.max(0.5, 0.2 * k); ctx.setLineDash([lw(k, 2), lw(k, 3)]); ctx.beginPath(); ctx.moveTo(0, 12 * k); ctx.quadraticCurveTo(sway * 0.5 * k, tip * 0.5 * k, sway * k, tip * k); ctx.stroke(); ctx.setLineDash([]); }
  for (let i = 0; i < 2; i++) {
    const u = (t * 0.02 + i * 0.5) % 1, y = 20 + u * (tip - 40), xx = sway * (y / tip) * (y / tip);
    block(ctx, xx - 2.4, y - 3, 4.8, 6, C.bone, k); ctx.fillStyle = rgba(C.glass); ctx.fillRect((xx - 1.4) * k, (y - 2) * k, 2.8 * k, 1.2 * k); ctx.fillStyle = rgba(C.orange); ctx.fillRect((xx - 1.6) * k, (y - 0.3) * k, 3.2 * k, lw(k, 0.3));
  }
  // the counterweight up-tether: spent tanks and regolith ballast in a cage, a light on top
  { const y = -136; ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.5); ctx.strokeRect(-9 * k, (y - 8) * k, 18 * k, 16 * k);
    for (const [dx, dy] of [[-4.5, -3.5], [4.5, -3.5], [-4.5, 4], [4.5, 4]]) sphere(ctx, dx, y + dy, 3.6, mix(C.steel, C.bone, 0.25), k);
    navLight(ctx, 0, y - 10, k, 'strobe', t, 0); stencil(ctx, 'BALLAST', 12, y, k, 1.8, [180, 176, 168], 0.6); }
  // the scoop at the bottom: a kite-like intake with a heat-shield nose, glowing a little where it bites the cloud tops
  { const y = tip, x = sway;
    ctx.save(); ctx.translate(x * k, y * k);
    ctx.fillStyle = rgba(C.graphite); ctx.beginPath(); ctx.moveTo(-10 * k, -3 * k); ctx.lineTo(10 * k, -3 * k); ctx.lineTo(6 * k, 5 * k); ctx.lineTo(-6 * k, 5 * k); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.moveTo(-10 * k, -3 * k); ctx.lineTo(10 * k, -3 * k); ctx.lineTo(8 * k, -1 * k); ctx.lineTo(-8 * k, -1 * k); ctx.closePath(); ctx.fill();
    const hg = ctx.createLinearGradient(0, 3 * k, 0, 6 * k); hg.addColorStop(0, 'rgba(255,140,70,0)'); hg.addColorStop(1, `rgba(255,150,80,${0.5 + Math.sin(t * 3) * 0.1})`);
    ctx.fillStyle = hg; ctx.fillRect(-6 * k, 3 * k, 12 * k, 3 * k);
    ctx.fillStyle = '#0a0a0b'; ctx.fillRect(-5 * k, 0, 10 * k, 1.5 * k);                     // intake slot
    stencil(ctx, 'SCOOP', 0, -2, k, 1.2, [60, 60, 60], 0.8, 'center');
    ctx.restore();
    // extra scoops ride as a second, shorter kite partway up
    for (let i = 1; i < nScoop; i++) { const yy = tip - 34 * i, xx = sway * (yy / tip) * (yy / tip); ctx.fillStyle = rgba(C.graphite); ctx.fillRect((xx - 5) * k, (yy - 1.5) * k, 10 * k, 3 * k); ctx.fillStyle = rgba(C.bone); ctx.fillRect((xx - 5) * k, (yy - 1.5) * k, 10 * k, lw(k, 0.8)); }
  }
  // the gold sunshade on the sunward side of the hub
  ctx.save(); ctx.translate(-26 * k, 0);
  foil(ctx, -2, -20, 3, 40, k, 7, true);
  ctx.restore();
  pipe(ctx, -23, -14, -12, -6, k, 0.5); pipe(ctx, -23, 14, -12, 6, k, 0.5);
  // solar wings on the anti-sun side, radiators edge-on above and below
  solarWing(ctx, 14, -3, 22, 5, k, 1, true); solarWing(ctx, 14, 3, 22, 5, k, 1, true);
  radiator(ctx, -4, -30, 8, 14, k, { root: 'bottom' }); radiator(ctx, -4, 16, 8, 14, k, { root: 'top' });
  // the hub drum at the balance point: tether reels top and bottom, a docking face to the left
  cylV(ctx, 0, 12, 18, 24, mix(C.bone, [230, 214, 180], 0.15), k, { seg: 4 });
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-9 * k, -13.5 * k, 18 * k, 2 * k); ctx.fillRect(-9 * k, 11.5 * k, 18 * k, 2 * k);   // tether reels
  stripe(ctx, -9, 6, 18, 0.5, k);
  windows(ctx, -6.5, -5, 6, 2.3, k, 0.9, 0.6, 3);
  port(ctx, -9, 0, k, Math.PI, 3);
  stencil(ctx, 'AURELIA SKYHOOK', 0, 2, k, 1.6, [70, 66, 60], 0.8, 'center');
  // habitat pods ringed round the hub, a science gondola down-tether, a propellant cluster
  for (let i = 0; i < nHab; i++) { const s = i % 2 ? 1 : -1, yy = -4 + Math.floor(i / 2) * 9; cylH(ctx, s > 0 ? 9 : -17, yy, 8, 6, C.bone, k, { end: s > 0 ? 'right' : 'left' }); windows(ctx, (s > 0 ? 10.5 : -15.5), yy - 1, 3, 1.8, k, 0.7, 0.5, i); }
  if (lab) { const y = 48; block(ctx, -4, y - 3, 8, 6, C.bone, k); ctx.fillStyle = rgba(C.sci, 0.9); ctx.fillRect(-4 * k, (y + 1.5) * k, 8 * k, lw(k, 0.4)); dish(ctx, 6, y, 2, k, 0.9); stencil(ctx, 'CLOUD LAB', -6, y, k, 1.3, [190, 186, 176], 0.7, 'right'); }
  if (depot) for (const [dx, dy] of [[-5, -21], [5, -21]]) { sphere(ctx, dx, dy, 3.8, mix(C.silver, C.bone, 0.3), k); ctx.fillStyle = rgba(C.fuel, 0.85); ctx.fillRect((dx - 3.8) * k, (dy - 0.3) * k, 7.6 * k, lw(k, 0.6)); }
  navLight(ctx, -9.5, -12, k, 'red', t, 0); navLight(ctx, 9.5, -12, k, 'green', t, 1);
}

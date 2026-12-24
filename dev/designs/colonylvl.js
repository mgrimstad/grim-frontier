// Proposal: colony buildings that grow in place. Each kind of module is one building; sending another of that kind
// upgrades it a level (1..5) instead of adding a new building down the line, and every level is a big visual step.
// Units: metres, x centred on the building, ground at y = 0, up is negative.
import { C, rgba, shade, mix, hash, lw, detail, night, time, cylH, cylV, sphere, block, truss, pipe, navLight, stencil, stripe, solarArray } from '../kit.js';

const lit = () => night() > 0.3;
const WARM = a => `rgba(255,212,150,${a})`;
// ---- shared pieces
function shadow(ctx, x0, x1, k) { const g = ctx.createLinearGradient(0, 0, 0, 0.8 * k); g.addColorStop(0, 'rgba(0,0,0,0.4)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect((x0 - 1) * k, 0, (x1 - x0 + 2) * k, 0.8 * k); }
// a regolith berm heaped against a structure for shielding
function berm(ctx, x0, x1, h, k) {
  const g = ctx.createLinearGradient(0, -h * k, 0, 0); g.addColorStop(0, rgba([150, 148, 142])); g.addColorStop(1, rgba([96, 95, 92]));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo((x0 - h * 1.2) * k, 0); ctx.quadraticCurveTo(x0 * k, -h * 1.1 * k, (x0 + h * 0.6) * k, -h * k); ctx.lineTo((x1 - h * 0.6) * k, -h * k); ctx.quadraticCurveTo(x1 * k, -h * 1.1 * k, (x1 + h * 1.2) * k, 0); ctx.closePath(); ctx.fill();
  if (detail(k) > 0.2) for (let i = 0; i < (x1 - x0) * 1.5; i++) { const x = x0 + hash(i * 7 + x0 | 0) * (x1 - x0), y = -hash(i * 13) * h * 0.9; ctx.fillStyle = `rgba(0,0,0,${0.08 + hash(i) * 0.1})`; ctx.fillRect(x * k, y * k, 0.4 * k, 0.25 * k); }
}
// a box building: shaded walls, a lit roof edge, panel seams, a row of windows, an optional door
function shed(ctx, x, y, w, h, col, k, o = {}) {
  const g = ctx.createLinearGradient(x * k, 0, (x + w) * k, 0); g.addColorStop(0, rgba(shade(col, 1.06))); g.addColorStop(1, rgba(shade(col, 0.74)));
  ctx.fillStyle = g; ctx.fillRect(x * k, (y - h) * k, w * k, h * k);
  ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(x * k, (y - h) * k, w * k, lw(k, 0.12));
  ctx.fillStyle = 'rgba(0,0,0,0.14)'; for (let q = x + (o.seam || 2); q < x + w - 0.2; q += (o.seam || 2)) ctx.fillRect(q * k, (y - h) * k, lw(k, 0.06), h * k);
  if (o.win) { const n = Math.max(1, Math.floor((w - 1) / 1.6)); for (let i = 0; i < n; i++) { ctx.fillStyle = lit() && hash(i * 3 + (x | 0)) < 0.8 ? WARM(0.9) : rgba(C.glass); ctx.fillRect((x + 0.7 + i * (w - 1.4) / n) * k, (y - h + o.win) * k, 0.7 * k, 0.5 * k); } }
  if (o.door) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x + o.door) * k, (y - 2.2) * k, 1.6 * k, 2.2 * k); ctx.fillStyle = rgba(C.hazard); ctx.fillRect((x + o.door) * k, (y - 2.4) * k, 1.6 * k, 0.2 * k); }
  if (o.hazard) { ctx.save(); ctx.beginPath(); ctx.rect(x * k, (y - 0.5) * k, w * k, 0.5 * k); ctx.clip(); ctx.fillStyle = rgba(C.hazard); ctx.fillRect(x * k, (y - 0.5) * k, w * k, 0.5 * k); ctx.fillStyle = rgba(C.carbon); for (let q = x; q < x + w; q += 1) { ctx.beginPath(); ctx.moveTo(q * k, y * k); ctx.lineTo((q + 0.5) * k, y * k); ctx.lineTo((q + 1) * k, (y - 0.5) * k); ctx.lineTo((q + 0.5) * k, (y - 0.5) * k); ctx.fill(); } ctx.restore(); }
}
// a lamp on a pole that lights the ground at night
function mast(ctx, x, h, k) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 0.08) * k, -h * k, 0.16 * k, h * k); ctx.fillRect((x - 0.4) * k, -h * k, 0.8 * k, 0.25 * k);
  if (lit()) { const g = ctx.createLinearGradient(0, -h * k, 0, 0); g.addColorStop(0, 'rgba(255,232,190,0.35)'); g.addColorStop(1, 'rgba(255,232,190,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo((x - 0.3) * k, -h * k); ctx.lineTo((x + 0.3) * k, -h * k); ctx.lineTo((x + h * 0.5) * k, 0); ctx.lineTo((x - h * 0.5) * k, 0); ctx.fill(); } }
// a conveyor on trestles from (x0, y0) to (x1, y1), with ore on the belt
function conveyor(ctx, x0, y0, x1, y1, k, t) {
  ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.5); ctx.beginPath(); ctx.moveTo(x0 * k, y0 * k); ctx.lineTo(x1 * k, y1 * k); ctx.stroke();
  ctx.strokeStyle = rgba(C.steel); ctx.lineWidth = lw(k, 0.12); ctx.beginPath(); ctx.moveTo(x0 * k, (y0 - 0.35) * k); ctx.lineTo(x1 * k, (y1 - 0.35) * k); ctx.stroke();
  const n = Math.max(1, Math.floor(Math.hypot(x1 - x0, y1 - y0) / 4));
  for (let i = 1; i < n; i++) { const u = i / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u; ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 0.1) * k, y * k, 0.2 * k, -y * k); }
  for (let i = 0; i < n * 3; i++) { const u = ((i / (n * 3)) + t * 0.05) % 1, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u; ctx.fillStyle = rgba([120, 112, 100]); ctx.fillRect((x - 0.2) * k, (y - 0.6) * k, 0.4 * k, 0.3 * k); }
}
function pile(ctx, x, w, h, col, k) { const g = ctx.createLinearGradient(0, -h * k, 0, 0); g.addColorStop(0, rgba(shade(col, 1.1))); g.addColorStop(1, rgba(shade(col, 0.6))); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo((x - w / 2) * k, 0); ctx.quadraticCurveTo(x * k, -h * 1.9 * k, (x + w / 2) * k, 0); ctx.fill(); }
// a lattice headframe with its sheave wheel
function headframe(ctx, x, h, k, t) {
  truss(ctx, x - h * 0.16, 0, x - 0.5, -h, 0.9, k, C.steelD); truss(ctx, x + h * 0.16, 0, x + 0.5, -h, 0.9, k, C.steelD); truss(ctx, x + h * 0.16, 0, x + h * 0.45, -h * 0.35, 0.7, k, C.steelD);
  ctx.strokeStyle = rgba(C.orange); ctx.lineWidth = lw(k, 0.35); ctx.beginPath(); ctx.arc(x * k, (-h - 0.6) * k, 1.4 * k, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = rgba(C.steel); ctx.lineWidth = lw(k, 0.08); const a = t * 1.2; ctx.beginPath(); for (let i = 0; i < 3; i++) { const aa = a + i * Math.PI / 3; ctx.moveTo((x + Math.cos(aa) * 1.4) * k, (-h - 0.6 + Math.sin(aa) * 1.4) * k); ctx.lineTo((x - Math.cos(aa) * 1.4) * k, (-h - 0.6 - Math.sin(aa) * 1.4) * k); } ctx.stroke();
  ctx.strokeStyle = rgba(C.steel, 0.8); ctx.beginPath(); ctx.moveTo((x - 1.4) * k, (-h - 0.6) * k); ctx.lineTo((x - 1.4) * k, -1 * k); ctx.stroke();
  navLight(ctx, x, -h - 2.3, k, 'red', t);
}
// a stack with a slow plume
function stack(ctx, x, h, d, k, t, glow) { cylV(ctx, x, 0, d, h, C.steelD, k); ctx.fillStyle = rgba(C.orange); ctx.fillRect((x - d / 2) * k, (-h + 0.8) * k, d * k, 0.3 * k);
  for (let i = 0; i < 4; i++) { const u = (t * 0.15 + i / 4) % 1; ctx.fillStyle = `rgba(200,196,190,${0.18 * (1 - u)})`; ctx.beginPath(); ctx.arc((x + u * 3) * k, (-h - u * 5) * k, (d * 0.6 + u * 2) * k, 0, Math.PI * 2); ctx.fill(); }
  if (glow && lit()) { ctx.fillStyle = 'rgba(255,140,60,0.5)'; ctx.fillRect((x - d / 2) * k, -h * k, d * k, 0.4 * k); } }
function hauler(ctx, x, k, t, dir = 1) { const xx = x + Math.sin(t * 0.2) * 3 * dir; block(ctx, xx - 2, -1.8, 3, 1.2, C.hazard, k); block(ctx, xx + 1, -2.2, 1.2, 1.6, C.bone, k); for (const wx of [-1.3, 0.2, 1.6]) { ctx.fillStyle = rgba(C.carbon); ctx.beginPath(); ctx.arc((xx + wx) * k, -0.5 * k, 0.5 * k, 0, Math.PI * 2); ctx.fill(); } pile(ctx, xx - 0.5, 2.4, 0.5, [124, 116, 104], k); }
function label(ctx, txt, x, y, k) { stencil(ctx, txt, x, y, k, 0.75, [70, 70, 70], 0.8, 'center'); }

// ---- MINE: a drill rig grows into a pithead, a processing plant, a smelter, and a full mining complex
function mine(ctx, k, t, L) {
  const W = [14, 22, 30, 41, 48][L - 1], x0 = -W / 2, x1 = W / 2; shadow(ctx, x0, x1, k);
  if (L >= 3) { // the pit opening: a dark cut in the ground with a ramp
    ctx.fillStyle = 'rgba(20,20,22,0.85)'; ctx.beginPath(); ctx.ellipse((x0 + 7) * k, 0.2 * k, 6 * k, 1 * k, 0, 0, Math.PI * 2); ctx.fill(); }
  if (L === 1) {
    // a tripod drill rig over a borehole, an ore hopper and a small crusher shed
    truss(ctx, -4.5, 0, -3, -8, 0.5, k, C.steelD); truss(ctx, -1.5, 0, -3, -8, 0.5, k, C.steelD);
    cylV(ctx, -3, -1, 0.4, 6.5, C.steel, k); block(ctx, -3.8, -2, 1.6, 1, C.hazard, k); navLight(ctx, -3, -8.6, k, 'red', t);
    shed(ctx, 0, 0, 6, 3.5, C.bone, k, { door: 3.6, win: 0.8, hazard: true }); pile(ctx, 5.5, 3, 1, [124, 116, 104], k);
    conveyor(ctx, -2.5, -1.2, 0.2, -3.2, k, t); label(ctx, 'MINE 1', 3, -1.2, k);
  } else {
    const hf = [0, 0, 14, 17, 20, 24][L];
    headframe(ctx, x0 + 7, hf, k, t);
    shed(ctx, x0 + 1.5, 0, 9, 4.5, C.bone, k, { door: 1, win: 1, hazard: true });                     // the hoist house
    // the processing plant: grows a level at a time
    const px = x0 + 12, pw = [0, 0, 8, 12, 14, 16][L], ph = [0, 0, 6, 8, 9, 10][L];
    shed(ctx, px, 0, pw, ph, [176, 172, 164], k, { win: 1.2, door: pw - 2.4, seam: 2.2 });
    shed(ctx, px + pw * 0.2, -ph, pw * 0.5, 2.4, C.graphite, k, { seam: 1.4 });
    conveyor(ctx, x0 + 8, -hf * 0.45, px + 1, -ph - 1, k, t);
    const nb = L - 2; for (let i = 0; i < nb; i++) cylV(ctx, px + pw + 2.2 + i * 2.6, 0, 2.2, 7 + (i % 2), [176, 172, 164], k);              // ore bins
    pile(ctx, px + pw + 1.4, 3.6, L >= 4 ? 1.6 : 1.2, [124, 116, 104], k);
    if (L >= 4) { // the smelter: a dark furnace hall with glowing doors and stacks
      const sx = px + pw + 1.2 + nb * 2.6 + 0.8; shed(ctx, sx, 0, 9, 7, C.graphite, k, { seam: 1.8 });
      for (let i = 0; i < 3; i++) { ctx.fillStyle = `rgba(255,${120 + hash(i) * 40},50,${0.7 + 0.3 * Math.sin(t * 3 + i)})`; ctx.fillRect((sx + 1 + i * 2.6) * k, -2 * k, 1.4 * k, 1.6 * k); }
      stack(ctx, sx + 2, 13, 1.2, k, t, true); if (L >= 5) stack(ctx, sx + 6, 16, 1.4, k, t + 2, true);
      label(ctx, 'SMELTER', sx + 4.5, -5, k);
    }
    if (L >= 5) { headframe(ctx, px + 4, 15, k, t + 1); hauler(ctx, x1 - 4, k, t); }
    if (L >= 3) hauler(ctx, x0 + 13, k, t + 3, -1);
    mast(ctx, x0 + 0.5, 6, k); mast(ctx, x1 - 0.5, 6, k);
    label(ctx, `MINE ${L}`, x0 + 6, -2.4, k);
  }
  return W;
}
// ---- HE-3: a regolith harvester grows into a kiln, gas columns, cryo spheres and a refinery
function he3(ctx, k, t, L) {
  const W = [14, 20, 28, 40, 49][L - 1], x0 = -W / 2, x1 = W / 2; shadow(ctx, x0, x1, k);
  // the harvester crawling the plain, always there
  { const hx = x0 + 2 + (Math.sin(t * 0.15) * 0.5 + 0.5) * 3; block(ctx, hx - 2, -2.4, 4, 1.6, C.bone, k); ctx.fillStyle = rgba(C.carbon); ctx.fillRect((hx - 2.2) * k, -0.9 * k, 4.4 * k, 0.9 * k);
    for (let i = 0; i < 5; i++) { ctx.fillStyle = rgba(C.steel); ctx.beginPath(); ctx.arc((hx - 1.8 + i * 0.9) * k, -0.45 * k, 0.3 * k, 0, Math.PI * 2); ctx.fill(); }
    truss(ctx, hx + 2, -1.8, hx + 4, -0.3, 0.4, k, C.steelD); ctx.fillStyle = 'rgba(150,148,142,0.4)'; ctx.beginPath(); ctx.arc((hx + 4.2) * k, -0.4 * k, 0.9 * k, 0, Math.PI * 2); ctx.fill(); }
  const bx = x0 + 7;
  shed(ctx, bx, 0, 6, 4, C.bone, k, { win: 0.9, door: 0.6, hazard: true }); label(ctx, `HE-3 ${L}`, bx + 3, -2.6, k);
  if (L >= 2) { // the rotary kiln: a long tilted drum that bakes the gas out of the regolith
    ctx.save(); ctx.translate((bx + 7) * k, -3 * k); ctx.rotate(-0.08); cylH(ctx, 0, 0, 9, 2.6, C.steel, k, { seg: 1.6 }); ctx.restore();
    for (const q of [8, 12]) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((bx + q) * k, -3 * k, 0.4 * k, 3 * k); }
    if (lit()) { ctx.fillStyle = 'rgba(255,150,70,0.6)'; ctx.fillRect((bx + 6.6) * k, -3.6 * k, 0.5 * k, 1.2 * k); }
  }
  const cx = bx + 18, ncol = L >= 5 ? 3 : L >= 4 ? 2 : 1;
  if (L >= 3) { // separation columns
    for (let i = 0; i < ncol; i++) { const h = 12 + i * 2; cylV(ctx, cx + i * 3, 0, 1.8, h, C.bone, k); for (let y = 2; y < h; y += 2.4) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((cx + i * 3 - 1.1) * k, -y * k, 2.2 * k, 0.25 * k); } navLight(ctx, cx + i * 3, -h - 0.4, k, 'red', t + i); }
    pipe(ctx, bx + 6, -2, cx, -3, k, 0.3, C.steelD);
  }
  if (L >= 4) { // cryo spheres for the gas
    const sx = cx + 3 * (ncol - 1) + 4.4; for (let i = 0; i < (L >= 5 ? 3 : 2); i++) { const r = 2.4; ctx.fillStyle = rgba(C.steelD); for (const d of [-1.4, 1.4]) ctx.fillRect((sx + i * 5.4 + d - 0.15) * k, -2.6 * k, 0.3 * k, 2.6 * k); sphere(ctx, sx + i * 5.4, -2.6 - r, r, C.he3, k); }
    pipe(ctx, cx + 2, -4, sx, -5, k, 0.25, C.steelD);
  }
  if (L >= 5) { // radiator wings to dump the kilns' heat
    for (let i = 0; i < 2; i++) { const rx = bx + 2 + i * 3.4; ctx.fillStyle = rgba(C.radiator); ctx.fillRect(rx * k, -11 * k, 2.6 * k, 6 * k); ctx.fillStyle = 'rgba(0,0,0,0.15)'; for (let y = -10.4; y < -5; y += 0.9) ctx.fillRect(rx * k, y * k, 2.6 * k, lw(k, 0.08)); ctx.fillStyle = rgba(C.steelD); ctx.fillRect((rx + 1.2) * k, -5 * k, 0.2 * k, 1 * k); }
    hauler(ctx, x1 - 3, k, t + 5);
  }
  mast(ctx, x1 - 0.5, 6, k);
  return W;
}
// ---- ICE: a borehole rig grows into an electrolysis plant and a propellant farm
function ice(ctx, k, t, L) {
  const W = [12, 18, 26, 34, 42][L - 1], x0 = -W / 2, x1 = W / 2; shadow(ctx, x0, x1, k);
  // the heated borehole into the shadowed crater: a derrick with a steam plume
  truss(ctx, x0 + 1, 0, x0 + 2.5, -9, 0.5, k, C.steelD); truss(ctx, x0 + 4, 0, x0 + 2.5, -9, 0.5, k, C.steelD); navLight(ctx, x0 + 2.5, -9.5, k, 'red', t);
  for (let i = 0; i < 3; i++) { const u = (t * 0.2 + i / 3) % 1; ctx.fillStyle = `rgba(230,236,240,${0.25 * (1 - u)})`; ctx.beginPath(); ctx.arc((x0 + 2.5 + u * 1.5) * k, (-1 - u * 6) * k, (0.4 + u * 1.4) * k, 0, Math.PI * 2); ctx.fill(); }
  const tx = x0 + 6;
  cylV(ctx, tx + 1.2, 0, 2.4, 4, C.bone, k); label(ctx, `ICE ${L}`, tx + 1.2, -2, k);
  if (L >= 2) { shed(ctx, tx + 3.4, 0, 7, 5, C.bone, k, { win: 1, door: 4.8, hazard: true }); label(ctx, 'ELECTROLYSIS', tx + 6.9, -3, k); pipe(ctx, x0 + 3, -1, tx + 3.4, -2, k, 0.25, C.he3); }
  if (L >= 3) { // horizontal propellant tanks on saddles: oxygen white, hydrogen orange-banded
    const hx = tx + 12; for (let i = 0; i < (L >= 4 ? 3 : 2); i++) { const y = -1.4 - i * 2.8; ctx.fillStyle = rgba(C.steelD); for (const q of [1, 7]) ctx.fillRect((hx + q) * k, y * k, 0.3 * k, -y * k); cylH(ctx, hx, y - 1.2, 8, 2.4, i % 2 ? C.fuel : C.bone, k, { seg: 2 }); }
    pipe(ctx, tx + 10.4, -3, hx, -3, k, 0.25, C.steelD);
  }
  if (L >= 4) { // tall vertical tanks and a pipe rack
    const vx = tx + 22; for (let i = 0; i < (L >= 5 ? 3 : 2); i++) { cylV(ctx, vx + i * 3.4, 0, 2.8, 11 + (i % 2) * 2, i % 2 ? C.fuel : C.bone, k); stripe(ctx, vx + i * 3.4 - 1.4, -8, 2.8, 0.4, k); }
    truss(ctx, tx + 12, -8, vx, -8, 0.6, k, C.steelD);
  }
  if (L >= 5) { // radiators and a loading arm for the fuel depot
    for (let i = 0; i < 3; i++) { const rx = tx + 3.6 + i * 2.4; ctx.fillStyle = rgba(C.radiator); ctx.fillRect(rx * k, -12 * k, 2 * k, 6.5 * k); ctx.fillStyle = 'rgba(0,0,0,0.15)'; for (let y = -11.4; y < -5.5; y += 0.8) ctx.fillRect(rx * k, y * k, 2 * k, lw(k, 0.08)); }
    truss(ctx, x1 - 4, 0, x1 - 4, -9, 0.6, k, C.steelD); truss(ctx, x1 - 4, -9, x1 - 0.5, -9, 0.4, k, C.steelD);
  }
  mast(ctx, x1 - 0.5, 6, k);
  return W;
}
// ---- HABITAT: one buried can grows into a joined row, a dome, a two-storey block, and a domed township with a tower
// a habitat can: pressurised cylinder, ring frames, a window band with lit frames, an orange line, handrails, a hatch
function habCan(ctx, x, w, k, t, seed) {
  cylH(ctx, x, -1.9, w, 3.8, C.bone, k, { seg: 2, end: 'both' });
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; for (let q = x + 2; q < x + w - 0.5; q += 2) ctx.fillRect(q * k, -3.8 * k, lw(k, 0.12), 3.8 * k);           // ring frames
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x + 0.4) * k, -2.95 * k, (w - 0.8) * k, 0.8 * k);                                       // the window band
  const n = Math.floor((w - 1) / 1.3); for (let i = 0; i < n; i++) { const wx = x + 0.7 + i * (w - 1.4) / n; ctx.fillStyle = lit() && hash(i * 7 + seed) < 0.85 ? WARM(0.95) : rgba(C.glass); ctx.fillRect(wx * k, -2.8 * k, 0.75 * k, 0.5 * k); if (!lit()) { ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(wx * k, -2.8 * k, 0.25 * k, 0.2 * k); } }
  ctx.fillStyle = rgba(C.orange); ctx.fillRect(x * k, -1.15 * k, w * k, 0.22 * k);
  if (detail(k) > 0.25) { ctx.strokeStyle = rgba(C.hazard, 0.85); ctx.lineWidth = lw(k, 0.06); ctx.beginPath(); ctx.moveTo((x + 0.4) * k, -4 * k); ctx.lineTo((x + w - 0.4) * k, -4 * k); for (let q = x + 0.4; q < x + w; q += 1.6) { ctx.moveTo(q * k, -3.8 * k); ctx.lineTo(q * k, -4.1 * k); } ctx.stroke(); }   // the roof rail
  // a roof radiator panel and a vent
  ctx.fillStyle = rgba(C.radiator); ctx.fillRect((x + w * 0.55) * k, -4.9 * k, Math.min(3, w * 0.3) * k, 0.9 * k); ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let q = 0; q < 4; q++) ctx.fillRect((x + w * 0.55 + q * 0.75) * k, -4.9 * k, lw(k, 0.05), 0.9 * k);
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x + w * 0.25) * k, -4.5 * k, 0.6 * k, 0.6 * k);
  stencil(ctx, `HAB-${seed}`, x + 1, -0.45, k, 0.42, [80, 80, 80], 0.8, 'left');
}
// an airlock between cans: a short vestibule with a lit hatch and hazard band
function airlock(ctx, x, k) {
  block(ctx, x - 0.9, -3.6, 1.8, 3.6, C.graphite, k);
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 0.6) * k, -2.5 * k, 1.2 * k, 2.5 * k); ctx.fillStyle = lit() ? WARM(0.9) : rgba(C.glass); ctx.fillRect((x - 0.25) * k, -2.2 * k, 0.5 * k, 0.5 * k);
  ctx.fillStyle = rgba(C.hazard); ctx.fillRect((x - 0.9) * k, -3.7 * k, 1.8 * k, 0.22 * k);
  navLight(ctx, x, -4, k, 'white', time(), x);
}
// the inflatable dome: a ribbed membrane on a base ring, a vestibule, lit from inside at night
// the expandable habitat on the ground: the dome, or (proposals) a soft-goods drum, a regolith-shielded mound, a vault
let DOME = 'dome';
// the height of its top above the ground, for what stands on it (the hall's spire)
const domeTop = r => DOME === 'drum' ? -r * 1.15 - 0.9 : DOME === 'mound' ? -0.2 - r * 0.78 : DOME === 'vault' ? -0.8 - r * 0.82 : -0.9 - r * 0.9;
export const setDome = v => { DOME = v || 'dome'; };
function habDome(ctx, dx, r, k, t, big) {
  if (DOME === 'drum') return groundDrum(ctx, dx, r, k, t, big);
  if (DOME === 'mound') return regolithMound(ctx, dx, r, k, t, big);
  if (DOME === 'vault') return barrelVault(ctx, dx, r, k, t, big);
  return domeHab(ctx, dx, r, k, t, big);
}
// shared: the vestibule on its front and a mast with a light on top
function vestibule(ctx, dx, k) { block(ctx, dx - 1.3, -2.8, 2.6, 2.8, C.bone, k); ctx.fillStyle = rgba(C.graphite); ctx.fillRect((dx - 0.6) * k, -2.3 * k, 1.2 * k, 2.3 * k); ctx.fillStyle = lit() ? WARM(0.9) : rgba(C.glass); ctx.fillRect((dx - 0.35) * k, -2.05 * k, 0.7 * k, 0.45 * k); ctx.fillStyle = rgba(C.hazard); ctx.fillRect((dx - 1.3) * k, -2.95 * k, 2.6 * k, 0.2 * k); }
// A: a soft-goods drum standing on its footing: steel bulkhead rings at the foot and the crown, the woven shell pulled
// taut by hoop and longeron straps, quilted pillows between them, a band of square windows, an orange belt
function groundDrum(ctx, dx, r, k, t, big) {
  const w = r * 2, h = r * 1.15, x0 = dx - r, top = -h - 0.9;
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x0 - 0.5) * k, -0.9 * k, (w + 1) * k, 0.9 * k);
  for (let i = 0; i <= 8; i++) { const x = x0 + w * i / 8; ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 0.25) * k, -1.1 * k, 0.5 * k, 1.1 * k); }
  const g = ctx.createLinearGradient(x0 * k, 0, (x0 + w) * k, 0);
  const lc = lit() ? [214, 168, 112] : C.bone;
  g.addColorStop(0, rgba(shade(lc, 0.72))); g.addColorStop(0.3, rgba(shade(lc, 1.06))); g.addColorStop(0.65, rgba(shade(lc, 0.9))); g.addColorStop(1, rgba(shade(lc, 0.55)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x0 * k, (top + 0.5) * k, w * k, (h - 0.1) * k, 0.8 * k); ctx.fill();
  const nh = big ? 4 : 3, nv = Math.max(6, Math.round(w / 1.9));
  ctx.save(); ctx.beginPath(); ctx.rect(x0 * k, (top + 0.5) * k, w * k, (h - 0.1) * k); ctx.clip();
  for (let j = 0; j < nh; j++) for (let i = 0; i < nv; i++) { const cx = x0 + w * (i + 0.5) / nv, cy = top + 0.5 + (h - 0.1) * (j + 0.5) / nh;
    const pg = ctx.createRadialGradient((cx - 0.2) * k, (cy - 0.25) * k, 0, cx * k, cy * k, w / nv * 0.7 * k); pg.addColorStop(0, 'rgba(255,255,255,0.10)'); pg.addColorStop(1, 'rgba(0,0,0,0.07)');
    ctx.fillStyle = pg; ctx.fillRect((cx - w / nv / 2) * k, (cy - (h - 0.1) / nh / 2) * k, w / nv * k, (h - 0.1) / nh * k); }
  ctx.strokeStyle = 'rgba(70,64,56,0.45)'; ctx.lineWidth = lw(k, 0.09);
  for (let j = 1; j < nh; j++) { const yy = top + 0.5 + (h - 0.1) * j / nh; ctx.beginPath(); ctx.moveTo(x0 * k, yy * k); ctx.lineTo((x0 + w) * k, yy * k); ctx.stroke(); }
  for (let i = 1; i < nv; i++) { const xx = x0 + w * i / nv; ctx.beginPath(); ctx.moveTo(xx * k, (top + 0.5) * k); ctx.lineTo(xx * k, -0.9 * k); ctx.stroke(); }
  ctx.restore();
  const wy = top + 0.5 + (h - 0.1) * (0.5 / nh) + 0.1;
  for (let i = 1; i < nv - 1; i++) { const cx = x0 + w * (i + 0.5) / nv; ctx.fillStyle = rgba(C.graphite); ctx.fillRect((cx - 0.5) * k, (wy - 0.42) * k, 1 * k, 0.84 * k);
    ctx.fillStyle = lit() && hash(i * 7) < 0.85 ? WARM(0.95) : rgba(C.glass); ctx.fillRect((cx - 0.36) * k, (wy - 0.3) * k, 0.72 * k, 0.6 * k); }
  ctx.fillStyle = rgba(C.orange); ctx.fillRect(x0 * k, (top + 0.5 + (h - 0.1) * 0.62) * k, w * k, Math.max(1, 0.2 * k));
  const rg = ctx.createLinearGradient(x0 * k, 0, (x0 + w) * k, 0); rg.addColorStop(0, rgba(shade(C.steel, 0.7))); rg.addColorStop(0.3, rgba(shade(C.steel, 1.15))); rg.addColorStop(1, rgba(shade(C.steel, 0.5)));
  ctx.fillStyle = rg; ctx.fillRect((x0 - 0.2) * k, top * k, (w + 0.4) * k, 0.7 * k); ctx.fillStyle = rgba(C.graphite); for (let i = 0; i <= 10; i++) ctx.fillRect((x0 + w * i / 10 - 0.07) * k, (top + 0.26) * k, 0.14 * k, 0.18 * k);
  ctx.fillStyle = rgba(C.radiator); ctx.fillRect((dx + r * 0.3) * k, (top - 1) * k, Math.min(3, r * 0.5) * k, 1 * k);
  vestibule(ctx, dx, k);
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((dx - 0.08) * k, (top - 2.4) * k, 0.16 * k, 2.4 * k); navLight(ctx, dx, top - 2.7, k, 'red', t);
}
// B: regolith-shielded: the expandable under a mound of bagged regolith (radiation and micrometeorite cover), sandbag
// courses, a few deep-set skylight ports, the vestibule tunnel out through the berm, a vent stack and a mast
function regolithMound(ctx, dx, r, k, t, big) {
  const rx = r * 1.08, ry = r * 0.78, base = -0.2;
  const g = ctx.createLinearGradient(0, (base - ry) * k, 0, base * k); g.addColorStop(0, rgba(shade(mix(C.steel, [150, 138, 120], 0.6), 1.05))); g.addColorStop(1, rgba(shade(mix(C.steel, [120, 110, 96], 0.6), 0.7)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(dx * k, base * k, rx * k, ry * k, 0, Math.PI, 0); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.ellipse(dx * k, base * k, rx * k, ry * k, 0, Math.PI, 0); ctx.clip();
  const bh = 0.62; for (let row = 0; row * bh < ry; row++) { const y = base - row * bh, off = (row % 2) * 0.55;
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect((dx - rx) * k, (y - bh) * k, 2 * rx * k, lw(k, 0.07));
    for (let x = dx - rx - off; x < dx + rx; x += 1.1) { ctx.fillStyle = hash(Math.round(x * 7) + row * 31) < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'; ctx.beginPath(); ctx.roundRect((x + 0.04) * k, (y - bh + 0.05) * k, 1.02 * k, (bh - 0.08) * k, 0.2 * k); ctx.fill(); } }
  ctx.restore();
  // the crown: the shell's top showing through, a ring of skylights
  ctx.fillStyle = rgba(shade(C.bone, 0.9)); ctx.beginPath(); ctx.ellipse(dx * k, (base - ry + 0.35) * k, rx * 0.22 * k, 0.45 * k, 0, Math.PI, 0); ctx.fill();
  for (let i = 0; i < (big ? 5 : 3); i++) { const a = Math.PI * (0.3 + 0.4 * i / Math.max(1, (big ? 4 : 2))), px = dx + Math.cos(a) * rx * 0.62, py = base - Math.sin(a) * ry * 0.72;
    ctx.fillStyle = rgba(C.graphite); ctx.beginPath(); ctx.arc(px * k, py * k, 0.5 * k, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = lit() ? WARM(0.95) : rgba(C.glass); ctx.beginPath(); ctx.arc(px * k, py * k, 0.32 * k, 0, Math.PI * 2); ctx.fill(); }
  // the tunnel out through the berm to the vestibule
  cylH(ctx, dx - 1.6, -1.3, 3.2, 2.2, C.graphite, k, { seg: 0.8 }); vestibule(ctx, dx, k);
  { const vx = dx + rx * 0.55, vh = ry * 0.75 + 1.2; cylV(ctx, vx, 0, 0.55, vh, C.steelD, k, { seg: 0.8 }); ctx.fillStyle = rgba(C.graphite); ctx.fillRect((vx - 0.45) * k, (-vh - 0.25) * k, 0.9 * k, 0.3 * k); }   // a vent pipe up through the berm
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((dx - rx * 0.4 - 0.08) * k, (base - ry * 0.9 - 2.6) * k, 0.16 * k, 2.6 * k); navLight(ctx, dx - rx * 0.4, base - ry * 0.9 - 2.9, k, 'red', t);
}
// C: a barrel vault: an inflated ribbed half-cylinder lying along the ground, seen side-on, on a steel sill; each rib a
// pressurised tube, a strip of windows, an end bulkhead with the door
function barrelVault(ctx, dx, r, k, t, big) {
  const w = r * 2.1, h = r * 0.82, x0 = dx - w / 2, cr = h * 0.7;
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x0 - 0.4) * k, -0.8 * k, (w + 0.8) * k, 0.8 * k);
  const lc = lit() ? [214, 168, 112] : C.bone;
  const g = ctx.createLinearGradient(0, (-0.8 - h) * k, 0, -0.8 * k); g.addColorStop(0, rgba(shade(lc, 1.08))); g.addColorStop(0.5, rgba(shade(lc, 0.92))); g.addColorStop(1, rgba(shade(lc, 0.6)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x0 * k, (-0.8 - h) * k, w * k, h * k, [cr * k, cr * k, 0, 0]); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.roundRect(x0 * k, (-0.8 - h) * k, w * k, h * k, [cr * k, cr * k, 0, 0]); ctx.clip();
  const n = Math.round(w / 1.2); for (let i = 0; i < n; i++) { const x = x0 + w * i / n; const rg = ctx.createLinearGradient(x * k, 0, (x + w / n) * k, 0);
    rg.addColorStop(0, 'rgba(0,0,0,0.14)'); rg.addColorStop(0.35, 'rgba(255,255,255,0.08)'); rg.addColorStop(1, 'rgba(0,0,0,0.12)'); ctx.fillStyle = rg; ctx.fillRect(x * k, (-0.8 - h) * k, w / n * k, h * k); }
  ctx.restore();
  const wy = -0.8 - h * 0.5; for (let i = 1; i < n - 1; i += 2) { const x = x0 + w * (i + 0.5) / n; ctx.fillStyle = lit() && hash(i * 3) < 0.85 ? WARM(0.95) : rgba(C.glass); ctx.fillRect((x - 0.32) * k, (wy - 0.28) * k, 0.64 * k, 0.56 * k); }
  ctx.fillStyle = rgba(C.orange); ctx.fillRect(x0 * k, (-0.8 - h * 0.22) * k, w * k, Math.max(1, 0.18 * k));
  vestibule(ctx, dx, k);
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x0 + w - cr * 0.6 - 0.08) * k, (-0.8 - h - 2) * k, 0.16 * k, 2.2 * k); navLight(ctx, x0 + w - cr * 0.6, -0.8 - h - 2.2, k, 'red', t);
}
function domeHab(ctx, dx, r, k, t, big) {
  // the base ring and its anchor blocks
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((dx - r - 0.5) * k, -0.9 * k, (2 * r + 1) * k, 0.9 * k);
  for (let i = 0; i <= 8; i++) { const x = dx - r + (2 * r) * i / 8; ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 0.25) * k, -1.1 * k, 0.5 * k, 1.1 * k); }
  const g = ctx.createRadialGradient((dx - r * 0.3) * k, -r * 0.7 * k, 0, dx * k, -r * 0.3 * k, r * 1.1 * k);
  g.addColorStop(0, lit() ? 'rgba(255,226,176,0.97)' : 'rgba(244,242,236,1)'); g.addColorStop(0.65, lit() ? 'rgba(214,164,104,0.95)' : rgba(shade(C.bone, 0.85))); g.addColorStop(1, lit() ? 'rgba(120,84,52,0.9)' : rgba(shade(C.bone, 0.55)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(dx * k, -0.9 * k, r * k, r * 0.9 * k, 0, Math.PI, 0); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.ellipse(dx * k, -0.9 * k, r * k, r * 0.9 * k, 0, Math.PI, 0); ctx.clip();
  // meridian ribs and latitude straps, every other gore a shade apart, a few lit portholes
  for (let i = 0; i < 12; i++) if (i % 2) { ctx.fillStyle = 'rgba(0,0,0,0.05)'; ctx.beginPath(); ctx.ellipse(dx * k, -0.9 * k, r * (1 - i / 12) * k, r * 0.9 * k, 0, Math.PI, 0); ctx.ellipse(dx * k, -0.9 * k, Math.max(0.01, r * (1 - (i + 1) / 12)) * k, r * 0.9 * k, 0, 0, Math.PI, true); ctx.fill(); }
  ctx.strokeStyle = 'rgba(40,40,44,0.28)'; ctx.lineWidth = lw(k, 0.08);
  for (let i = 1; i < 7; i++) { ctx.beginPath(); ctx.ellipse(dx * k, -0.9 * k, r * i / 7 * k, r * 0.9 * k, 0, Math.PI, 0); ctx.stroke(); }
  for (let j = 1; j < 5; j++) { const y = r * 0.9 * j / 5, hw = r * Math.sqrt(1 - (j / 5) ** 2); ctx.beginPath(); ctx.moveTo((dx - hw) * k, (-0.9 - y) * k); ctx.lineTo((dx + hw) * k, (-0.9 - y) * k); ctx.stroke(); }
  for (let i = 0; i < (big ? 9 : 5); i++) { const a = Math.PI * (0.2 + 0.6 * i / ((big ? 9 : 5) - 1)), px = dx + Math.cos(a) * r * 0.62, py = -0.9 - Math.sin(a) * r * 0.9 * 0.35; ctx.fillStyle = lit() ? WARM(0.95) : rgba(C.glass); ctx.beginPath(); ctx.arc(px * k, py * k, 0.28 * k, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = lw(k, 0.18); ctx.beginPath(); ctx.ellipse(dx * k, -0.9 * k, (r - 0.25) * k, (r * 0.9 - 0.25) * k, 0, Math.PI * 1.1, Math.PI * 1.45); ctx.stroke();
  // the vestibule on its front, and a mast on top
  block(ctx, dx - 1.3, -2.8, 2.6, 2.8, C.bone, k); ctx.fillStyle = rgba(C.graphite); ctx.fillRect((dx - 0.6) * k, -2.3 * k, 1.2 * k, 2.3 * k); ctx.fillStyle = rgba(C.hazard); ctx.fillRect((dx - 1.3) * k, -2.95 * k, 2.6 * k, 0.2 * k);
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((dx - 0.08) * k, (-0.9 - r * 0.9 - 2.4) * k, 0.16 * k, 2.4 * k); navLight(ctx, dx, -0.9 - r * 0.9 - 2.7, k, 'red', t);
}
function hab(ctx, k, t, L) {
  const W = [12, 18, 31, 34, 42][L - 1], x0 = -W / 2, x1 = W / 2; shadow(ctx, x0, x1, k);
  if (L === 1) { berm(ctx, x0 + 1, x1 - 1, 1.7, k); habCan(ctx, x0 + 1.5, W - 3, k, t, 1); mast(ctx, x1 - 0.4, 5, k); label(ctx, 'HAB 1', 0, -5.6, k); return W; }
  const rowW = Math.min(W - 2, L >= 3 ? 16 : W - 2); berm(ctx, x0 + 1, x0 + 1 + rowW, 1.8, k);
  habCan(ctx, x0 + 1.4, rowW / 2 - 1.1, k, t, 1); habCan(ctx, x0 + 1 + rowW / 2 + 0.7, rowW / 2 - 1.1, k, t, 2);
  airlock(ctx, x0 + 1 + rowW / 2, k);
  if (L >= 3) {
    const r = L >= 5 ? 8 : L >= 4 ? 6.5 : 5.5, dx = x0 + 1 + rowW + 2 + r;
    cylH(ctx, x0 + rowW + 0.8, -1.4, dx - r - x0 - rowW - 0.4, 2, C.graphite, k, { seg: 1.2 });        // the tunnel to the dome
    habDome(ctx, dx, r, k, t, L >= 5);
    label(ctx, L >= 5 ? 'THE COMMONS' : 'DOME', dx, -r * 0.5 - 0.9, k);
  }
  if (L >= 4) { // a second storey on the row: stacked modules, an observation deck with a glazed front, a ladder up
    const sx = x0 + 1.6, sw = rowW - 1.4;
    shed(ctx, sx, -3.9, sw, 3.4, C.bone, k, { seam: 2.4 });
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect(sx * k, -6.4 * k, sw * k, 1.2 * k);
    for (let i = 0; i < Math.floor(sw / 1.2); i++) { ctx.fillStyle = lit() && hash(i * 13) < 0.85 ? WARM(0.95) : 'rgba(150,186,214,0.9)'; ctx.fillRect((sx + 0.3 + i * 1.2) * k, -6.25 * k, 0.9 * k, 0.9 * k); }
    ctx.fillStyle = rgba(C.orange); ctx.fillRect(sx * k, -4.1 * k, sw * k, 0.2 * k);
    ladderish(ctx, x0 + 1, k); rail(ctx, sx, sx + sw, -7.3, k);
    pipe(ctx, sx + sw - 1, -7.3, sx + sw - 1, -10, k, 0.1, C.steel); navLight(ctx, sx + sw - 1, -10.2, k, 'white', t, 2);
  }
  if (L >= 5) { // a residential tower at the far end: shielded floors, balconies, lit windows, a beacon and a dish
    const rx = x1 - 4, tw = 4.4, th = 17;
    const g = ctx.createLinearGradient((rx - tw / 2) * k, 0, (rx + tw / 2) * k, 0); g.addColorStop(0, rgba(shade(C.bone, 1.04))); g.addColorStop(1, rgba(shade(C.bone, 0.66)));
    ctx.fillStyle = g; ctx.fillRect((rx - tw / 2) * k, -th * k, tw * k, th * k);
    for (let r = 0; r < 9; r++) { const y = -th + 1.2 + r * 1.75;
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect((rx - tw / 2) * k, (y + 1.3) * k, tw * k, lw(k, 0.1));
      for (let q = 0; q < 3; q++) { ctx.fillStyle = lit() && hash(r * 5 + q) < 0.8 ? WARM(0.92) : rgba(C.glass); ctx.fillRect((rx - 1.7 + q * 1.3) * k, y * k, 0.8 * k, 0.75 * k); }
      if (r % 3 === 1) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((rx + tw / 2) * k, (y + 1) * k, 0.9 * k, 0.15 * k); } }
    ctx.fillStyle = rgba(C.orange); ctx.fillRect((rx - tw / 2) * k, -th * k, tw * k, 0.3 * k);
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((rx - 0.1) * k, (-th - 3) * k, 0.2 * k, 3 * k); navLight(ctx, rx, -th - 3.3, k, 'red', t);
    ctx.save(); ctx.translate((rx + 1.2) * k, (-th - 0.6) * k); ctx.rotate(-0.6); ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.ellipse(0, 0, 1 * k, 0.35 * k, 0, Math.PI, 0); ctx.fill(); ctx.restore();
    stencil(ctx, 'RESIDENCE', rx, -1.4, k, 0.5, [80, 80, 80], 0.8, 'center');
  }
  // a pressurised rover parked out front, and lamps
  if (L >= 2) { const vx = x0 + 1 + rowW * 0.25; block(ctx, vx - 1.6, -1.5, 3.2, 1.1, C.bone, k); ctx.fillStyle = rgba(C.glass); ctx.fillRect((vx + 0.8) * k, -1.35 * k, 0.6 * k, 0.4 * k); for (const wx of [-1.1, 1.1]) { ctx.fillStyle = rgba(C.carbon); ctx.beginPath(); ctx.arc((vx + wx) * k, -0.4 * k, 0.4 * k, 0, Math.PI * 2); ctx.fill(); } }
  mast(ctx, x0 + 0.4, 5, k); if (L < 5) mast(ctx, x1 - 0.4, 5, k);
  return W;
}
function rail(ctx, x0, x1, y, k) { ctx.strokeStyle = rgba(C.hazard, 0.9); ctx.lineWidth = lw(k, 0.07); ctx.beginPath(); ctx.moveTo(x0 * k, (y - 0.9) * k); ctx.lineTo(x1 * k, (y - 0.9) * k); for (let x = x0; x <= x1; x += 1.5) { ctx.moveTo(x * k, y * k); ctx.lineTo(x * k, (y - 0.9) * k); } ctx.stroke(); }
function ladderish(ctx, x, k) { ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.06); ctx.beginPath(); for (const d of [-0.25, 0.25]) { ctx.moveTo((x + d) * k, 0); ctx.lineTo((x + d) * k, -6.8 * k); } for (let y = 0.5; y < 6.8; y += 0.6) { ctx.moveTo((x - 0.25) * k, -y * k); ctx.lineTo((x + 0.25) * k, -y * k); } ctx.stroke(); }
// a dish seen side-on with its bowl facing up (the frame turned to aim it): the reflector, its rim, a feed on struts
function bowl(ctx, r, k) {
  const g = ctx.createLinearGradient(0, 0, 0, r * 0.45 * k); g.addColorStop(0, rgba(shade(C.bone, 1.08))); g.addColorStop(1, rgba(shade(C.bone, 0.55)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r * k, r * 0.42 * k, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = rgba(shade(C.bone, 0.78)); ctx.beginPath(); ctx.ellipse(0, 0, r * k, r * 0.12 * k, 0, 0, Math.PI * 2); ctx.fill();                // the bowl's inside, seen past the rim
  ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = lw(k, 0.06); for (const f of [0.4, 0.75]) { ctx.beginPath(); ctx.ellipse(0, 0, r * f * k, r * 0.42 * f * k, 0, 0, Math.PI); ctx.stroke(); }
  ctx.strokeStyle = rgba(C.steel); ctx.lineWidth = lw(k, 0.08); ctx.beginPath(); ctx.moveTo(-r * 0.8 * k, 0); ctx.lineTo(0, -r * 0.75 * k); ctx.lineTo(r * 0.8 * k, 0); ctx.stroke();
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-r * 0.08 * k, -r * 0.82 * k, r * 0.16 * k, r * 0.14 * k);
}
// ---- LAB: a single module grows an observatory, a dish array, a clean-room block, and a deep-space radio dish
function lab(ctx, k, t, L) {
  const W = [12, 18, 26, 40, 52][L - 1], x0 = -W / 2, x1 = W / 2; shadow(ctx, x0, x1, k);
  shed(ctx, x0 + 1, 0, 7, 3.8, C.bone, k, { win: 1, door: 5, hazard: true }); ctx.fillStyle = rgba(C.sci); ctx.fillRect((x0 + 1) * k, -3.2 * k, 7 * k, 0.3 * k);
  pipe(ctx, x0 + 2, -3.8, x0 + 2, -7, k, 0.12, C.steel); navLight(ctx, x0 + 2, -7.3, k, 'white', t); label(ctx, `LAB ${L}`, x0 + 4.5, -1.4, k);
  const dish = (x, r, tilt) => { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 0.2) * k, -r * 1.2 * k, 0.4 * k, r * 1.2 * k); ctx.save(); ctx.translate(x * k, -r * 1.25 * k); ctx.rotate(tilt); bowl(ctx, r, k); ctx.restore(); };
  if (L >= 2) { // an observatory dome with its slit open
    const ox = x0 + 12, r = 3; shed(ctx, ox - 3, 0, 6, 3, [196, 192, 184], k); sphere(ctx, ox, -3, r, C.silver, k); ctx.fillStyle = 'rgba(16,20,28,0.95)'; ctx.fillRect((ox - 0.4) * k, (-3 - r) * k, 0.8 * k, r * k); }
  if (L >= 3) { for (let i = 0; i < (L >= 4 ? 4 : 3); i++) dish(x0 + 18 + i * 3.2, 1.6, -0.5 + Math.sin(t * 0.05 + i) * 0.1); }                    // a dish array
  if (L >= 4) { const bx = x0 + 18 + (L >= 4 ? 4 : 3) * 3.2 + 1; shed(ctx, bx, 0, 8, 7, [220, 218, 210], k, { win: 1.4, seam: 2, door: 1 }); shed(ctx, bx + 1, -7, 6, 1.4, C.graphite, k); ctx.fillStyle = rgba(C.sci); ctx.fillRect(bx * k, -4 * k, 8 * k, 0.3 * k); label(ctx, 'CLEAN ROOM', bx + 4, -2.6, k); }
  if (L >= 5) { const dx = x1 - 6; truss(ctx, dx - 2.5, 0, dx, -9, 0.6, k, C.steelD); truss(ctx, dx + 2.5, 0, dx, -9, 0.6, k, C.steelD); block(ctx, dx - 1.4, -10.2, 2.8, 1.6, C.graphite, k);
    ctx.save(); ctx.translate(dx * k, -10.6 * k); ctx.rotate(-0.5); bowl(ctx, 6.5, k); ctx.restore(); navLight(ctx, dx, -9.2, k, 'red', t); label(ctx, 'DEEP SPACE', dx, -1.6, k); }
  mast(ctx, x1 - 0.5, 6, k);
  return W;
}

// ---- GREENHOUSE (Rubra): a glass tunnel grows into a row of tunnels, a farm dome, terraced grow-houses under pink grow
// lights, and a great biodome with a grain silo
function glassTunnel(ctx, x, w, h, k, rows) {
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect(x * k, -0.6 * k, w * k, 0.6 * k);
  ctx.save(); ctx.beginPath(); ctx.moveTo(x * k, -0.6 * k); ctx.lineTo(x * k, -h * 0.4 * k); ctx.quadraticCurveTo((x + w / 2) * k, -h * 1.5 * k, (x + w) * k, -h * 0.4 * k); ctx.lineTo((x + w) * k, -0.6 * k); ctx.closePath(); ctx.clip();
  ctx.fillStyle = lit() ? 'rgba(255,140,210,0.55)' : 'rgba(170,200,190,0.35)'; ctx.fillRect(x * k, -h * k, w * k, h * k);
  for (let r = 0; r < rows; r++) for (let q = 0; q < w / 0.9; q++) { ctx.fillStyle = `rgba(${70 + hash(q + r * 9) * 30},${120 + hash(q * 3 + r) * 40},60,0.95)`; ctx.beginPath(); ctx.arc((x + 0.45 + q * 0.9) * k, (-0.9 - r * 1.3) * k, 0.42 * k, Math.PI, 0); ctx.fill(); }
  ctx.strokeStyle = 'rgba(220,226,230,0.6)'; ctx.lineWidth = lw(k, 0.06); for (let q = x + 1; q < x + w; q += 1) { ctx.beginPath(); ctx.moveTo(q * k, -0.6 * k); ctx.lineTo(q * k, -h * k); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = 'rgba(230,236,240,0.85)'; ctx.lineWidth = lw(k, 0.12); ctx.beginPath(); ctx.moveTo(x * k, -h * 0.4 * k); ctx.quadraticCurveTo((x + w / 2) * k, -h * 1.5 * k, (x + w) * k, -h * 0.4 * k); ctx.stroke();
}
function farm(ctx, k, t, L) {
  const W = [12, 18, 28, 37, 52][L - 1], x0 = -W / 2, x1 = W / 2; shadow(ctx, x0, x1, k);
  shed(ctx, x0 + 0.8, 0, 3.6, 3.4, C.bone, k, { door: 1, hazard: true }); label(ctx, `FARM ${L}`, x0 + 2.6, -2.4, k);
  const n = [1, 2, 2, 3, 3][L - 1]; for (let i = 0; i < n; i++) glassTunnel(ctx, x0 + 5 + i * 6.6, 6, 4, k, 2);
  cylV(ctx, x0 + 5 + n * 6.6 + 0.6, 0, 1.6, 4, C.he3, k);                       // the water tank
  if (L >= 3) { const r = L >= 5 ? 9 : 6, dx = x0 + 5 + n * 6.6 + 3 + r;            // the farm dome: tiered crops under glass
    ctx.save(); ctx.beginPath(); ctx.ellipse(dx * k, -0.6 * k, r * k, r * 0.85 * k, 0, Math.PI, 0); ctx.clip();
    ctx.fillStyle = lit() ? 'rgba(255,150,215,0.5)' : 'rgba(170,205,190,0.3)'; ctx.fillRect((dx - r) * k, -r * k, 2 * r * k, r * k);
    for (let tier = 0; tier < (L >= 5 ? 4 : 3); tier++) { const tw = r * (1.7 - tier * 0.38), ty = -0.6 - tier * 1.8; ctx.fillStyle = rgba(C.steelD); ctx.fillRect((dx - tw / 2) * k, ty * k, tw * k, 0.25 * k);
      for (let q = 0; q < tw / 0.8; q++) { ctx.fillStyle = `rgba(${60 + hash(q + tier * 7) * 40},${125 + hash(q * 5) * 40},62,0.95)`; ctx.beginPath(); ctx.arc((dx - tw / 2 + 0.4 + q * 0.8) * k, (ty - 0.35) * k, 0.4 * k, Math.PI, 0); ctx.fill(); } }
    ctx.strokeStyle = 'rgba(220,226,230,0.55)'; ctx.lineWidth = lw(k, 0.06); for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.ellipse(dx * k, -0.6 * k, r * i / 6 * k, r * 0.85 * k, 0, Math.PI, 0); ctx.stroke(); }
    ctx.restore(); ctx.strokeStyle = 'rgba(235,240,244,0.85)'; ctx.lineWidth = lw(k, 0.16); ctx.beginPath(); ctx.ellipse(dx * k, -0.6 * k, r * k, r * 0.85 * k, 0, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((dx - r - 0.3) * k, -0.6 * k, (2 * r + 0.6) * k, 0.6 * k);
    if (L >= 4) { const sx = dx + r + 2; for (let i = 0; i < (L >= 5 ? 2 : 1); i++) { cylV(ctx, sx + i * 2.8, 0, 2.4, 9 + i, C.bone, k); ctx.fillStyle = rgba(C.orange); ctx.fillRect((sx + i * 2.8 - 1.2) * k, -6 * k, 2.4 * k, 0.3 * k); } truss(ctx, dx + r - 1, -5, sx, -8, 0.4, k, C.steelD); }
    if (L >= 5) stencil(ctx, 'BIODOME', dx, -r * 0.4, k, 0.8, [80, 80, 80], 0.8, 'center');
  }
  mast(ctx, x1 - 0.4, 5, k);
  return W;
}
// ---- SOLAR FIELD (Ignis): one array grows into a field of rows, an inverter yard, tracking mirrors, and a solar power
// tower glowing over a field of heliostats
function solar(ctx, k, t, L) {
  const W = [12, 18, 28, 38, 46][L - 1], x0 = -W / 2, x1 = W / 2; shadow(ctx, x0, x1, k);
  // rows of tilted photovoltaic tables on posts: a frame, cell rows, a bright upper edge catching the sun
  const rows = [2, 4, 6, 6, 6][L - 1], table = (x) => { const h = 2.4, w = 2.9, a = -0.42;
    for (const dx of [0.4, 2.2]) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x + dx) * k, -h * (0.55 + dx * 0.12) * k, 0.18 * k, h * (0.55 + dx * 0.12) * k); }
    ctx.save(); ctx.translate((x + 1.3) * k, -h * k); ctx.rotate(a);
    const g = ctx.createLinearGradient(0, -0.4 * k, 0, 0.4 * k); g.addColorStop(0, rgba(shade(C.cell, 1.9))); g.addColorStop(0.5, rgba(shade(C.cell, 1.25))); g.addColorStop(1, rgba(C.cell)); ctx.fillStyle = g; ctx.fillRect(-w / 2 * k, -0.32 * k, w * k, 0.64 * k);
    ctx.fillStyle = 'rgba(200,210,230,0.35)'; for (let q = 1; q < 6; q++) ctx.fillRect((-w / 2 + w * q / 6) * k, -0.32 * k, lw(k, 0.04), 0.64 * k);
    ctx.strokeStyle = rgba(C.silver); ctx.lineWidth = lw(k, 0.06); ctx.strokeRect(-w / 2 * k, -0.32 * k, w * k, 0.64 * k); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(-w / 2 * k, -0.32 * k, w * k, lw(k, 0.06));
    ctx.restore(); };
  for (let i = 0; i < rows; i++) table(x0 + 1.2 + i * 3.1);
  const ex = x0 + 1.2 + rows * 3.1 + 0.6;
  shed(ctx, ex, 0, 3.6, 3, C.bone, k, { hazard: true, door: 1 }); label(ctx, `SOLAR ${L}`, ex + 1.8, -2, k);
  pipe(ctx, x0 + 1, -0.3, ex, -0.3, k, 0.12, C.orange);                                   // the cable run along the rows
  if (L >= 3) { for (let i = 0; i < 2; i++) { block(ctx, ex + 4.4 + i * 2, -2, 1.6, 2, C.graphite, k); ctx.fillStyle = rgba(C.orange); ctx.fillRect((ex + 4.4 + i * 2) * k, -1.2 * k, 1.6 * k, 0.2 * k); } }       // inverters
  if (L >= 4) { const mx = ex + 9.6; for (let i = 0; i < (L >= 5 ? 5 : 4); i++) { const x = mx + i * 3; ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 0.12) * k, -2.6 * k, 0.24 * k, 2.6 * k); ctx.save(); ctx.translate(x * k, -2.8 * k); ctx.rotate(0.55 - i * 0.12);
    ctx.fillStyle = rgba(C.silver); ctx.fillRect(-1.3 * k, -0.15 * k, 2.6 * k, 0.3 * k); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(-1.3 * k, -0.15 * k, 2.6 * k, lw(k, 0.08)); ctx.restore(); } }       // heliostat mirrors
  if (L >= 5) { const tx = x1 - 3.5; truss(ctx, tx - 1.6, 0, tx, -20, 0.9, k, C.steelD); truss(ctx, tx + 1.6, 0, tx, -20, 0.9, k, C.steelD); block(ctx, tx - 1.4, -22.4, 2.8, 2.6, C.graphite, k);
    const g = ctx.createRadialGradient(tx * k, -21 * k, 0, tx * k, -21 * k, 4.5 * k); g.addColorStop(0, 'rgba(255,252,226,1)'); g.addColorStop(0.35, 'rgba(255,206,130,0.6)'); g.addColorStop(1, 'rgba(255,170,80,0)'); ctx.fillStyle = g; ctx.fillRect((tx - 4.5) * k, -25.5 * k, 9 * k, 9 * k);
    ctx.strokeStyle = 'rgba(255,232,180,0.2)'; ctx.lineWidth = lw(k, 0.18); for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo((ex + 9.6 + i * 3) * k, -2.8 * k); ctx.lineTo(tx * k, -21 * k); ctx.stroke(); } navLight(ctx, tx, -23, k, 'red', t); stencil(ctx, 'SOLAR TOWER', tx, -1.4, k, 0.6, [80, 80, 80], 0.8, 'center'); }
  mast(ctx, x1 - 0.4, 5, k);
  return W;
}
// ---- HUB: the colony's command centre, which grows with the colony instead of with modules sent
// a control tower: a shaft, a glazed cab that glows at night, a gallery rail, an antenna and beacon on the roof
function tower(ctx, x, h, cw, k, t) {
  const sw = cw * 0.45;
  const g = ctx.createLinearGradient((x - sw / 2) * k, 0, (x + sw / 2) * k, 0); g.addColorStop(0, rgba(shade(C.bone, 1.05))); g.addColorStop(1, rgba(shade(C.bone, 0.62)));
  ctx.fillStyle = g; ctx.fillRect((x - sw / 2) * k, -h * k, sw * k, h * k);
  ctx.fillStyle = 'rgba(0,0,0,0.16)'; for (let y = 2; y < h - 1; y += 2.2) ctx.fillRect((x - sw / 2) * k, -y * k, sw * k, lw(k, 0.08));
  for (let y = 3; y < h - 2; y += 4.4) { ctx.fillStyle = lit() ? WARM(0.85) : rgba(C.glass); ctx.fillRect((x - 0.3) * k, -y * k, 0.6 * k, 0.8 * k); }
  // the cab: a slab under, flared glazing, a roof slab
  block(ctx, x - cw / 2, -h - 0.6, cw, 0.6, C.graphite, k);
  ctx.fillStyle = lit() ? 'rgba(255,214,150,0.95)' : 'rgba(132,170,204,0.95)'; ctx.beginPath(); ctx.moveTo((x - cw / 2) * k, (-h - 0.6) * k); ctx.lineTo((x - cw / 2 - 0.5) * k, (-h - 2.6) * k); ctx.lineTo((x + cw / 2 + 0.5) * k, (-h - 2.6) * k); ctx.lineTo((x + cw / 2) * k, (-h - 0.6) * k); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect((x - cw / 2 - 0.3) * k, (-h - 2.4) * k, cw * 0.35 * k, 0.3 * k);
  ctx.strokeStyle = 'rgba(30,30,34,0.6)'; ctx.lineWidth = lw(k, 0.07); for (let i = 1; i < 5; i++) { const xx = x - cw / 2 + cw * i / 5; ctx.beginPath(); ctx.moveTo(xx * k, (-h - 0.6) * k); ctx.lineTo((xx + (i - 2.5) * 0.12) * k, (-h - 2.6) * k); ctx.stroke(); }
  block(ctx, x - cw / 2 - 0.7, -h - 3.2, cw + 1.4, 0.6, C.bone, k); ctx.fillStyle = rgba(C.orange); ctx.fillRect((x - cw / 2 - 0.7) * k, (-h - 2.75) * k, (cw + 1.4) * k, 0.15 * k);
  rail(ctx, x - cw / 2 - 0.6, x + cw / 2 + 0.6, -h - 0.1, k);
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 0.08) * k, (-h - 6.4) * k, 0.16 * k, 3.2 * k); ctx.fillRect((x - 0.7) * k, (-h - 5.2) * k, 1.4 * k, 0.1 * k);
  navLight(ctx, x, -h - 6.6, k, 'red', t);
}
// an admin wing: storeys of shielded modules with a window band each, a roof radiator, an entrance canopy
function wing(ctx, x, w, floors, k, t, seed, name) {
  const fh = 3.2;
  for (let f = 0; f < floors; f++) {
    const y = -f * fh, ww = w - f * 0.8, xx = x + f * 0.4;
    const g = ctx.createLinearGradient(0, (y - fh) * k, 0, y * k); g.addColorStop(0, rgba(shade(C.bone, 1.06))); g.addColorStop(1, rgba(shade(C.bone, 0.74)));
    ctx.fillStyle = g; ctx.fillRect(xx * k, (y - fh) * k, ww * k, fh * k);
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect((xx + 0.3) * k, (y - fh + 0.7) * k, (ww - 0.6) * k, 1 * k);
    const n = Math.floor((ww - 0.6) / 1.1); for (let i = 0; i < n; i++) { ctx.fillStyle = lit() && hash(i * 11 + f * 3 + seed) < 0.8 ? WARM(0.95) : 'rgba(150,186,214,0.9)'; ctx.fillRect((xx + 0.45 + i * 1.1) * k, (y - fh + 0.82) * k, 0.8 * k, 0.76 * k); }
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(xx * k, (y - 0.12) * k, ww * k, lw(k, 0.12));
    if (detail(k) > 0.3) { ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let q = xx + 2.4; q < xx + ww - 0.4; q += 2.4) ctx.fillRect(q * k, (y - fh) * k, lw(k, 0.06), fh * k); }
  }
  const top = -floors * fh, tw = w - (floors - 1) * 0.8, tx = x + (floors - 1) * 0.4;
  ctx.fillStyle = rgba(C.orange); ctx.fillRect(tx * k, top * k, tw * k, 0.22 * k);
  ctx.fillStyle = rgba(C.radiator); ctx.fillRect((tx + tw * 0.15) * k, (top - 0.9) * k, tw * 0.35 * k, 0.9 * k);
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((tx + tw * 0.7) * k, (top - 0.7) * k, 0.8 * k, 0.7 * k);
  block(ctx, x + w / 2 - 1.4, -2.6, 2.8, 2.6, C.graphite, k); ctx.fillStyle = lit() ? WARM(0.9) : rgba(C.glass); ctx.fillRect((x + w / 2 - 0.5) * k, -2.1 * k, 1 * k, 0.6 * k);
  block(ctx, x + w / 2 - 2, -2.9, 4, 0.3, C.hazard, k);
  if (name) stencil(ctx, name, x + 0.6, -0.4, k, 0.45, [80, 80, 80], 0.8, 'left');
}
// the command module: a squat vertical can with a cupola, a ring of ports and landing legs folded flat
function command(ctx, x, d, h, k, t) {
  ctx.fillStyle = rgba(C.steelD); for (const dx of [-d / 2 - 0.6, d / 2 + 0.6]) { ctx.save(); ctx.translate((x + dx) * k, 0); ctx.rotate(dx < 0 ? 0.5 : -0.5); ctx.fillRect(-0.12 * k, -2.4 * k, 0.24 * k, 2.4 * k); ctx.restore(); }
  cylV(ctx, x, 0, d, h, C.bone, k, { seg: 1.4 });
  ctx.fillStyle = rgba(C.orange); ctx.fillRect((x - d / 2) * k, (-h * 0.45) * k, d * k, 0.22 * k);
  for (let i = 0; i < 3; i++) { const px = x - d * 0.3 + i * d * 0.3; ctx.fillStyle = lit() ? WARM(0.95) : rgba(C.glass); ctx.beginPath(); ctx.arc(px * k, -h * 0.72 * k, 0.32 * k, 0, Math.PI * 2); ctx.fill(); }
  // the cupola: a domed glazed cap
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - d * 0.3) * k, (-h - 0.4) * k, d * 0.6 * k, 0.4 * k);
  ctx.fillStyle = lit() ? 'rgba(255,214,150,0.95)' : 'rgba(140,176,208,0.95)'; ctx.beginPath(); ctx.ellipse(x * k, (-h - 0.4) * k, d * 0.28 * k, d * 0.24 * k, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(30,30,34,0.5)'; ctx.lineWidth = lw(k, 0.06); ctx.beginPath(); ctx.moveTo(x * k, (-h - 0.4) * k); ctx.lineTo(x * k, (-h - 0.4 - d * 0.24) * k); ctx.stroke();
  stencil(ctx, 'CMD', x, -h * 0.3, k, 0.5, [80, 80, 80], 0.8, 'center');
}
// a comms mast: a lattice tower with a dish part-way up and a whip on top
function comms(ctx, x, h, k, t, dishR) {
  truss(ctx, x - 1, 0, x - 0.25, -h, 0.5, k, C.steelD); truss(ctx, x + 1, 0, x + 0.25, -h, 0.5, k, C.steelD);
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 0.06) * k, (-h - 3) * k, 0.12 * k, 3 * k); navLight(ctx, x, -h - 3.2, k, 'red', t, 7);
  if (dishR) { ctx.save(); ctx.translate((x + 0.9) * k, -h * 0.7 * k); ctx.rotate(-0.7); bowl(ctx, dishR, k); ctx.restore(); }
}
// a flag on a short pole, stirring a little
function flag(ctx, x, k, t) { ctx.fillStyle = rgba(C.silver); ctx.fillRect((x - 0.06) * k, -5 * k, 0.12 * k, 5 * k); const wv = Math.sin(t * 1.3 + x) * 0.15; ctx.fillStyle = rgba(C.orange); ctx.beginPath(); ctx.moveTo(x * k, -5 * k); ctx.lineTo((x + 2) * k, (-4.7 + wv) * k); ctx.lineTo(x * k, -4 * k); ctx.fill(); }
function hub(ctx, k, t, L) {
  const W = HUB_W[L - 1], x0 = -W / 2, x1 = W / 2; shadow(ctx, x0, x1, k);
  if (L === 1) { // the first landing: the command module, one can, a mast and a flag
    berm(ctx, x0 + 1, x1 - 1, 1.5, k);
    habCan(ctx, x0 + 1.2, 7.5, k, t, 0); command(ctx, x0 + 11.5, 4.2, 5.4, k, t);
    cylH(ctx, x0 + 8.6, -1.4, 1.5, 1.6, C.graphite, k);
    comms(ctx, x1 - 2, 6, k, t, 1.1); flag(ctx, x0 + 0.6, k, t); label(ctx, 'HUB', x0 + 5, -5.6, k); return W;
  }
  if (L === 2) { // a can each side of the command module, airlocks, a taller mast with a bigger dish, a power block
    berm(ctx, x0 + 1, x1 - 4, 1.6, k);
    habCan(ctx, x0 + 1, 6.6, k, t, 0); airlock(ctx, x0 + 8.4, k); command(ctx, x0 + 11.8, 4.6, 6.2, k, t); airlock(ctx, x0 + 15.2, k); habCan(ctx, x0 + 16.1, 4.6, k, t, 9);
    block(ctx, x1 - 3.4, -2.2, 2.6, 2.2, C.graphite, k); ctx.fillStyle = rgba(C.orange); ctx.fillRect((x1 - 3.4) * k, -1.4 * k, 2.6 * k, 0.2 * k);
    comms(ctx, x1 - 1, 9, k, t, 1.5); flag(ctx, x0 + 0.4, k, t); label(ctx, 'COLONY HUB', x0 + 11.8, -8.6, k); return W;
  }
  // from level 3 the hub becomes a campus: a central dome with the command module beside it and wings outward
  const r = [0, 0, 6.5, 8, 10.5][L - 1], cx = L >= 5 ? 0 : L === 4 ? 2 : 1;
  const lw0 = [0, 0, 0, 9, 12][L - 1], rw0 = [0, 0, 0, 0, 12][L - 1];
  if (L === 4) comms(ctx, x0 + 4, 14, k, t, 0);
  if (L >= 5) { tower(ctx, x1 - 5, 19, 5, k, t); comms(ctx, x0 + 3, 16, k, t, 2.2); }       // these stand behind the wings
  berm(ctx, x0 + 1, x1 - 1, 1.6, k);
  if (L === 3) { habCan(ctx, x0 + 1, 6.6, k, t, 0); airlock(ctx, x0 + 8.4, k); command(ctx, x0 + 11.2, 4.4, 6, k, t); cylH(ctx, x0 + 13.4, -1.4, cx - r - x0 - 13.2, 2, C.graphite, k, { seg: 1.2 }); }
  if (L >= 4) { wing(ctx, x0 + 1, lw0, L >= 5 ? 3 : 2, k, t, 3, 'ADMIN'); cylH(ctx, x0 + 1 + lw0, -1.4, cx - r - x0 - 1 - lw0 + 0.3, 2, C.graphite, k, { seg: 1.2 }); }
  if (L >= 5) { wing(ctx, x1 - 1 - rw0, rw0, 2, k, t, 17, 'MEDICAL'); cylH(ctx, cx + r - 0.3, -1.4, x1 - 1 - rw0 - cx - r + 0.3, 2, C.graphite, k, { seg: 1.2 }); }
  habDome(ctx, cx, r, k, t, L >= 4);
  label(ctx, L >= 5 ? 'COLONY HALL' : 'OPERATIONS', cx, -r * 0.45 - 0.9, k);
  if (L === 3) { cylH(ctx, cx + r - 0.3, -1.4, 2.2, 2, C.graphite, k); comms(ctx, x1 - 3, 11, k, t, 1.8); flag(ctx, x1 - 0.8, k, t); }
  if (L === 4) { cylH(ctx, cx + r - 0.3, -1.4, x1 - 4 - cx - r, 2, C.graphite, k, { seg: 1.2 }); tower(ctx, x1 - 3, 12, 4, k, t); }
  if (L >= 5) { // a spire on the hall, the control tower rising behind the right wing, a comms lattice behind the left
    { const tp = domeTop(r) + (DOME === 'mound' ? 0.3 : 0); ctx.fillStyle = rgba(C.silver); ctx.beginPath(); ctx.moveTo((cx - 0.5) * k, tp * k); ctx.lineTo(cx * k, (tp - 4.5) * k); ctx.lineTo((cx + 0.5) * k, tp * k); ctx.fill(); }
    for (const fx of [cx - r - 1.2, cx + r + 0.6]) flag(ctx, fx, k, t);
  }
  return W;
}
const HUB_W = [18, 24, 32, 42, 56];
// the colony's palette for each world: Rubra's dust settles on everything; Ignis's buildings are soot-darkened
const TINT = { rubra: { c: [196, 140, 108], f: 0.26 }, ignis: { c: [84, 80, 78], f: 0.38 } };
const TINTED = ['bone', 'steel', 'steelD', 'silver', 'radiator'];
// draw a building at a level (1..5) for a world: returns its width, or 0 if that kind has no leveled art
export function drawLevel(ctx, m, L, k, t, world) {
  const fn = LVL[m]; if (!fn) return 0;
  const tn = TINT[world], keep = tn ? TINTED.map(n => C[n]) : null;
  if (tn) TINTED.forEach(n => { C[n] = mix(C[n], tn.c, tn.f); });
  try { return fn(ctx, k, t, Math.max(1, Math.min(5, L))); }
  finally { if (tn) TINTED.forEach((n, i) => { C[n] = keep[i]; }); }
}
export const LVL = { hub, mine, he3, ice, hab, lab, farm, solar };
export const LVL_W = { hub: HUB_W, mine: [14, 22, 30, 41, 48], he3: [14, 20, 28, 40, 49], ice: [12, 18, 26, 34, 42], hab: [12, 18, 31, 34, 42], lab: [12, 18, 26, 40, 52], farm: [12, 18, 28, 37, 52], solar: [12, 18, 28, 38, 46] };


// Proposed: the Terra space center buildings. Drawn in metres on a ground line at y = 0, each inside a ~64 m wide plot.
// References: the Vehicle Assembly Building and LC-39 at Kennedy, Starbase's tank farm and chopsticks, the Goldstone
// Deep Space Network dishes, Kiruna and Pilbara mine headframes, utility-scale single-axis solar farms, rocket
// boneyards. The language: concrete aprons and fences ground every building; structure is graphite steel; the
// program's off-white is kept for the hero buildings (Assembly Hall, Observatory dome, tanks); one orange stripe per
// building at most; warm windows and red aviation lights at night; everything grows visibly with its level.
import { C, rgba, mix, shade, lw, detail, cylH, cylV, sphere, block, foil, truss, radiator, solarWing, dish, port, navLight, windows, stencil, stripe, ring, pipe, cable, greeble, hash, night, bell, hazard, style, vapor, truck, person, time, route, vehicle, hose } from '../kit.js';

// ---------------------------------------------------------------- shared ground dressing
function apron(ctx, x0, x1, k) {
  const g = ctx.createLinearGradient(0, 0, 0, 1.6 * k);
  g.addColorStop(0, rgba(mix(C.concrete, [255, 255, 255], 0.08))); g.addColorStop(1, rgba(shade(C.concrete, 0.55)));
  ctx.fillStyle = g; ctx.fillRect(x0 * k, 0, (x1 - x0) * k, 1.6 * k);
  if (detail(k) > 0.1) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let x = x0 + 6; x < x1; x += 6) ctx.fillRect(x * k, 0, lw(k, 0.08), 1.6 * k); }
}
function fence(ctx, x0, x1, k) {
  if (detail(k) <= 0.1) return;
  ctx.strokeStyle = 'rgba(150,154,160,0.45)'; ctx.lineWidth = lw(k, 0.05); ctx.beginPath();
  for (let x = x0; x <= x1; x += 2.5) { ctx.moveTo(x * k, 0); ctx.lineTo(x * k, -1.8 * k); }
  ctx.moveTo(x0 * k, -1.7 * k); ctx.lineTo(x1 * k, -1.7 * k); ctx.stroke();
}
function lamp(ctx, x, h, k) {
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 0.12) * k, -h * k, 0.24 * k, h * k); ctx.fillRect((x - 0.9) * k, -h * k, 1.1 * k, 0.25 * k);
  ctx.fillStyle = night() > 0.3 ? rgba(C.warm) : rgba([200, 200, 196]); ctx.fillRect((x - 0.8) * k, (-h + 0.25) * k, 0.7 * k, 0.15 * k);
}
function avlight(ctx, x, y, k, t, ph = 0) { if (night() > 0.3 || Math.sin(t * 1.6 + ph) > 0.6) navLight(ctx, x, y, k, 'red', t, ph); else { ctx.fillStyle = rgba([110, 40, 30]); ctx.fillRect(x * k - 1, y * k - 1, 2, 2); } }
function lit(f = 0.8) { return night() > 0.3 ? rgba(C.warm, f) : rgba(C.glass); }

export const PLOT = { left: -32, right: 32 };
export function drawBuilding2(ctx, type, L, k, t, o = {}) {
  (B[type] || B.store)(ctx, Math.max(0, L), k, t, o);
  if (style() >= 8 && !o.noLife) life(ctx, type, L, k, t);
}
// v8: the plot is alive. A service truck works the apron, crew walk between doors, vents breathe.
export function life(ctx, type, L, k, t) {
  if (style() >= 9) return life9(ctx, type, L, k, t);
  const T = time();
  if (L > 0 && type !== 'solar') {
    const span = 52, u = (T * 2.2 + type.length * 9) % (span * 2), x = u < span ? -26 + u : 26 - (u - span);
    truck(ctx, x, k, u < span ? 1 : -1, type === 'mine' ? [214, 168, 52] : type === 'fuel' ? [226, 222, 212] : [214, 168, 52]);
    const pu = (T * 0.9 + type.length * 3) % 16; person(ctx, -8 + (pu < 8 ? pu : 16 - pu), k, false, pu < 8 ? 1 : -1);
  }
  if (type === 'fuel' && L > 0) { for (let i = 0; i < 3; i++) vapor(ctx, -27 + i * 5, -8.6, k, 0.9, i + 3, 0.5, 4); }
  if (type === 'pad') { vapor(ctx, -3, -5.5, k, 1.6, 7, 0.9, 6); vapor(ctx, 4, -5.5, k, 1.2, 9, 1.1, 5); if (L >= 2) vapor(ctx, -26, -1.5, k, 0.8, 11, 0.6, 4); }
  if (type === 'mine' && L > 0) vapor(ctx, 18, -14, k, 1.1, 5, 0.7, 5);
  if (type === 'complex' && L > 0) { const pads = [[0], [-14, 14], [-19, 0, 19], [-21, -7, 7, 21]][Math.min(4, L) - 1]; pads.forEach((x, i) => vapor(ctx, x + 1.4, -9.5, k, 0.7, 20 + i, 0.8, 4)); }
}
// v9: every vehicle and crew member is doing a job, on a loop you can follow
function life9(ctx, type, L, k, t) {
  const T = time();
  const crew = (x0, x1, wait, off, suit = false) => { const r = route(T, [{ x: x0, wait: 1 }, { x: x1, wait }], 1.3, off); person(ctx, r.x, k, suit, r.dir, r.at === 1); };
  if (type === 'pad') {
    vapor(ctx, -3, -5.5, k, 1.6, 7, 0.9, 6); vapor(ctx, 4, -5.5, k, 1.2, 9, 1.1, 5);
    if (L >= 2) {                                            // propellant tanker tops up the sphere, venting while it fills
      const r = route(T, [{ x: 34, wait: 2 }, { x: -20, wait: 6 }], 5);
      vehicle(ctx, r.x, k, r.dir, 'tank'); if (r.at === 1) { hose(ctx, -21.8, -2.4, -24, -2.6, k); vapor(ctx, -26, -5.5, k, 0.8, 11, 0.6, 4); }
    }
    crew(-14, -9.5, 5, 0); return;
  }
  if (!L) return;
  if (type === 'mine') {                                      // haul truck: load at the stockpile, drive to the mill, tip, return
    const r = route(T, [{ x: -16, wait: 3 }, { x: 12, wait: 3 }], 4.5);
    const load = r.at === 0 ? r.u : r.leg === 0 ? 1 : r.at === 1 ? (r.u < 0.6 ? 1 : 0) : 0, tip = r.at === 1 ? Math.sin(Math.min(1, r.u / 0.8) * Math.PI) * 0.7 : 0;
    vehicle(ctx, r.x, k, r.dir, 'dump', load, tip);
    vapor(ctx, 18, -14, k, 1.1, 5, 0.7, 5); crew(-4, 2, 4, 3); return;
  }
  if (type === 'fuel') {                                      // tanker: fill at the loading rack, drive out to the pads, come back
    const r = route(T, [{ x: -4, wait: 5 }, { x: 36, wait: 3 }], 5);
    vehicle(ctx, r.x, k, r.dir, 'tank'); if (r.at === 0) { hose(ctx, -4, -4.6, -4.4, -2.8, k); vapor(ctx, -4.4, -3.2, k, 0.4, 3, 0.4, 3); }
    for (let i = 0; i < 3; i++) vapor(ctx, -27 + i * 5, -8.6, k, 0.9, i + 3, 0.5, 4); crew(-12, -6, 4, 1); return;
  }
  if (type === 'store') {                                     // a delivery truck waits while a forklift carries crates into the warehouse
    vehicle(ctx, 24, k, -1, 'flat', 0);
    const r = route(T, [{ x: 20, wait: 1.5 }, { x: -12, wait: 1.5 }], 3.2); vehicle(ctx, r.x, k, r.dir, 'fork', r.leg === 0 && r.at !== 1 ? (r.at === 0 ? r.u : 1) : r.at === 1 ? 1 - r.u : 0);
    crew(15, 19, 3, 2); return;
  }
  if (type === 'hangar') {                                    // a transporter brings a stage in through the high-bay door, then goes back for the next
    const r = route(T, [{ x: 34, wait: 2 }, { x: -3, wait: 4 }], 3);
    vehicle(ctx, r.x, k, r.dir, 'flat', r.leg === 0 && r.at !== 1 ? 1 : r.at === 1 && r.u < 0.5 ? 1 : 0);
    crew(-10, -5, 4, 2); return;
  }
  if (type === 'salvage') {                                   // a flatbed brings a recovered stage section in to the boneyard
    const r = route(T, [{ x: 36, wait: 2 }, { x: 10, wait: 4 }], 3.5); vehicle(ctx, r.x, k, r.dir, 'flat', r.leg === 0 && r.at !== 1 ? 1 : r.at === 1 && r.u < 0.55 ? 1 : 0);
    crew(-2, 4, 4, 1); return;
  }
  if (type === 'complex') {                                   // the tanker works round the lifters, refuelling each in turn
    const pads = [[0], [-14, 14], [-19, 0, 19], [-21, -7, 7, 21]][Math.min(4, L) - 1];
    const r = route(T, [{ x: -32, wait: 2 }, ...pads.map(x => ({ x: x + 4.5, wait: 4 }))], 5);
    vehicle(ctx, r.x, k, r.dir, 'tank');
    pads.forEach((x, i) => { const fuel = r.at === i + 1; if (fuel) hose(ctx, x + 3, -2.6, x + 1.2, -3.4, k); vapor(ctx, x + 1.4, -9.5, k, fuel ? 1 : 0.5, 20 + i, 0.8, fuel ? 5 : 3); });
    return;
  }
  if (type === 'track') { crew(-12, -1.5, 6, 0); crew(-14, 16, 5, 4); return; }      // engineers out to the dish pedestals
  if (type === 'obs') { crew(-16, -6, 6, 0); return; }
}
const B = {};

// ---------------------------------------------------------------- Assembly Hall (VAB): grows taller, gains doors and an annex
B.hangar = (ctx, L, k, t) => {
  const H = 30 + L * 9, W = 34, x0 = -20;
  apron(ctx, -32, 32, k);
  // low bay annex to the right (from level 2), offices with windows
  if (L >= 2) { block(ctx, x0 + W, -11, 16, 11, mix(C.graphite, C.bone, 0.45), k); windows(ctx, x0 + W + 1.5, -8.5, 6, 2.2, k, 1.2, 0.8, 4); windows(ctx, x0 + W + 1.5, -4.6, 6, 2.2, k, 1.2, 0.8, 9); }
  // the main block: ribbed off-white cladding in tall panels of two tones
  const g = ctx.createLinearGradient(x0 * k, 0, (x0 + W) * k, 0);
  g.addColorStop(0, rgba(shade(C.bone, 0.98))); g.addColorStop(0.7, rgba(shade(C.bone, 0.88))); g.addColorStop(1, rgba(shade(C.bone, 0.7)));
  ctx.fillStyle = g; ctx.fillRect(x0 * k, -H * k, W * k, H * k);
  if (detail(k) > 0.05) {
    for (let x = x0 + 1.4; x < x0 + W; x += 2.8) { ctx.fillStyle = `rgba(0,0,0,${0.03 + hash(x * 7) * 0.04})`; ctx.fillRect(x * k, -H * k, 1.4 * k, H * k); }
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 6; y < H; y += 6) ctx.fillRect(x0 * k, -y * k, W * k, lw(k, 0.12));
  }
  // the high-bay door(s): tall slots of stacked leaves; open a little, warm light and a stage inside
  const nd = L >= 4 ? 2 : 1, dw = 8.5, dh = H - 6;
  for (let i = 0; i < nd; i++) {
    const dx = x0 + (nd === 1 ? W / 2 - dw / 2 : 5 + i * (W - 10 - dw));
    ctx.fillStyle = night() > 0.3 ? 'rgba(255,214,160,0.55)' : 'rgba(40,46,54,0.95)'; ctx.fillRect(dx * k, -dh * k, dw * k, dh * k);
    // a stage standing inside, glimpsed through the opening
    cylV(ctx, dx + dw / 2, 0, 3.2, dh * 0.75, C.bone, k, {}); ctx.fillStyle = rgba(C.carbon); ctx.fillRect((dx + dw / 2 - 1.6) * k, -dh * 0.75 * k, 3.2 * k, dh * 0.08 * k);
    const open = 0.35 + 0.05 * Math.sin(t * 0.1 + i);
    for (let q = 0; q < 7; q++) { const yy = -dh + q * dh / 7 * (1 - open) ; ctx.fillStyle = rgba(shade(C.steel, 0.95 - (q % 2) * 0.08)); ctx.fillRect(dx * k, yy * k, dw * k, (dh / 7) * (1 - open) * k); }
    ctx.strokeStyle = rgba(C.graphite); ctx.lineWidth = lw(k, 0.3); ctx.strokeRect(dx * k, -dh * k, dw * k, dh * k);
  }
  // roof: parapet, crane rail, plant, two aviation lights; the program mark high on the face and one stripe
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x0 - 0.4) * k, (-H - 0.8) * k, (W + 0.8) * k, 0.8 * k);
  greeble(ctx, x0 + 4, -H - 3, 10, 2.2, k, 3, C.steelD);
  stripe(ctx, x0, -H + 3, W, 0.5, k);
  // the mark: a small orange chevron over the door
  ctx.fillStyle = rgba(C.orange); ctx.beginPath(); const mx = x0 + W / 2, my = -H + 6.5;
  ctx.moveTo((mx - 2.4) * k, my * k); ctx.lineTo(mx * k, (my - 2) * k); ctx.lineTo((mx + 2.4) * k, my * k); ctx.lineTo((mx + 1.6) * k, my * k); ctx.lineTo(mx * k, (my - 1.2) * k); ctx.lineTo((mx - 1.6) * k, my * k); ctx.closePath(); ctx.fill();
  stencil(ctx, 'ASSEMBLY', mx, -H + 9.6, k, 1.4, [80, 80, 80], 0.75, 'center');
  avlight(ctx, x0 + 0.5, -H - 1.2, k, t, 0); avlight(ctx, x0 + W - 0.5, -H - 1.2, k, t, 1);
  lamp(ctx, -29, 8, k); fence(ctx, 18, 32, k);
};

// ---------------------------------------------------------------- Observatory: dome, slit, telescope; a second dome and a dish later
B.obs = (ctx, L, k, t) => {
  apron(ctx, -26, 26, k);
  const dome = (cx, r, hb, ph) => {
    block(ctx, cx - r - 1, -hb, 2 * r + 2, hb, mix(C.graphite, C.bone, 0.5), k);
    windows(ctx, cx - r + 0.5, -hb + 1.6, Math.floor(r), 1.8, k, 0.8, 0.8, cx | 0);
    const g = ctx.createRadialGradient((cx - r * 0.4) * k, (-hb - r * 0.6) * k, r * 0.1 * k, cx * k, -hb * k, r * 1.1 * k);
    g.addColorStop(0, rgba([246, 244, 238])); g.addColorStop(0.6, rgba(C.bone)); g.addColorStop(1, rgba(shade(C.bone, 0.6)));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx * k, -hb * k, r * k, Math.PI, 0); ctx.closePath(); ctx.fill();
    // the slit (rotates across with the dome), the telescope's tube glimpsed inside, the shutter
    const a = -Math.PI / 2 + Math.sin(t * 0.03 + ph) * 0.5, sx = cx + Math.cos(a) * r * 0.55;
    ctx.save(); ctx.beginPath(); ctx.arc(cx * k, -hb * k, r * k, Math.PI, 0); ctx.clip();
    ctx.fillStyle = '#121418'; ctx.beginPath(); ctx.moveTo((sx - r * 0.13) * k, -hb * k); ctx.lineTo((cx + Math.cos(a) * r * 1.1 - r * 0.13) * k, (-hb + Math.sin(a) * r * 1.1) * k); ctx.lineTo((cx + Math.cos(a) * r * 1.1 + r * 0.13) * k, (-hb + Math.sin(a) * r * 1.1) * k); ctx.lineTo((sx + r * 0.13) * k, -hb * k); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.translate(cx * k, (-hb - r * 0.25) * k); ctx.rotate(a + Math.PI / 2); ctx.fillStyle = rgba([220, 218, 210]); ctx.fillRect(-r * 0.09 * k, -r * 0.75 * k, r * 0.18 * k, r * 0.65 * k); ctx.restore();
    ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = lw(k, 0.08); for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.ellipse(cx * k, -hb * k, r * k, r * i / 4 * k, 0, Math.PI, 0); ctx.stroke(); }
    avlight(ctx, cx, -hb - r - 0.6, k, t, ph);
  };
  dome(-6, 8 + L * 0.8, 5, 0);
  if (L >= 3) dome(13, 5.5, 3.5, 2);
  if (L >= 2) { truss(ctx, -21, 0, -21, -9, 1.2, k, C.steelD); dish(ctx, -21, -12, 3.4, k, -0.9); }
  if (L >= 5) { block(ctx, 6, -6, 12, 6, mix(C.graphite, C.bone, 0.4), k); windows(ctx, 7, -4, 5, 2.2, k, 1.2, 0.8, 3); }
  lamp(ctx, 22, 7, k);
};

// ---------------------------------------------------------------- Metal mine: headframes, hoist house, conveyor, mill, stockpiles
B.mine = (ctx, L, k, t) => {
  apron(ctx, -30, 30, k);
  // ore stockpiles to the left, growing
  for (let i = 0; i < 1 + Math.min(3, Math.floor(L / 6)); i++) {
    const x = -27 + i * 6.5, h = 4 + Math.min(6, L * 0.25) - i * 0.4;
    if (style() >= 5) {                                    // v5+: real stockpiles, straight sides at the angle of repose
      const cx = x + 3.5, hw = h / 0.75, top = 0.9;
      ctx.fillStyle = rgba([92, 86, 78]); ctx.beginPath(); ctx.moveTo((cx - hw) * k, 0); ctx.lineTo((cx - top) * k, -h * k); ctx.lineTo((cx + top * 0.3) * k, -h * 1.02 * k); ctx.lineTo(cx * k, 0); ctx.fill();
      ctx.fillStyle = rgba([58, 54, 50]); ctx.beginPath(); ctx.moveTo(cx * k, 0); ctx.lineTo((cx + top * 0.3) * k, -h * 1.02 * k); ctx.lineTo((cx + top) * k, -h * k); ctx.lineTo((cx + hw) * k, 0); ctx.fill();
      if (style() === 5 && detail(k) > 0.2) for (let j = 0; j < h * 14; j++) {        // rubble (v5 only)
        const u = hash(i * 131 + j), v = hash(i * 71 + j * 3), yy = -v * h, half = hw * (1 + yy / h), xx = cx - half + u * half * 2;
        ctx.fillStyle = hash(j + i) > 0.5 ? 'rgba(150,142,130,0.35)' : 'rgba(20,18,16,0.35)'; ctx.fillRect(xx * k, yy * k, Math.max(1, 0.18 * k), Math.max(1, 0.12 * k));
      }
      truss(ctx, cx - 0.2, -h - 0.6, cx + 9, -2.5, 0.7, k, C.steelD);          // radial stacker feeding the pile
    } else {
    const g = ctx.createLinearGradient(x * k, 0, (x + 7) * k, 0); g.addColorStop(0, rgba([128, 108, 88])); g.addColorStop(0.6, rgba([96, 80, 66])); g.addColorStop(1, rgba([62, 52, 44]));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo((x - 1) * k, 0); ctx.quadraticCurveTo((x + 3.5) * k, -h * 2 * k, (x + 8) * k, 0); ctx.fill();
    }
  }
  // headframe(s): an A-frame lattice with sheave wheels that turn while the hoist runs
  const nh = L >= 10 ? 2 : 1;
  for (let i = 0; i < nh; i++) {
    const hx = -6 + i * 11, hh = 20 + Math.min(10, L * 0.5) - i * 3;
    truss(ctx, hx - 3, 0, hx, -hh, 1.3, k, C.steelD); truss(ctx, hx + 3, 0, hx, -hh, 1.3, k, C.steelD); truss(ctx, hx + 9, 0, hx + 0.5, -hh + 1, 1, k, shade(C.steelD, 0.85));
    for (const [dx, r] of [[-0.8, 1.6], [1.2, 1.4]]) { ctx.save(); ctx.translate((hx + dx) * k, (-hh - 0.6) * k); ctx.rotate(t * 0.8 * (dx < 0 ? 1 : -1));
      ctx.strokeStyle = rgba(C.steel); ctx.lineWidth = lw(k, 0.25); ctx.beginPath(); ctx.arc(0, 0, r * k, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); for (let s = 0; s < 6; s++) { const a = s * Math.PI / 3; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k); } ctx.stroke(); ctx.restore(); }
    cable(ctx, hx + 1.2, -hh - 0.6, hx + 9.5, -6, k, 0.2, [40, 42, 46], 0.08);
    avlight(ctx, hx, -hh - 2.6, k, t, i);
  }
  // hoist house, conveyor up to the mill, the mill with its stacks (from level 5), and a haul truck shuttling
  block(ctx, 4, -7, 8, 7, mix(C.graphite, C.rust, 0.25), k); windows(ctx, 5, -5, 3, 2.2, k, 1, 0.7, 2);
  if (L >= 5) {
    truss(ctx, 12, -3, 18, -13, 1, k, C.steelD);
    block(ctx, 17, -16, 13, 16, mix(C.graphite, C.rust, 0.18), k); windows(ctx, 18.5, -12, 4, 2.6, k, 1.2, 0.8, 5);
    stripe(ctx, 17, -15, 13, 0.35, k);
    for (const [x, h] of [[21, 9], [25, 12]]) { cylV(ctx, x, -16, 1.2, h, C.steelD, k, {}); }
  }
  const u = (Math.sin(t * 0.18) + 1) / 2, tx = -20 + u * 20;
  block(ctx, tx - 3, -2.6, 4, 1.8, C.hazard, k); block(ctx, tx + 1, -3.2, 1.8, 2.4, C.graphite, k);
  ctx.fillStyle = '#121212'; for (const wx of [tx - 2, tx + 1.8]) { ctx.beginPath(); ctx.arc(wx * k, -0.7 * k, 0.75 * k, 0, Math.PI * 2); ctx.fill(); }
  lamp(ctx, 29, 7, k);
};

// ---------------------------------------------------------------- Fuel plant: electrolysis hall, propellant spheres, columns, flare
B.fuel = (ctx, L, k, t) => {
  apron(ctx, -32, 32, k);
  // pipe rack along the back
  ctx.fillStyle = rgba(C.steelD); for (let x = -28; x <= 26; x += 6) ctx.fillRect((x - 0.15) * k, -5 * k, 0.3 * k, 5 * k);
  pipe(ctx, -28, -4.6, 26, -4.6, k, 0.35, C.steel); pipe(ctx, -28, -3.6, 26, -3.6, k, 0.3, mix(C.steel, C.fuel, 0.4));
  // the electrolysis hall: a long low building with roof vents
  block(ctx, -30, -7, 16, 7, mix(C.graphite, C.bone, 0.45), k); windows(ctx, -29, -5, 6, 2.4, k, 1.2, 0.7, 6);
  for (let i = 0; i < 3; i++) cylV(ctx, -27 + i * 5, -7, 1.4, 1.2, C.steelD, k, {});
  // propellant spheres on their column rings (Horton spheres), one more every few levels
  const ns = Math.min(3, 1 + Math.floor(L / 4));
  for (let i = 0; i < ns; i++) horton(ctx, -7 + i * 10, 4.2 + Math.min(1.4, L * 0.08), k, t);
  // distillation columns from level 8, a cooling tower from level 15
  if (L >= 8) for (const [x, h] of L >= 25 ? [[18, 30], [22, 38]] : [[20, 30]]) { cylV(ctx, x, 0, 2.6, h, mix(C.steel, C.bone, 0.45), k, { seg: 5, dome: 0.4 }); for (let y = 6; y < h; y += 6) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 2) * k, -y * k, 4 * k, lw(k, 0.25)); } }
  // the flare stack: tall and thin, guyed, a steady flame (smoke from a fixed point)
  const fx = 28, fh = 34 + Math.min(4, L / 6) * 3;
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((fx - 0.35) * k, -fh * k, 0.7 * k, fh * k);
  cable(ctx, fx, -fh * 0.7, fx - 9, 0, k, 0.2, [90, 94, 100], 0.04); cable(ctx, fx, -fh * 0.7, fx + 4, 0, k, 0.2, [90, 94, 100], 0.04);
  const fl = 1 + Math.sin(t * 9.3) * 0.12 + Math.sin(t * 23.7) * 0.07, h = 3.4 * fl;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const [w, hh, c] of [[0.9, 1, 'rgba(255,110,40,0.55)'], [0.6, 0.72, 'rgba(255,170,70,0.75)'], [0.32, 0.42, 'rgba(255,240,200,0.95)']]) {
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo((fx - w) * k, -fh * k); ctx.quadraticCurveTo((fx - w) * k, (-fh - h * hh * 0.6) * k, (fx + 0.8) * k, (-fh - h * hh) * k); ctx.quadraticCurveTo((fx + w) * k, (-fh - h * hh * 0.5) * k, (fx + w) * k, -fh * k); ctx.fill();
  }
  ctx.restore();
  avlight(ctx, fx, -fh + 2, k, t, 0.5);
};
export function horton(ctx, x, r, k, t) {
  const cy = -r * 1.8, lw2 = Math.max(0.15, r * 0.09);
  for (const f of [-0.6, 0, 0.6]) { ctx.fillStyle = rgba(shade(C.steelD, 0.7)); ctx.fillRect((x + f * r - lw2) * k, cy * k, lw2 * 2 * k, -cy * k); }
  sphere(ctx, x, cy, r, C.bone, k);
  ctx.save(); ctx.beginPath(); ctx.arc(x * k, cy * k, r * k, 0, Math.PI * 2); ctx.clip();
  ctx.strokeStyle = 'rgba(60,68,78,0.3)'; ctx.lineWidth = lw(k, r * 0.025);
  for (const la of [-0.6, -0.25, 0.25, 0.6]) { const hw = Math.sqrt(1 - la * la) * r; ctx.beginPath(); ctx.ellipse(x * k, (cy + la * r) * k, hw * k, hw * 0.12 * k, 0, 0, Math.PI); ctx.stroke(); }
  ctx.fillStyle = rgba(C.fuel, 0.85); ctx.fillRect((x - r) * k, (cy - r * 0.05) * k, 2 * r * k, r * 0.1 * k);
  ctx.restore();
  for (const f of [-0.97, -0.33, 0.33, 0.97]) { ctx.fillStyle = rgba(C.steel); ctx.fillRect((x + f * r - lw2) * k, cy * k, lw2 * 2 * k, -cy * k); }
  ctx.strokeStyle = rgba(C.steel); ctx.lineWidth = lw(k, r * 0.03);
  for (const [a, b] of [[-0.97, -0.33], [-0.33, 0.33], [0.33, 0.97]]) { ctx.beginPath(); ctx.moveTo((x + a * r) * k, (cy + r * 0.6) * k); ctx.lineTo((x + b * r) * k, -0.3 * k); ctx.moveTo((x + b * r) * k, (cy + r * 0.6) * k); ctx.lineTo((x + a * r) * k, -0.3 * k); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(70,78,88,0.9)'; ctx.lineWidth = lw(k, r * 0.04); ctx.beginPath(); ctx.moveTo((x + r) * k, cy * k); ctx.bezierCurveTo((x + r * 1.08) * k, (cy - r * 0.5) * k, (x + r * 0.7) * k, (cy - r * 0.95) * k, (x + r * 0.12) * k, (cy - r * 1.02) * k); ctx.stroke();
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - r * 0.26) * k, (cy - r * 1.04) * k, r * 0.52 * k, r * 0.06 * k);
}

// ---------------------------------------------------------------- Solar farm: single-axis trackers that follow the sun, a substation
B.solar = (ctx, L, k, t, o) => {
  // big single-axis trackers in two staggered rows, panels turned toward the sun on torque tubes; more trackers with level
  const n = Math.min(6, 2 + Math.floor(L / 4)), sun = o.sunAngle ?? 0.38;
  ctx.fillStyle = rgba([66, 72, 60]); ctx.fillRect(-32 * k, 0, 64 * k, 0.7 * k);
  const tracker = (x, y, sc) => {
    ctx.save(); ctx.translate(x * k, y * k);
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-0.18 * sc * k, -2.4 * sc * k, 0.36 * sc * k, 2.4 * sc * k);              // pile
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-0.5 * sc * k, -2.7 * sc * k, 1 * sc * k, 0.4 * sc * k);                  // drive
    ctx.translate(0, -2.6 * sc * k); ctx.rotate(-sun);
    const w = 8.5 * sc, h = 1.0 * sc;
    const g = ctx.createLinearGradient(-w / 2 * k, -h * k, w / 2 * k, h * k); g.addColorStop(0, rgba(mix(C.cell, [96, 118, 170], 0.45))); g.addColorStop(0.5, rgba(C.cell)); g.addColorStop(1, rgba(shade(C.cell, 0.7)));
    ctx.fillStyle = g; ctx.fillRect(-w / 2 * k, -h / 2 * k, w * k, h * k);
    if (detail(k) > 0.1) { ctx.fillStyle = 'rgba(170,190,230,0.22)'; for (let i = 1; i < 8; i++) ctx.fillRect((-w / 2 + i * w / 8) * k, -h / 2 * k, lw(k, 0.04), h * k); }
    ctx.fillStyle = 'rgba(220,230,245,0.35)'; ctx.fillRect(-w / 2 * k, -h / 2 * k, w * k, lw(k, 0.08));        // lit top edge
    ctx.fillStyle = rgba(shade(C.steel, 0.9)); ctx.fillRect(-w / 2 * k, h / 2 * k, w * k, lw(k, 0.12));            // frame
    ctx.restore();
  };
  for (let i = 0; i < n; i++) tracker(-25 + i * 8.8, -3.2, 0.78);           // back row, a little smaller
  for (let i = 0; i < n; i++) tracker(-21 + i * 8.8, 0, 1);
  // inverter skid, substation transformer with insulators, a lattice pylon taking the power away; batteries from level 10
  block(ctx, 23, -4.5, 6, 4.5, C.graphite, k); for (let i = 0; i < 3; i++) { ctx.fillStyle = rgba([150, 120, 90]); ctx.fillRect((24 + i * 1.8) * k, -6 * k, 0.4 * k, 1.5 * k); }
  truss(ctx, 30, 0, 30, -16, 1.4, k, C.steelD); ctx.fillStyle = rgba(C.steelD); ctx.fillRect(27.5 * k, -15 * k, 5 * k, 0.35 * k);
  if (L >= 10) for (let i = 0; i < 2; i++) { block(ctx, 14 + i * 4.6, -2.6, 4.4, 2.6, C.bone, k); stripe(ctx, 14 + i * 4.6, -2, 4.4, 0.15, k); }
  fence(ctx, -32, 32, k);
};
// ---------------------------------------------------------------- Tracking Station: a DSN-style big dish on a wheel-and-track mount, smaller dishes, ops
B.track = (ctx, L, k, t) => {
  apron(ctx, -30, 30, k);
  block(ctx, -29, -6, 15, 6, mix(C.graphite, C.bone, 0.5), k); windows(ctx, -28, -4.2, 6, 2.3, k, 1.3, 0.8, 7); stripe(ctx, -29, -5.4, 15, 0.3, k);
  pipe(ctx, -17, -6, -17, -11, k, 0.15, C.steel); pipe(ctx, -19, -6, -19, -9, k, 0.15, C.steel);
  const big = 9 + Math.min(L, 15) * 0.55, el = -0.75 + Math.sin(t * 0.05) * 0.3;
  const dishOn = (x, r, ph) => {
    // the alidade: a pyramidal pedestal frame on a ring track
    const ph2 = r * 1.1;
    ctx.fillStyle = rgba(shade(C.concrete, 0.8)); ctx.fillRect((x - r * 0.75) * k, -0.9 * k, r * 1.5 * k, 0.9 * k);
    truss(ctx, x - r * 0.6, -0.9, x, -ph2, Math.max(0.5, r * 0.12), k, C.steelD); truss(ctx, x + r * 0.6, -0.9, x, -ph2, Math.max(0.5, r * 0.12), k, C.steelD);
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - r * 0.25) * k, (-ph2 - r * 0.15) * k, r * 0.5 * k, r * 0.3 * k);
    dish(ctx, x, -ph2 - r * 0.1, r, k, el + ph, mix(C.bone, [255, 255, 255], 0.05));
  };
  dishOn(4, big * 0.5, 0);
  if (L >= 5) dishOn(19, big * 0.32, 0.05);
  if (L >= 10) dishOn(27, big * 0.22, 0.08);
  avlight(ctx, 4, -big * 1.1, k, t, 0);
  lamp(ctx, -12, 7, k);
};

// ---------------------------------------------------------------- Storage Yard: tank farm in a bund, warehouse, container stacks
B.store = (ctx, L, k, t) => {
  apron(ctx, -32, 32, k);
  block(ctx, -30, -8, 16, 8, mix(C.graphite, C.bone, 0.4), k);
  for (let i = 0; i < 3; i++) { ctx.fillStyle = rgba(shade(C.steel, 0.8)); ctx.fillRect((-28.5 + i * 5) * k, -5.4 * k, 3.8 * k, 5.4 * k); ctx.fillStyle = 'rgba(0,0,0,0.2)'; for (let y = 0.6; y < 5.4; y += 0.6) ctx.fillRect((-28.5 + i * 5) * k, -y * k, 3.8 * k, lw(k, 0.05)); }
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-30.4 * k, -8.6 * k, 16.8 * k, 0.6 * k);
  // the bund wall and vertical tanks (more and taller with level)
  ctx.fillStyle = rgba(shade(C.concrete, 0.85)); ctx.fillRect(-12 * k, -1.4 * k, 26 * k, 1.4 * k);
  const nt = Math.min(4, 1 + Math.floor(L / 3)), th = 8 + Math.min(10, L * 0.6);
  for (let i = 0; i < nt; i++) { cylV(ctx, -8 + i * 6.5, -1.4, 5, th, C.bone, k, { seg: th / 3, dome: 0.25 }); ctx.fillStyle = rgba(i % 2 ? C.fuel : C.steel, 0.8); ctx.fillRect((-10.5 + i * 6.5) * k, (-1.4 - th * 0.75) * k, 5 * k, lw(k, 0.35)); }
  // container stacks (metal stores) from level 5, a big sphere from level 20
  if (L >= 5) for (let i = 0; i < Math.min(6, L - 4); i++) { const c = i % 3, r = Math.floor(i / 3); block(ctx, 17 + c * 4.6, -2.6 - r * 2.6, 4.4, 2.6, [[110, 80, 60], [70, 90, 110], [150, 140, 120]][(i * 2) % 3], k); }
  if (L >= 20) sphere(ctx, 26, -9, 6.5, C.bone, k);
  fence(ctx, -12, 14, k);
};

// ---------------------------------------------------------------- Salvage Yard: recovered stage sections, a magnet crane, a baler
B.salvage = (ctx, L, k, t) => {
  ctx.fillStyle = rgba([62, 58, 52]); ctx.fillRect(-32 * k, 0, 64 * k, 0.8 * k);
  // scrap: stage sections lying on their sides, a nose cone, an engine bell, piled
  const pile = (x, s) => {
    cylH(ctx, x, -1.6 * s, 9 * s, 3.2 * s, mix(C.bone, C.rust, 0.25), k, { seg: 3 * s, end: 'right' });
    ctx.fillStyle = 'rgba(60,40,30,0.35)'; ctx.fillRect((x + 1) * k, (-3.2 * s) * k, 3 * s * k, 1.2 * s * k);
    bell(ctx, x + 10 * s, -3 * s, 0.8 * s, 2 * s, 2.8 * s, k);
    cylH(ctx, x + 2 * s, -4.6 * s, 5 * s, 2.6 * s, mix(C.carbon, C.rust, 0.2), k, {});
  };
  pile(-30, 1.35); if (L >= 5) pile(-14, 1.1); if (L >= 10) { ctx.save(); ctx.translate(0, -4.4 * k); pile(-27, 0.9); ctx.restore(); }
  // the gantry crane with a magnet, travelling
  const cx = 6 + Math.sin(t * 0.12) * 4;
  truss(ctx, 4, 0, 4, -14, 1.2, k, C.steelD); truss(ctx, 26, 0, 26, -14, 1.2, k, C.steelD); truss(ctx, 2, -14.5, 28, -14.5, 1.4, k, C.hazard);
  cable(ctx, cx, -14, cx, -7, k, 0, [40, 40, 40], 0.08); ctx.fillStyle = rgba(C.graphite); ctx.fillRect((cx - 1.2) * k, -7 * k, 2.4 * k, 0.8 * k);
  // the baler and its output cubes
  block(ctx, 14, -6, 8, 6, mix(C.graphite, C.hazard, 0.15), k); hazard(ctx, 14, -6, 8, 0.6, k);
  for (let i = 0; i < Math.min(5, 1 + Math.floor(L / 4)); i++) block(ctx, 23 + (i % 3) * 2.2, -2 - Math.floor(i / 3) * 2, 2, 2, [92, 86, 80], k);
  fence(ctx, -32, 32, k);
};

// ---------------------------------------------------------------- Launch Complex: landing pads with reusable lifters, a blockhouse, tanks
B.complex = (ctx, L, k, t) => {
  apron(ctx, -32, 32, k);
  const pads = L ? [[0], [-14, 14], [-20, 0, 20], [-24, -8, 8, 24]][Math.min(4, L) - 1] : [];
  if (!L) { ctx.strokeStyle = rgba(C.orange, 0.5); ctx.setLineDash([lw(k, 1), lw(k, 1)]); ctx.lineWidth = lw(k, 0.2); for (const x of [-14, 14]) { ctx.beginPath(); ctx.ellipse(x * k, -0.3 * k, 6 * k, 0.8 * k, 0, 0, Math.PI * 2); ctx.stroke(); } ctx.setLineDash([]); stencil(ctx, 'RESERVED', 0, -4, k, 1.6, [200, 196, 186], 0.7, 'center'); return; }
  for (const x of pads) {
    // the pad: a concrete disc with a painted ring and an X, the lifter standing on it
    ctx.fillStyle = rgba(shade(C.concrete, 1.1)); ctx.beginPath(); ctx.ellipse(x * k, -0.2 * k, 6.5 * k, 1 * k, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(240,240,236,0.6)'; ctx.lineWidth = lw(k, 0.12); ctx.beginPath(); ctx.ellipse(x * k, -0.2 * k, 4.5 * k, 0.65 * k, 0, 0, Math.PI * 2); ctx.stroke();
    lifter(ctx, x, k, t);
  }
  block(ctx, 27, -5, 5, 5, C.graphite, k); windows(ctx, 27.6, -3.4, 2, 1.8, k, 1, 0.6, 2);
  sphere(ctx, -29, -3.2, 3, C.bone, k);
};
function lifter(ctx, x, k, t) {
  const H = 16, D = 2.6;
  for (const s of [-1, 1]) { ctx.strokeStyle = rgba(C.carbon); ctx.lineWidth = lw(k, 0.22); ctx.beginPath(); ctx.moveTo((x + s * D / 2) * k, -3 * k); ctx.lineTo((x + s * 3) * k, -0.2 * k); ctx.stroke(); }
  bell(ctx, x, -2, 0.6, 1.4, 1.6, k);
  cylV(ctx, x, -2.2, D, H - 4, C.bone, k, { seg: 3 });
  stripe(ctx, x - D / 2, -H * 0.62, D, 0.25, k);
  ctx.fillStyle = rgba(C.carbon); ctx.fillRect((x - D / 2) * k, (-H + 2) * k, D * k, 1.6 * k);
  ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.moveTo((x - D / 2) * k, (-H + 2) * k); ctx.lineTo(x * k, (-H - 0.6) * k); ctx.lineTo((x + D / 2) * k, (-H + 2) * k); ctx.fill();
  for (const s of [-1, 1]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x + s * (D / 2 + 0.6) - 0.3) * k, (-H + 2.4) * k, 0.6 * k, 1 * k); }   // grid fins
  navLight(ctx, x, -H - 0.8, k, 'strobe', t, x * 0.1);
}

// ---------------------------------------------------------------- Launch pad (base view): hardstand, mount, tower, arms, water tower, masts, spheres
B.pad = (ctx, L, k, t, o) => {
  const rh = o.rocketH || 30, th = Math.min(120, rh + 8);
  // the hardstand and flame trench
  ctx.fillStyle = rgba(shade(C.concrete, 0.95)); ctx.beginPath(); ctx.moveTo(-31 * k, 0); ctx.lineTo(-24 * k, -4 * k); ctx.lineTo(24 * k, -4 * k); ctx.lineTo(31 * k, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-5 * k, -4 * k, 10 * k, 4 * k);
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-4 * k, -5.2 * k, 8 * k, 1.2 * k);
  // water tower for the deluge (level 2+), a lightning mast pair with catenary (level 3+), propellant spheres (level 2+)
  if (L >= 2) { truss(ctx, 26, -4, 26, -24, 1.6, k, C.steelD); sphere(ctx, 26, -27, 3.4, C.bone, k); stencil(ctx, 'H2O', 26, -27, k, 1.2, [80, 80, 80], 0.8, 'center'); }
  if (L >= 2) horton(ctx, -26, 2.6, k, t);
  if (L >= 3) { for (const x of [-20, 20]) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 0.2) * k, -(th + 10) * k, 0.4 * k, (th + 10) * k); } cable(ctx, -20, -(th + 10), 20, -(th + 10), k, 8, [130, 134, 140], 0.05); }
  // the service tower: lattice with floors, hammerhead crane, three arms reaching the rocket
  const X0 = -12, X1 = -7;
  ctx.fillStyle = rgba(shade(C.graphite, 0.8)); ctx.fillRect((X0 + 1) * k, -th * k, (X1 - X0 - 2) * k, th * k);
  truss(ctx, X0, -4, X0, -th, 0.8, k, C.steelD); truss(ctx, X1, -4, X1, -th, 0.8, k, C.steelD);
  ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.18); ctx.beginPath(); for (let y = 4; y < th; y += 5) { ctx.moveTo(X0 * k, -y * k); ctx.lineTo(X1 * k, -(y + 5) * k); ctx.moveTo(X1 * k, -y * k); ctx.lineTo(X0 * k, -(y + 5) * k); } ctx.stroke();
  for (let y = 9; y < th; y += 9) { ctx.fillStyle = rgba(C.steel); ctx.fillRect((X0 - 0.4) * k, -y * k, (X1 - X0 + 0.8) * k, 0.35 * k); if (night() > 0.3) { ctx.fillStyle = rgba(C.warm, 0.8); ctx.fillRect((X1 - 0.5) * k, (-y + 0.4) * k, 0.4 * k, 0.3 * k); } }
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((X0 - 2) * k, (-th - 1) * k, 14 * k, 1 * k); ctx.fillRect((X0 + 2) * k, (-th - 4.5) * k, 0.6 * k, 4.5 * k);
  avlight(ctx, X0 + 2.3, -th - 5, k, t, 0);
  for (const [f, crew] of [[0.35, false], [0.68, false], [0.9, true]]) {
    const ay = -Math.min(th - 3, rh * f + 4);
    ctx.fillStyle = rgba(crew ? C.bone : C.steelD); ctx.fillRect(X1 * k, (ay - (crew ? 1.4 : 0.8)) * k, (-1.5 - X1) * k, (crew ? 1.4 : 0.8) * k);
    if (!crew) cable(ctx, X1 + 0.5, ay, -1.6, ay + 0.6, k, 1.2, [24, 24, 26], 0.15);
  }
  // the rocket (drawn by the caller), the launch mount's hold-downs
  if (o.drawRocket) { ctx.save(); ctx.translate(0, -5.2 * k); o.drawRocket(ctx, k); ctx.restore(); }
  for (const s of [-1, 1]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect((s * 2.6 - 0.4) * k, -6 * k, 0.8 * k, 0.8 * k); }
  lamp(ctx, -30, 9, k); lamp(ctx, 30, 9, k);
};

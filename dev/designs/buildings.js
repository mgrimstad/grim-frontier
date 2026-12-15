// Proposed: the Terra space center buildings. Drawn in metres on a ground line at y = 0, each inside a ~64 m wide plot.
// References: the Vehicle Assembly Building and LC-39 at Kennedy, Starbase's tank farm and chopsticks, the Goldstone
// Deep Space Network dishes, Kiruna and Pilbara mine headframes, utility-scale single-axis solar farms, rocket
// boneyards. The language: concrete aprons and fences ground every building; structure is graphite steel; the
// program's off-white is kept for the hero buildings (Assembly Hall, Observatory dome, tanks); one orange stripe per
// building at most; warm windows and red aviation lights at night; everything grows visibly with its level.
import { mark, C, rgba, mix, shade, lw, detail, cylH, cylV, sphere, block, foil, truss, radiator, solarWing, dish, port, navLight, windows, stencil, stripe, ring, pipe, cable, greeble, hash, night, bell, hazard, style, vapor, truck, person, time, route, vehicle, hose, glow as glowC } from '../kit.js';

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
  if (type === 'mine') {                                      // a flatbed brings steel and supplies to the shaft collar; a shift walks in
    const r = route(T, [{ x: 34, wait: 2 }, { x: -9.5, wait: 5 }], 4); vehicle(ctx, r.x, k, r.dir, 'flat', 0);
    if (r.leg === 0 && r.at !== 1 || r.at === 1 && r.u < 0.6) { ctx.fillStyle = rgba(C.steel); ctx.fillRect((r.x - 4.4 * r.dir) * k, -2.1 * k, 4.6 * r.dir * k, 0.9 * k); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect((r.x - 4.4 * r.dir) * k, -1.7 * k, 4.6 * r.dir * k, lw(k, 0.06)); }
    crew(-1, -13, 4, 0); crew(1, -13, 4, 1.5); return;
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
    // inside: a stage being built in its stand, work platforms at each level, an overhead bridge crane travelling with
    // its hook, two robot arms working the stage (weld sparks now and then) and a lit work zone
    { const T1 = time(), cx = dx + dw / 2, sh = dh * 0.75;
      ctx.save(); ctx.beginPath(); ctx.rect(dx * k, -dh * k, dw * k, dh * k); ctx.clip();
      if (night() < 0.3) { const wl = ctx.createLinearGradient(0, -dh * k, 0, 0); wl.addColorStop(0, 'rgba(255,236,200,0.12)'); wl.addColorStop(1, 'rgba(255,236,200,0)'); ctx.fillStyle = wl; ctx.fillRect(dx * k, -dh * k, dw * k, dh * k); }
      // platforms either side of the stage
      for (let y = 4; y < sh; y += 5) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect(dx * k, -y * k, (dw / 2 - 1.9) * k, lw(k, 0.22)); ctx.fillRect((cx + 1.9) * k, -y * k, (dw / 2 - 1.9) * k, lw(k, 0.22));
        ctx.strokeStyle = rgba(C.hazard, 0.7); ctx.lineWidth = lw(k, 0.06); ctx.beginPath(); ctx.moveTo(dx * k, -(y + 0.8) * k); ctx.lineTo((cx - 1.9) * k, -(y + 0.8) * k); ctx.moveTo((cx + 1.9) * k, -(y + 0.8) * k); ctx.lineTo((dx + dw) * k, -(y + 0.8) * k); ctx.stroke(); }
      // the stage, its stand, and a section waiting to be stacked on top
      cylV(ctx, cx, 0, 3.2, sh, C.bone, k, {}); ctx.fillStyle = rgba(C.carbon); ctx.fillRect((cx - 1.6) * k, -sh * k, 3.2 * k, sh * 0.08 * k);
      ctx.fillStyle = rgba(C.steelD); ctx.fillRect((cx - 2.2) * k, -1.2 * k, 4.4 * k, 1.2 * k);
      // bridge crane: a girder across the top, the trolley moving along it, the hook block and a lifted section
      const ct = (Math.sin(T1 * 0.11 + i) + 1) / 2, tx = dx + 1 + ct * (dw - 2), hookY = dh - 1.8 - (dh - sh - 4) * (0.5 + 0.5 * Math.sin(T1 * 0.07 + i));
      ctx.fillStyle = rgba(C.hazard); ctx.fillRect(dx * k, -(dh - 1.2) * k, dw * k, 0.6 * k);
      ctx.fillStyle = rgba(C.graphite); ctx.fillRect((tx - 0.6) * k, -(dh - 0.6) * k, 1.2 * k, 0.9 * k);
      ctx.strokeStyle = rgba(C.steel); ctx.lineWidth = lw(k, 0.06); ctx.beginPath(); ctx.moveTo(tx * k, -(dh - 1.2) * k); ctx.lineTo(tx * k, -hookY * k); ctx.stroke();
      cylV(ctx, tx, -hookY + 2.2, 2.6, 2.2, mix(C.bone, C.steel, 0.2), k, {});
      // robot arms on rails, one each side, welding
      for (const sd of [-1, 1]) {
        const by = 1.2 + ((Math.sin(T1 * 0.2 + sd) + 1) / 2) * (sh - 4), bx = cx + sd * (dw / 2 - 0.4);
        const ex = cx + sd * 1.7, ey = by + 1.2 + Math.sin(T1 * 1.3 + sd) * 0.6, ax2 = (bx + ex) / 2 + sd * 0.4, ay2 = (by + ey) / 2 + 1.2;
        ctx.strokeStyle = rgba(C.orange); ctx.lineWidth = lw(k, 0.3); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bx * k, -by * k); ctx.lineTo(ax2 * k, -ay2 * k); ctx.lineTo(ex * k, -ey * k); ctx.stroke(); ctx.lineCap = 'butt';
        ctx.fillStyle = rgba(C.graphite); ctx.fillRect((bx - 0.3) * k, -(by + 0.3) * k, 0.6 * k, 0.6 * k);
        if (Math.sin(T1 * 7 + sd * 3) > 0.55) { const sg = ctx.createRadialGradient(ex * k, -ey * k, 0, ex * k, -ey * k, 0.9 * k); sg.addColorStop(0, 'rgba(255,250,230,0.95)'); sg.addColorStop(0.3, 'rgba(180,210,255,0.6)'); sg.addColorStop(1, 'rgba(180,210,255,0)'); ctx.fillStyle = sg; ctx.fillRect((ex - 0.9) * k, -(ey + 0.9) * k, 1.8 * k, 1.8 * k); }
      }
      ctx.restore(); }
    // the door works now and then: mostly shut, it telescopes up (amber beacons turning while it moves), stays open a
    // while, and comes back down
    const T0 = time(), cyc = ((T0 / 95 + i * 0.41) % 1 + 1) % 1, ez = x => x * x * (3 - 2 * x);
    const open = cyc < 0.5 ? 0.06 : cyc < 0.62 ? 0.06 + 0.84 * ez((cyc - 0.5) / 0.12) : cyc < 0.84 ? 0.9 : cyc < 0.96 ? 0.9 - 0.84 * ez((cyc - 0.84) / 0.12) : 0.06;
    const moving = (cyc > 0.5 && cyc < 0.62) || (cyc > 0.84 && cyc < 0.96);
    for (let q = 0; q < 7; q++) { const yy = -dh + q * dh / 7 * (1 - open) ; ctx.fillStyle = rgba(shade(C.steel, 0.95 - (q % 2) * 0.08)); ctx.fillRect(dx * k, yy * k, dw * k, (dh / 7) * (1 - open) * k); }
    ctx.strokeStyle = rgba(C.graphite); ctx.lineWidth = lw(k, 0.3); ctx.strokeRect(dx * k, -dh * k, dw * k, dh * k);
    if (moving) for (const bx of [dx - 0.5, dx + dw + 0.5]) { const on = Math.sin(T0 * 9 + bx) > 0; ctx.fillStyle = on ? glowC([255, 170, 40]) : rgba([120, 80, 20]); ctx.fillRect((bx - 0.35) * k, -(dh + 1.4) * k, 0.7 * k, 0.6 * k); }
  }
  // roof: parapet, crane rail, plant, two aviation lights; the program mark high on the face and one stripe
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x0 - 0.4) * k, (-H - 0.8) * k, (W + 0.8) * k, 0.8 * k);
  greeble(ctx, x0 + 4, -H - 3, 10, 2.2, k, 3, C.steelD);
  stripe(ctx, x0, -H + 3, W, 0.5, k);
  // the mark: a small orange chevron over the door
  ctx.fillStyle = rgba(C.orange); ctx.beginPath(); const mx = x0 + W / 2, my = -H + 5.4;          // in the strip of wall above the door(s), clear of the frame
  ctx.moveTo((mx - 1.8) * k, my * k); ctx.lineTo(mx * k, (my - 1.45) * k); ctx.lineTo((mx + 1.8) * k, my * k); ctx.lineTo((mx + 1.2) * k, my * k); ctx.lineTo(mx * k, (my - 0.85) * k); ctx.lineTo((mx - 1.2) * k, my * k); ctx.closePath(); ctx.fill();
  // the name on clear wall: beside a single door, between two
  stencil(ctx, 'ASSEMBLY', nd === 1 ? x0 + 6.4 : mx, -H + 9.6, k, nd === 1 ? 1.2 : 1.4, [80, 80, 80], 0.75, 'center');
  avlight(ctx, x0 + 0.5, -H - 1.2, k, t, 0); avlight(ctx, x0 + W - 0.5, -H - 1.2, k, t, 1);
  lamp(ctx, -29, 8, k); fence(ctx, 18, 32, k);
  // v9 detail: a big painted program mark high on the facade, a stair tower up the left side, roof plant, door rails,
  // girts, a crawlerway in the apron, a lit loading dock in the low bay
  if (style() >= 9) {
    const T = time();
    // the stair tower up the side: a steel frame with a landing at every floor, switchback flights between them with
    // handrails, a lit slit window at each landing, a door at the foot and a small machine room and beacon on top
    { const sx0 = x0 - 3.4, sw = 3.4, sh = H - 2;
      block(ctx, sx0, -sh, sw, sh, mix(C.graphite, C.bone, 0.28), k);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(sx0 * k, -sh * k, 0.5 * k, sh * k);                    // shaded edge
      if (detail(k) > 0.12) {
        const fl = 3;
        for (let y = fl, n = 0; y < sh - 1; y += fl, n++) {
          ctx.fillStyle = rgba(C.steelD); ctx.fillRect((sx0 + 0.3) * k, -y * k, (sw - 0.5) * k, lw(k, 0.16));         // landing
          const l2r = n % 2 === 0, xa = l2r ? sx0 + 0.5 : sx0 + sw - 0.4, xb = l2r ? sx0 + sw - 0.4 : sx0 + 0.5;
          ctx.strokeStyle = rgba(shade(C.steel, 0.9)); ctx.lineWidth = lw(k, 0.14);
          ctx.beginPath(); ctx.moveTo(xa * k, -(y - fl) * k); ctx.lineTo(xb * k, -y * k); ctx.stroke();            // flight
          if (detail(k) > 0.3) {
            ctx.strokeStyle = 'rgba(210,210,206,0.45)'; ctx.lineWidth = lw(k, 0.05);
            ctx.beginPath(); ctx.moveTo(xa * k, -(y - fl + 0.9) * k); ctx.lineTo(xb * k, -(y + 0.9) * k); ctx.stroke();   // handrail
            for (let q = 0; q <= 4; q++) { const f = q / 4, x = xa + (xb - xa) * f, yy = (y - fl) + fl * f; ctx.beginPath(); ctx.moveTo(x * k, -yy * k); ctx.lineTo(x * k, -(yy + 0.9) * k); ctx.stroke(); }
          }
          ctx.fillStyle = night() > 0.3 && hash(n * 7 + 3) < 0.7 ? rgba(C.warm, 0.85) : rgba(C.glass);
          ctx.fillRect((sx0 + sw - 0.9) * k, -(y + 1.2) * k, 0.45 * k, 1.1 * k);                                 // slit window
        }
        ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.12); ctx.beginPath();
        for (const x of [sx0 + 0.15, sx0 + sw - 0.15]) { ctx.moveTo(x * k, 0); ctx.lineTo(x * k, -sh * k); } ctx.stroke();   // frame columns
      }
      ctx.fillStyle = rgba(C.graphite); ctx.fillRect((sx0 + 0.8) * k, -2.3 * k, 1.2 * k, 2.3 * k);                          // door
      block(ctx, sx0 + 0.3, -sh - 1.4, sw - 0.6, 1.4, shade(C.steel, 0.8), k);                                                 // machine room
      avlight(ctx, sx0 + sw / 2, -sh - 1.8, k, t, 2);
    }
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x0 - 0.5) * k, -H * k, (W + 1) * k, 0.7 * k);                        // parapet cap
    for (const fx of [x0 + 6, x0 + 13]) { block(ctx, fx, -H - 1.6, 3, 1.6, shade(C.steel, 0.9), k); vapor(ctx, fx + 1.5, -H - 2, k, 0.5, fx, 0.5, 3); }
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x0 + W - 3) * k, (-H - 9) * k, 0.3 * k, 9 * k); avlight(ctx, x0 + W - 2.85, -H - 9.4, k, t, 1);
    if (detail(k) > 0.25) { ctx.fillStyle = 'rgba(0,0,0,0.08)'; for (let y = 3; y < H; y += 3) ctx.fillRect(x0 * k, -y * k, W * k, lw(k, 0.05)); }
    ctx.fillStyle = rgba(shade(C.concrete, 0.75)); for (const cx of [x0 + W / 2 - 3.5, x0 + W / 2 + 1.5]) ctx.fillRect(cx * k, 0, 2 * k, 1.6 * k);   // crawlerway lanes
    if (L >= 2) { const lx = x0 + W + 9; ctx.fillStyle = rgba(C.graphite); ctx.fillRect(lx * k, -3.6 * k, 4 * k, 3.6 * k); ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.9) : 'rgba(255,214,160,0.35)'; ctx.fillRect(lx * k, -3.9 * k, 4 * k, lw(k, 0.25)); }
    // more of a real high bay: a louvred vent band under the roof, the door's guide rails and its motor house on top,
    // a painted flag-and-mark panel on the shaded side, wind bracing showing on the end wall, personnel doors and a
    // utility pipe rack along the base, a lightning mast, and a forklift and a tug parked on the apron
    if (detail(k) > 0.12) {
      ctx.fillStyle = rgba(shade(C.steel, 0.7)); ctx.fillRect(x0 * k, (-H + 1.2) * k, W * k, 1.3 * k);
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; for (let x = x0 + 0.5; x < x0 + W - 0.3; x += 0.9) ctx.fillRect(x * k, (-H + 1.3) * k, lw(k, 0.18), 1.1 * k);
    }
    for (let i = 0; i < nd; i++) {
      const dx = x0 + (nd === 1 ? W / 2 - dw / 2 : 5 + i * (W - 10 - dw));
      ctx.fillStyle = rgba(C.steelD); ctx.fillRect((dx - 0.5) * k, -(dh + 0.6) * k, 0.4 * k, (dh + 0.6) * k); ctx.fillRect((dx + dw + 0.1) * k, -(dh + 0.6) * k, 0.4 * k, (dh + 0.6) * k);
      block(ctx, dx + dw / 2 - 2, -H - 1.4, 4, 1.4, shade(C.steel, 0.85), k);
    }
    { const pw = 5.2, ph = 5.6, px = nd === 1 ? x0 + W - 7.5 : x0 + W / 2 - pw / 2, py = nd === 1 ? -H + 11 : -H + 12.5;          // the program's mark, big, on a painted panel
      ctx.fillStyle = rgba(mix(C.bone, [255, 255, 255], 0.35)); ctx.fillRect(px * k, py * k, pw * k, ph * k);
      ctx.fillStyle = rgba(C.orange); ctx.fillRect(px * k, (py + ph - 0.7) * k, pw * k, 0.7 * k);
      mark(ctx, px + pw / 2, py + ph * 0.45, 3.4, k); }
    if (detail(k) > 0.25) { ctx.strokeStyle = 'rgba(0,0,0,0.1)'; ctx.lineWidth = lw(k, 0.07); ctx.beginPath();
      for (let y = 0; y < H - 6; y += 8) { ctx.moveTo((x0 + W - 4) * k, -y * k); ctx.lineTo((x0 + W) * k, -(y + 8) * k); ctx.moveTo((x0 + W) * k, -y * k); ctx.lineTo((x0 + W - 4) * k, -(y + 8) * k); } ctx.stroke(); }
    for (const dxp of [x0 + 2.2, x0 + W - 3.4]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect(dxp * k, -2.2 * k, 1.1 * k, 2.2 * k); ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.9) : rgba([220, 210, 180], 0.6); ctx.fillRect((dxp - 0.1) * k, -2.5 * k, 1.3 * k, lw(k, 0.12)); }
    pipe(ctx, x0 - 3, -1.2, x0 + 1.6, -1.2, k, 0.35, C.steelD); pipe(ctx, x0 - 3, -0.6, x0 + 1.6, -0.6, k, 0.25, shade(C.orange, 0.8));
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x0 + 2) * k, (-H - 6) * k, lw(k, 0.18), 6 * k);
    if (L >= 1) { vehicle(ctx, x0 + W + 3, k, -1, 'fork'); }
    if (L >= 3) { truck(ctx, x0 - 8, k, 1, [236, 234, 228]); }
  }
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
  // more of a working observatory: a catwalk with railing round the main dome's drum, a door and ladder, a long low
  // control building beside it with a lit window band, a weather mast with turning cups and a wind vane, an all-sky
  // camera and a seeing monitor on short piers, and a cable trench across the apron
  { const r = 8 + L * 0.8, hb = 5, cx = -6;
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((cx - r - 2) * k, (-hb + 0.4) * k, (2 * r + 4) * k, 0.35 * k);
    if (detail(k) > 0.15) { ctx.strokeStyle = rgba(C.steelD, 0.9); ctx.lineWidth = lw(k, 0.08); ctx.beginPath(); ctx.moveTo((cx - r - 2) * k, (-hb - 0.6) * k); ctx.lineTo((cx + r + 2) * k, (-hb - 0.6) * k);
      for (let x = cx - r - 2; x <= cx + r + 2.01; x += 1.4) { ctx.moveTo(x * k, (-hb + 0.4) * k); ctx.lineTo(x * k, (-hb - 0.6) * k); } ctx.stroke(); }
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect((cx - 1) * k, -2.4 * k, 2 * k, 2.4 * k);
    ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.9) : rgba([220, 210, 180], 0.6); ctx.fillRect((cx - 1.1) * k, -2.7 * k, 2.2 * k, lw(k, 0.12));
    if (detail(k) > 0.25) { ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.07); ctx.beginPath(); const lx = cx + r + 1.4; ctx.moveTo(lx * k, 0); ctx.lineTo(lx * k, (-hb + 0.4) * k); ctx.moveTo((lx + 0.6) * k, 0); ctx.lineTo((lx + 0.6) * k, (-hb + 0.4) * k); for (let y = 0.5; y < hb; y += 0.6) { ctx.moveTo(lx * k, -y * k); ctx.lineTo((lx + 0.6) * k, -y * k); } ctx.stroke(); }
  }
  if (L < 3) { block(ctx, 6, -3.4, 10, 3.4, mix(C.graphite, C.bone, 0.45), k); ctx.fillStyle = rgba(C.steelD); ctx.fillRect(5.8 * k, -3.8 * k, 10.4 * k, 0.4 * k);
    ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.85) : rgba(C.glass); ctx.fillRect(7 * k, -2.5 * k, 7 * k, 1 * k); stencil(ctx, 'CONTROL', 11, -0.6, k, 0.5, [80, 80, 80], 0.8, 'center'); }
  { const mx = 24.5, mh = 9, T = time();
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((mx - 0.1) * k, -mh * k, lw(k, 0.2), mh * k); ctx.fillRect((mx - 1.2) * k, (-mh + 0.4) * k, 2.4 * k, lw(k, 0.12));
    for (let i = 0; i < 3; i++) { const a = T * 4 + i * 2.094, ex = mx + 1.2 + Math.cos(a) * 0.6; ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.arc(ex * k, (-mh + 0.4 + Math.sin(a) * 0.15) * k, Math.max(0.6, 0.22 * k), 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = rgba(C.orange); ctx.beginPath(); ctx.moveTo((mx - 1.2) * k, (-mh + 0.4) * k); ctx.lineTo((mx - 2.3) * k, (-mh + 0.05) * k); ctx.lineTo((mx - 2.3) * k, (-mh + 0.75) * k); ctx.fill();
    avlight(ctx, mx, -mh - 0.3, k, t, 3); }
  for (const [px, h] of [[-19.5, 1.6], [-16, 2.2]]) { block(ctx, px - 0.4, -h, 0.8, h, shade(C.concrete, 0.9), k); }
  ctx.fillStyle = rgba([30, 34, 40]); ctx.beginPath(); ctx.arc(-19.5 * k, -1.6 * k, 0.6 * k, Math.PI, 0); ctx.fill();
  ctx.save(); ctx.translate(-16 * k, -2.2 * k); ctx.rotate(-0.5); ctx.fillStyle = rgba(C.bone); ctx.fillRect(-0.25 * k, -1.6 * k, 0.5 * k, 1.6 * k); ctx.restore();
  ctx.fillStyle = rgba(shade(C.concrete, 0.72)); ctx.fillRect(-12 * k, 0, 16 * k, 0.5 * k);
  lamp(ctx, 22, 7, k);
};

// ---------------------------------------------------------------- Metal mine: headframes, hoist house, conveyor, mill, stockpiles
// v9 mine, after real hard-rock mines (e.g. the concrete production headframes of modern shafts): the hoist house on
// the left winds two ropes up to the sheave deck on top of one clean concrete headframe; ore comes up the shaft in a
// skip, dumps into the headframe bin and rides an enclosed conveyor gallery down into a covered ore store; a second
// gallery carries it on up into the concentrator (mill). A ventilation fan house exhausts the mine's air.
function gallery(ctx, x0, y0, x1, y1, k, bents = true) {
  const h = 1.8, n = Math.max(2, Math.round(Math.abs(x1 - x0) / 5));
  if (bents) for (let i = 1; i < n; i++) { const f = i / n, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f; truss(ctx, x, 0, x, y + 0.2, 0.8, k, C.steelD); }
  ctx.fillStyle = rgba(shade(C.bone, 0.9)); ctx.beginPath(); ctx.moveTo(x0 * k, (y0 - h) * k); ctx.lineTo(x1 * k, (y1 - h) * k); ctx.lineTo(x1 * k, y1 * k); ctx.lineTo(x0 * k, y0 * k); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.12); ctx.beginPath(); ctx.moveTo(x0 * k, y0 * k); ctx.lineTo(x1 * k, y1 * k); ctx.stroke();
  if (detail(k) > 0.25) { ctx.strokeStyle = 'rgba(0,0,0,0.14)'; ctx.lineWidth = lw(k, 0.05); ctx.beginPath(); for (let i = 1; i < n * 3; i++) { const f = i / (n * 3), x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f; ctx.moveTo(x * k, y * k); ctx.lineTo(x * k, (y - h) * k); } ctx.stroke(); }
  ctx.fillStyle = rgba(C.orange); ctx.beginPath(); ctx.moveTo(x0 * k, (y0 - h) * k); ctx.lineTo(x1 * k, (y1 - h) * k); ctx.lineTo(x1 * k, (y1 - h + 0.15) * k); ctx.lineTo(x0 * k, (y0 - h + 0.15) * k); ctx.fill();
}
function mine9(ctx, L, k, t) {
  const T = time(), lv = Math.min(25, L);
  apron(ctx, -31, 31, k);
  // hoist house: a long low building with a clerestory, the winder inside glimpsed through a big window
  block(ctx, -30, -8, 10, 8, mix(C.graphite, C.bone, 0.5), k); ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-30.3 * k, -8.6 * k, 10.6 * k, 0.6 * k);
  ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.85) : rgba(C.glass); ctx.fillRect(-28.5 * k, -6.2 * k, 6.5 * k, 2.6 * k);
  ctx.save(); ctx.beginPath(); ctx.rect(-28.5 * k, -6.2 * k, 6.5 * k, 2.6 * k); ctx.clip(); ctx.fillStyle = rgba(C.orange, 0.85); ctx.beginPath(); ctx.arc(-25.2 * k, -4.6 * k, 1.5 * k, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = lw(k, 0.1); ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = T * 1.2 + i * Math.PI / 2; ctx.moveTo(-25.2 * k, -4.6 * k); ctx.lineTo((-25.2 + Math.cos(a) * 1.5) * k, (-4.6 + Math.sin(a) * 1.5) * k); } ctx.stroke(); ctx.restore();
  stencil(ctx, 'HOIST', -25, -1.6, k, 0.7, [210, 206, 196], 0.8, 'center');
  // ventilation: fan house and evasé stack exhausting warm mine air (from level 10)
  if (lv >= 10) { block(ctx, -19.4, -3.2, 3, 3.2, mix(C.graphite, C.steel, 0.4), k); ctx.fillStyle = rgba(C.steel); ctx.beginPath(); ctx.moveTo(-19 * k, -3.2 * k); ctx.lineTo(-18.6 * k, -9 * k); ctx.lineTo(-16.4 * k, -9.6 * k); ctx.lineTo(-16.4 * k, -3.2 * k); ctx.closePath(); ctx.fill(); vapor(ctx, -17.5, -9.8, k, 1, 4, 0.6, 5); }
  // the headframe: a clean concrete tower, the ore bin bulge, stair windows, the sheave deck on top
  const hx = -12, hw = 6, hh = 22 + lv * 0.5;
  ctx.fillStyle = rgba(mix(C.concrete, C.bone, 0.5)); ctx.fillRect(hx * k, -hh * k, hw * k, hh * k);
  ctx.fillStyle = 'rgba(0,0,0,0.13)'; ctx.fillRect((hx + hw * 0.6) * k, -hh * k, hw * 0.4 * k, hh * k);
  if (detail(k) > 0.2) { ctx.fillStyle = 'rgba(0,0,0,0.1)'; for (let y = 4; y < hh; y += 4) ctx.fillRect(hx * k, -y * k, hw * k, lw(k, 0.06)); }
  for (let y = 5; y < hh - 6; y += 4) { ctx.fillStyle = night() > 0.3 && hash(y) > 0.4 ? rgba(C.warm, 0.85) : rgba(C.glass); ctx.fillRect((hx + 0.6) * k, -y * k, 0.6 * k, 1.4 * k); }
  const by = -hh * 0.55; block(ctx, hx + hw, by - 3, 2.2, 3, mix(C.concrete, C.bone, 0.35), k);                               // ore bin
  block(ctx, hx - 1.3, -4, 1.3, 4, shade(C.bone, 0.9), k); ctx.fillStyle = rgba(C.graphite); ctx.fillRect((hx - 1.1) * k, -2.6 * k, 0.9 * k, 2.6 * k);   // collar house door
  // sheave deck: a steel-clad cap wider than the tower, two sheaves turning in the slot while the skip runs
  block(ctx, hx - 1, -hh - 4.2, hw + 2, 4.2, shade(C.steel, 0.92), k); ctx.fillStyle = rgba(C.orange); ctx.fillRect((hx - 1) * k, (-hh - 4.2) * k, (hw + 2) * k, lw(k, 0.3));
  ctx.fillStyle = '#16181b'; ctx.fillRect((hx - 1) * k, (-hh - 3.4) * k, 2.4 * k, 2.6 * k);
  const run = Math.sin(T * 0.25) > -0.2 ? 1 : 0;
  for (const [dy, r] of [[-2.1, 1.05]]) { ctx.save(); ctx.translate((hx + 0.2) * k, (-hh + dy) * k); ctx.rotate(T * 1.6 * run);
    ctx.strokeStyle = rgba(C.steel); ctx.lineWidth = lw(k, 0.16); ctx.beginPath(); ctx.arc(0, 0, r * k, 0, Math.PI * 2); for (let s2 = 0; s2 < 6; s2++) { const a = s2 * Math.PI / 3; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k); } ctx.stroke(); ctx.restore(); }
  avlight(ctx, hx + hw / 2, -hh - 4.8, k, t, 0); mark(ctx, hx + hw / 2, -hh + 3, 1.3, k); stencil(ctx, 'SHAFT 1', hx + hw / 2, -hh + 5.2, k, 0.7, [70, 70, 70], 0.8, 'center');
  // hoist ropes from the winder up to the sheaves (they run in a fine line, straight: they are under tension)
  ctx.strokeStyle = 'rgba(40,42,46,0.95)'; ctx.lineWidth = Math.max(1, 0.08 * k); ctx.beginPath();
  for (const d of [0, 0.5]) { ctx.moveTo((-22 + d) * k, (-7.5 - d) * k); ctx.lineTo((hx - 0.4) * k, (-hh - 1.9 + d * 0.3) * k); } ctx.stroke();
  // galleries: headframe bin down to the ore store, ore store up to the mill
  const sx0 = -1.5, sx1 = 10.5, sh = 6.5 + Math.min(3, lv * 0.12);
  gallery(ctx, hx + hw + 2.2, by - 1.2, (sx0 + sx1) / 2 - 0.4, -sh + 0.2, k);
  // covered ore store: a gabled shed with ribbed cladding and a ridge vent
  ctx.fillStyle = rgba(shade(C.bone, 0.93)); ctx.beginPath(); ctx.moveTo(sx0 * k, 0); ctx.lineTo(sx0 * k, -sh * 0.55 * k); ctx.lineTo(((sx0 + sx1) / 2) * k, -sh * k); ctx.lineTo(sx1 * k, -sh * 0.55 * k); ctx.lineTo(sx1 * k, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.moveTo(((sx0 + sx1) / 2) * k, -sh * k); ctx.lineTo(sx1 * k, -sh * 0.55 * k); ctx.lineTo(sx1 * k, 0); ctx.lineTo(((sx0 + sx1) / 2) * k, 0); ctx.fill();
  if (detail(k) > 0.2) { ctx.fillStyle = 'rgba(0,0,0,0.08)'; for (let x = sx0 + 0.8; x < sx1; x += 0.8) ctx.fillRect(x * k, -sh * 0.55 * k, lw(k, 0.04), sh * 0.55 * k); }
  ctx.fillStyle = rgba(C.graphite); ctx.fillRect((sx0 + 1) * k, -3.4 * k, 3.6 * k, 3.4 * k); stencil(ctx, 'ORE STORE', (sx0 + sx1) / 2 + 1.5, -2, k, 0.55, [80, 80, 80], 0.8, 'center');
  if (lv >= 5) {
    gallery(ctx, sx1 - 1, -sh * 0.55, 15, -11, k);
    // the concentrator: a tall mill building with a roof monitor, its stacks, and a thickener tank beside it
    block(ctx, 14, -14, 13, 14, mix(C.graphite, C.bone, 0.4), k); ctx.fillStyle = rgba(shade(C.bone, 0.85)); ctx.fillRect(17 * k, -16 * k, 7 * k, 2 * k);
    ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.7) : rgba(C.glass); ctx.fillRect(17.4 * k, -15.6 * k, 6.2 * k, 0.9 * k);
    windows(ctx, 15.4, -10.5, 4, 2.7, k, 1.2, 0.8, 5); stripe(ctx, 14, -12.6, 13, 0.3, k); stencil(ctx, 'MILL', 20.5, -6, k, 0.8, [200, 196, 186], 0.8, 'center');
    for (const [x, h] of [[22, 6], [25, 8]]) { cylV(ctx, x, -14, 1, h, C.steelD, k, {}); vapor(ctx, x, -14 - h - 0.3, k, 0.5, x, 0.5, 3); }
    if (lv >= 10) { const tg = ctx.createLinearGradient(0, -2.6 * k, 0, 0); tg.addColorStop(0, rgba(shade(C.concrete, 1.1))); tg.addColorStop(1, rgba(shade(C.concrete, 0.7))); ctx.fillStyle = tg; ctx.fillRect(27.4 * k, -2.6 * k, 3.6 * k, 2.6 * k); ctx.fillStyle = rgba(C.steelD); ctx.fillRect(29 * k, -3.4 * k, 0.3 * k, 0.8 * k); ctx.fillRect(27.4 * k, -2.9 * k, 3.6 * k, lw(k, 0.12)); }
  }
  lamp(ctx, 30, 7, k);
}
B.mine = (ctx, L, k, t) => {
  if (style() >= 9) return mine9(ctx, L, k, t);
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
  if (style() >= 9) {
    const T = time();
    // ops building: a rooftop antenna farm (yagis, two small dishes), a lit entrance canopy, the site's name; a cable
    // trench running out to the pedestals; a weather mast whose cups turn with the wind; a radome from level 10
    ctx.fillStyle = rgba(C.steelD); for (const x of [-27, -24.5]) { ctx.fillRect(x * k, -9 * k, 0.12 * k, 3 * k); for (let i = 0; i < 4; i++) ctx.fillRect((x - 0.5) * k, (-8.8 + i * 0.5) * k, 1 * k, lw(k, 0.06)); }
    dish(ctx, -21.5, -7, 0.8, k, -0.9); dish(ctx, -19.6, -6.9, 0.6, k, -0.4);
    ctx.fillStyle = rgba(shade(C.bone, 0.9)); ctx.fillRect(-15.5 * k, -3.2 * k, 2.6 * k, 0.25 * k); ctx.fillStyle = night() > 0.3 ? 'rgba(255,236,200,0.9)' : rgba(C.glass); ctx.fillRect(-15 * k, -2.9 * k, 1.6 * k, 2.9 * k);
    mark(ctx, -27.6, -3.3, 0.7, k); stencil(ctx, 'GF TRACKING', -26.8, -3.3, k, 0.55, [200, 196, 186], 0.85);
    ctx.fillStyle = rgba(shade(C.concrete, 0.7)); ctx.fillRect(-14 * k, 0.25 * k, 41 * k, 0.3 * k);
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-11 * k, -10 * k, 0.15 * k, 10 * k); ctx.save(); ctx.translate(-10.93 * k, -10.2 * k);
    for (let i = 0; i < 3; i++) { const a = T * 4 + i * 2.094; ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.arc(Math.cos(a) * 0.5 * k, Math.sin(a) * 0.12 * k, 0.14 * k, 0, Math.PI * 2); ctx.fill(); } ctx.restore();
    ctx.save(); ctx.translate(-10.4 * k, -8 * k); ctx.rotate(Math.sin(T * 0.3) * 0.3); ctx.fillStyle = rgba(C.steelD); ctx.fillRect(0, -0.06 * k, 1 * k, 0.12 * k); ctx.fillRect(0.9 * k, -0.3 * k, 0.12 * k, 0.6 * k); ctx.restore();   // wind vane
    if (L >= 10) { ctx.fillStyle = rgba(shade(C.concrete, 0.85)); ctx.fillRect(12.5 * k, -3 * k, 4 * k, 3 * k); const rg = ctx.createRadialGradient(13.8 * k, -6.4 * k, 0, 14.5 * k, -5.8 * k, 3.2 * k); rg.addColorStop(0, '#fbfaf6'); rg.addColorStop(1, '#a8aaa8');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(14.5 * k, -5.6 * k, 2.8 * k, Math.PI * 0.95, Math.PI * 2.05); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = lw(k, 0.04); for (const a of [-0.6, 0, 0.6]) { ctx.beginPath(); ctx.ellipse(14.5 * k, -5.6 * k, Math.abs(Math.sin(a + 1.57)) * 2.8 * k, 2.8 * k, 0, Math.PI, Math.PI * 2); ctx.stroke(); } }
    // the big dish's feed cone and panel rings, and a counterweight on its elevation wheel
    const big = 9 + Math.min(L, 15) * 0.55, r = big * 0.5, ph2 = r * 1.1;
    ctx.strokeStyle = 'rgba(70,74,80,0.6)'; ctx.lineWidth = lw(k, 0.08); ctx.beginPath(); for (let y = -0.4; y > -ph2 + 1; y -= 1.2) { ctx.moveTo((4 + r * 0.55) * k, y * k); ctx.lineTo((4 + r * 0.66) * k, (y - 1.2) * k); } ctx.stroke();   // stair up the alidade
  }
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
  if (style() >= 9) {
    // tank farm: spiral stairs wrapping each tank, top platforms with railings, level gauges, a pipe rack with valves,
    // red fire monitors on the bund; warehouse: roller doors, a dock with a lit header, its sign
    const nt = Math.min(4, 1 + Math.floor(L / 3)), th = 8 + Math.min(10, L * 0.6);
    for (let i = 0; i < nt; i++) { const x = -8 + i * 6.5, top = -1.4 - th;
      ctx.strokeStyle = 'rgba(70,74,80,0.55)'; ctx.lineWidth = lw(k, 0.08); ctx.beginPath(); for (let y = -1.4; y > top + 1; y -= 2.2) { ctx.moveTo((x - 2.5) * k, y * k); ctx.lineTo((x + 2.5) * k, (y - 1.1) * k); } ctx.stroke();
      ctx.beginPath(); ctx.moveTo((x - 2) * k, (top - 0.9) * k); ctx.lineTo((x + 2) * k, (top - 0.9) * k); for (let xx = -2; xx <= 2.01; xx += 1) { ctx.moveTo((x + xx) * k, (top - 0.1) * k); ctx.lineTo((x + xx) * k, (top - 0.9) * k); } ctx.stroke();
      ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x + 1.6) * k, (top + 1) * k, 0.18 * k, th * 0.8 * k); const lv = 0.4 + 0.3 * Math.sin(i * 1.7 + 1); ctx.fillStyle = rgba(i % 2 ? C.fuel : C.steel); ctx.fillRect((x + 1.6) * k, (top + 1 + th * 0.8 * (1 - lv)) * k, 0.18 * k, th * 0.8 * lv * k);
      stencil(ctx, `T-${i + 1}`, x - 0.6, top + 3, k, 0.6, [80, 80, 80], 0.8, 'center'); }
    for (const y of [-2.2, -3]) pipe(ctx, -11.6, y, -8 + (nt - 1) * 6.5 + 2.5, y, k, 0.16, C.steel);
    ctx.fillStyle = rgba(C.orange); for (let i = 0; i < nt; i++) ctx.fillRect((-8.4 + i * 6.5) * k, -3.2 * k, 0.5 * k, 0.4 * k);
    for (const x of [-11.5, 13.5]) { ctx.fillStyle = '#b23a2e'; ctx.fillRect((x - 0.12) * k, -2.6 * k, 0.24 * k, 1.2 * k); ctx.fillRect((x - 0.12) * k, -2.6 * k, 0.8 * k, 0.2 * k); }
    ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.9) : 'rgba(255,214,160,0.35)'; ctx.fillRect(-30 * k, -5.7 * k, 16 * k, lw(k, 0.2));
    mark(ctx, -28.8, -7, 0.8, k); stencil(ctx, 'STORES', -27.8, -7, k, 0.6, [210, 206, 196], 0.85);
    ctx.fillStyle = rgba(shade(C.concrete, 0.85)); ctx.fillRect(-30.4 * k, -1 * k, 16.8 * k, 1 * k);                          // loading dock apron
  }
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
  if (style() >= 9) {
    // the gantry crane works the yard: the trolley runs out, lowers its magnet, lifts a section and stacks it
    const T = time(), r = route(T, [{ x: 8, wait: 4 }, { x: 24, wait: 4 }], 2), lift = r.at >= 0 ? Math.sin(Math.min(1, r.u) * Math.PI) : 0, carry = r.leg === 0 && r.at !== 0 || r.at === 1 && r.u < 0.5;
    const by = -13, hy = by + 1.5 + lift * 8;
    ctx.fillStyle = rgba(C.hazard); ctx.fillRect((r.x - 1) * k, (by - 0.2) * k, 2 * k, 1 * k); ctx.fillStyle = rgba(C.glass); ctx.fillRect((r.x + 0.2) * k, by * k, 0.6 * k, 0.5 * k);
    ctx.strokeStyle = 'rgba(40,42,46,0.9)'; ctx.lineWidth = Math.max(1, 0.06 * k); ctx.beginPath(); ctx.moveTo((r.x - 0.2) * k, (by + 0.8) * k); ctx.lineTo((r.x - 0.2) * k, hy * k); ctx.moveTo((r.x + 0.2) * k, (by + 0.8) * k); ctx.lineTo((r.x + 0.2) * k, hy * k); ctx.stroke();
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((r.x - 0.8) * k, hy * k, 1.6 * k, 0.4 * k);
    if (carry) cylH(ctx, r.x - 2.4, hy + 1.6, 4.8, 2.4, mix(C.bone, C.rust, 0.25), k, { seg: 1.6 });
    // cutting crew: a torch throwing sparks into a stage section, bales of baled scrap stacked by the shear
    const sx = -14, sp = (T * 7) % 1; person(ctx, sx - 1.2, k, false, 1, true);
    for (let i = 0; i < 8; i++) { const a = -0.3 - hash(i + Math.floor(T * 7)) * 2.2, d2 = sp * (0.6 + hash(i) * 1.6); ctx.fillStyle = `rgba(255,${180 + i * 8},90,${1 - sp})`; ctx.fillRect((sx + Math.cos(a) * d2) * k, (-1.3 - Math.sin(a) * d2 + sp * sp * 0.8) * k, Math.max(1, 0.08 * k), Math.max(1, 0.08 * k)); }
    for (let i = 0; i < 6; i++) { const c2 = i % 3, r2 = Math.floor(i / 3); block(ctx, 26 + c2 * 1.4 - r2 * 0.7, -1.3 - r2 * 1.3, 1.3, 1.3, mix(C.steel, C.rust, 0.25 + hash(i) * 0.3), k); }
    // sorted engine bells in a row, grid fins in a rack
    for (let i = 0; i < 3; i++) bell(ctx, 1 + i * 2.6, -2.4, 0.5, 1.8, 2.4, k);
    ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.05); for (let i = 0; i < 3; i++) { const gx = 14 + i * 1.1; ctx.strokeRect(gx * k, -1.6 * k, 0.9 * k, 1.2 * k); ctx.beginPath(); ctx.moveTo(gx * k, -1 * k); ctx.lineTo((gx + 0.9) * k, -1 * k); ctx.moveTo((gx + 0.45) * k, -1.6 * k); ctx.lineTo((gx + 0.45) * k, -0.4 * k); ctx.stroke(); }
  }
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
// the deluge water tower: an elevated sphere (like the pad water towers at Kennedy) on four braced tubular legs, a central
// riser to the deluge mains, an equator catwalk with railing, a caged ladder, a roof vent and an obstruction light
function waterTower(ctx, x, k, t) {
  const r = 4.2, cy = -28;
  // legs and bracing
  ctx.fillStyle = rgba(C.steel); for (const dx of [-3.4, -1.2, 1.2, 3.4]) ctx.fillRect((x + dx - 0.22) * k, cy * k, 0.44 * k, -cy * k);
  ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.12); ctx.beginPath();
  for (let y = -4; y > cy + 2; y -= 6) { ctx.moveTo((x - 3.4) * k, y * k); ctx.lineTo((x + 3.4) * k, (y - 6) * k); ctx.moveTo((x + 3.4) * k, y * k); ctx.lineTo((x - 3.4) * k, (y - 6) * k); ctx.moveTo((x - 3.4) * k, y * k); ctx.lineTo((x + 3.4) * k, y * k); }
  ctx.stroke();
  pipe(ctx, x, cy + r - 0.4, x, -4, k, 0.7, C.steel);                                          // the riser
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 1) * k, -5.4 * k, 2 * k, 1.4 * k);          // valve house at the foot
  sphere(ctx, x, cy, r, C.bone, k);
  // painted band, the program mark, the tank's legend
  ctx.save(); ctx.beginPath(); ctx.arc(x * k, cy * k, r * k, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = rgba(C.orange); ctx.fillRect((x - r) * k, (cy + r * 0.32) * k, 2 * r * k, r * 0.09 * k);
  ctx.strokeStyle = 'rgba(60,68,78,0.25)'; ctx.lineWidth = lw(k, 0.06);
  for (const la of [-0.55, 0.55]) { const hw = Math.sqrt(1 - la * la) * r; ctx.beginPath(); ctx.ellipse(x * k, (cy + la * r) * k, hw * k, hw * 0.12 * k, 0, 0, Math.PI); ctx.stroke(); }
  ctx.restore();
  mark(ctx, x - 1.6, cy - 0.6, 0.9, k); stencil(ctx, 'DELUGE', x + 0.9, cy - 0.6, k, 0.7, [70, 70, 70], 0.8, 'center');
  // equator catwalk with railing
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - r - 0.5) * k, (cy + 0.1) * k, (2 * r + 1) * k, lw(k, 0.2));
  ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.06); ctx.beginPath(); ctx.moveTo((x - r - 0.5) * k, (cy - 0.9) * k); ctx.lineTo((x + r + 0.5) * k, (cy - 0.9) * k);
  for (let xx = -r - 0.5; xx <= r + 0.51; xx += 1.1) { ctx.moveTo((x + xx) * k, (cy + 0.1) * k); ctx.lineTo((x + xx) * k, (cy - 0.9) * k); } ctx.stroke();
  // ladder up a leg to the catwalk, vent and light on top
  ctx.strokeStyle = rgba(shade(C.steelD, 0.8)); ctx.lineWidth = lw(k, 0.05); ctx.beginPath(); for (let y = -1; y > cy; y -= 0.5) { ctx.moveTo((x + 3.6) * k, y * k); ctx.lineTo((x + 4.1) * k, y * k); } ctx.stroke();
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 0.35) * k, (cy - r - 0.7) * k, 0.7 * k, 0.7 * k); avlight(ctx, x, cy - r - 1, k, t, 0.5);
}
B.pad = (ctx, L, k, t, o) => {
  // the tower is fixed: sized by the pad's level (towerH), never by the rocket standing there (rh only aims the arms)
  const rh = o.rocketH || 30, th = Math.min(160, (o.towerH || rh) + 8);
  // the hardstand and flame trench
  ctx.fillStyle = rgba(shade(C.concrete, 0.95)); ctx.beginPath(); ctx.moveTo(-31 * k, 0); ctx.lineTo(-24 * k, -4 * k); ctx.lineTo(24 * k, -4 * k); ctx.lineTo(31 * k, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-5 * k, -4 * k, 10 * k, 4 * k);
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-4 * k, -5.2 * k, 8 * k, 1.2 * k);
  // the flame deflector seen in the trench mouth, the deck's edge kerb and expansion joints
  ctx.fillStyle = rgba(shade(C.steel, 0.7)); ctx.beginPath(); ctx.moveTo(-4.6 * k, -0.2 * k); ctx.quadraticCurveTo(0, -3.6 * k, 4.6 * k, -0.2 * k); ctx.lineTo(4.6 * k, 0); ctx.lineTo(-4.6 * k, 0); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(-24 * k, -4 * k, 48 * k, lw(k, 0.12));
  if (detail(k) > 0.25) { ctx.fillStyle = 'rgba(0,0,0,0.15)'; for (const x of [-18, -11, 11, 18]) ctx.fillRect(x * k, -4 * k, lw(k, 0.06), 4 * k); }
  // sound-suppression "rainbirds": big water nozzles on short risers either side of the mount
  for (const s2 of [-1, 1]) { const x = s2 * 7.5; ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 0.25) * k, -7 * k, 0.5 * k, 3 * k);
    ctx.save(); ctx.translate(x * k, -7 * k); ctx.rotate(s2 * -0.6); ctx.fillStyle = rgba(C.steel); ctx.fillRect(-0.3 * k, -1.6 * k, 0.6 * k, 1.6 * k); ctx.fillStyle = '#111'; ctx.fillRect(-0.22 * k, -1.7 * k, 0.44 * k, 0.2 * k); ctx.restore(); }
  // tail service masts: two short umbilical towers that feed the first stage at the base
  for (const s2 of [-1, 1]) { const x = s2 * 4.6; ctx.fillStyle = rgba(shade(C.graphite, 1.1)); ctx.fillRect((x - 0.6) * k, -9.5 * k, 1.2 * k, 4.3 * k);
    ctx.fillStyle = rgba(C.steel); ctx.fillRect((x - 0.6) * k, -9.5 * k, 1.2 * k, lw(k, 0.15)); ctx.fillStyle = rgba(C.hazard); ctx.fillRect((x - 0.6) * k, -6.4 * k, 1.2 * k, lw(k, 0.25));
    cable(ctx, x - s2 * 0.4, -8.8, s2 * 1.7, -9.6, k, 0.4, [24, 24, 26], 0.12); }
  // propellant and water lines along the deck to the mount
  if (L >= 2) { pipe(ctx, -23.4, -3.4, -5, -3.4, k, 0.3, C.steel); pipe(ctx, -23.4, -2.6, -5, -2.6, k, 0.22, [150, 160, 176]); }
  // water tower for the deluge (level 2+), a lightning mast pair with catenary (level 3+), propellant spheres (level 2+)
  if (L >= 2) waterTower(ctx, 26, k, t);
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
  // the swing arms: real truss beams on a hinge at the tower, each ending in a carrier plate that mates with the
  // vehicle. Two propellant/umbilical arms with their hose bundles, the crew access arm with its white room, and on top
  // the vent hood ("beanie cap") over the upper stage. Clamps hold the hoses to the arm every couple of metres.
  for (const [f, kind] of [[0.33, 'prop'], [0.64, 'prop'], [0.86, 'crew'], [0.985, 'hood']]) {
    const ay = kind === 'hood' ? -(rh + 5.2 + 1.6) : -Math.min(th - 3, rh * f + 4), x0 = X1, x1 = -1.6, ah = kind === 'crew' ? 2.2 : kind === 'hood' ? 1.1 : 1.3;
    if (kind === 'hood' && rh + 8 > th) continue;
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x0 - 0.3) * k, (ay - ah - 0.4) * k, 0.9 * k, (ah + 0.8) * k);                       // hinge post
    if (kind === 'crew') {
      // an enclosed walkway (bone cladding, a window strip) ending in the white room against the hatch
      block(ctx, x0, ay - ah, x1 - x0 - 1.2, ah, shade(C.bone, 0.95), k);
      ctx.fillStyle = night() > 0.3 ? rgba(C.warm, 0.85) : rgba(C.glass); ctx.fillRect((x0 + 0.4) * k, (ay - ah * 0.7) * k, (x1 - x0 - 2) * k, ah * 0.25 * k);
      block(ctx, x1 - 1.4, ay - ah - 0.4, 1.4, ah + 0.4, C.bone, k); ctx.fillStyle = rgba(C.orange); ctx.fillRect((x1 - 1.4) * k, (ay - ah - 0.4) * k, 1.4 * k, lw(k, 0.18));
      ctx.fillStyle = rgba(C.steelD); ctx.fillRect(x0 * k, ay * k, (x1 - x0) * k, lw(k, 0.18));
      continue;
    }
    // the truss: top and bottom chords, verticals and diagonals
    ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.16); ctx.beginPath();
    ctx.moveTo(x0 * k, (ay - ah) * k); ctx.lineTo((x1 - 0.6) * k, (ay - ah) * k); ctx.moveTo(x0 * k, ay * k); ctx.lineTo((x1 - 0.6) * k, ay * k);
    const seg = Math.max(0.9, (x1 - 0.6 - x0) / 4);
    for (let xx = x0, i = 0; xx < x1 - 0.7; xx += seg, i++) { ctx.moveTo(xx * k, ay * k); ctx.lineTo(xx * k, (ay - ah) * k); ctx.moveTo(xx * k, (i % 2 ? ay : ay - ah) * k); ctx.lineTo(Math.min(x1 - 0.6, xx + seg) * k, (i % 2 ? ay - ah : ay) * k); }
    ctx.stroke();
    if (kind === 'hood') {
      // vent hood: a cap on a short boom over the nose, a vent duct running back to the tower
      ctx.fillStyle = rgba(C.bone); ctx.beginPath(); ctx.moveTo((x1 - 0.8) * k, (ay - ah - 0.2) * k); ctx.lineTo((x1 + 2.6) * k, (ay - ah - 0.2) * k); ctx.lineTo((x1 + 2.9) * k, (ay + 0.6) * k); ctx.lineTo((x1 - 0.9) * k, (ay + 0.6) * k); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba(C.orange); ctx.fillRect((x1 - 0.9) * k, (ay + 0.3) * k, 3.8 * k, lw(k, 0.18));
      cable(ctx, x0 + 0.3, ay - ah * 0.5, x1 - 0.4, ay - ah * 0.5, k, 0.6, [150, 160, 176], 0.3);
      continue;
    }
    // carrier plate at the vehicle, hose bundle drooping along under the arm, clamps
    ctx.fillStyle = rgba(shade(C.graphite, 1.2)); ctx.fillRect((x1 - 0.7) * k, (ay - ah - 0.3) * k, 0.7 * k, (ah + 1.1) * k);
    ctx.fillStyle = rgba(C.hazard); ctx.fillRect((x1 - 0.7) * k, (ay - ah - 0.3) * k, 0.7 * k, lw(k, 0.2));
    cable(ctx, x0 + 0.4, ay + 0.2, x1 - 0.6, ay + 0.5, k, 0.9, [24, 24, 26], 0.2); cable(ctx, x0 + 0.4, ay + 0.1, x1 - 0.6, ay + 0.3, k, 0.6, [150, 160, 176], 0.12);
    if (detail(k) > 0.4) { ctx.fillStyle = rgba(C.steel); for (let xx = x0 + 1.2; xx < x1 - 0.8; xx += 1.6) ctx.fillRect(xx * k, ay * k, lw(k, 0.12), 0.5 * k); }
  }
  // the elevator: a car running up a guide on the tower face, stopping at the crew level
  { const T = time(), cl = Math.min(th - 3, rh * 0.86 + 4), r = route(T, [{ x: 1, wait: 4 }, { x: cl - 2.2, wait: 6 }], 3);
    ctx.fillStyle = rgba(shade(C.graphite, 1.3)); ctx.fillRect((X0 + 0.9) * k, -th * k, 0.25 * k, th * k);
    block(ctx, X0 + 1.2, -r.x - 2.2, 1.6, 2.2, C.bone, k); if (night() > 0.3) { ctx.fillStyle = rgba(C.warm, 0.8); ctx.fillRect((X0 + 1.5) * k, (-r.x - 1.8) * k, 1 * k, 0.6 * k); } }
  // floodlight clusters on the tower and cable trays down its face
  for (const y of [th * 0.25, th * 0.55]) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((X1 + 0.1) * k, (-y - 0.4) * k, 0.9 * k, 0.8 * k); ctx.fillStyle = night() > 0.3 ? 'rgba(255,244,220,0.95)' : rgba(C.glass); ctx.fillRect((X1 + 0.8) * k, (-y - 0.3) * k, 0.2 * k, 0.6 * k); }
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect((X1 - 0.6) * k, -th * k, lw(k, 0.25), th * k);
  // the rocket (drawn by the caller), the launch mount's hold-downs
  if (o.drawRocket) { ctx.save(); ctx.translate(0, -5.2 * k); o.drawRocket(ctx, k); ctx.restore(); }
  for (const s of [-1, 1]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect((s * 2.6 - 0.4) * k, -6 * k, 0.8 * k, 0.8 * k); }
  lamp(ctx, -30, 9, k); lamp(ctx, 30, 9, k);
};

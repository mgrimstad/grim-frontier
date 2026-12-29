// Solace's base (Mike's pick, 27 Dec 2026): one great geodesic dome over an organic tiered city that climbs to the colony
// hall on the summit. Each building you build is a district of the city, marked by what it is (Glassworks stacks,
// Cisterns tanks, the Beacon's spire...), and grows as you upgrade it. The great dome follows real practice: hexagonal
// ETFE cushions on a double-layer steel frame (Eden Project), its weight on a continuous ring footing, banked regolith.
// Units: scene units, ground at y = 0, the dome's centre at x = 0, up negative. N = night 0..1.
import { shrub, broad } from './core.js';
const TAU = Math.PI * 2;
const H = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
const WARM = [255, 210, 150];
function lin(c, x0, y0, x1, y1, st) { const g = c.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, s]) => g.addColorStop(o, s)); return g; }
function rad(c, x, y, r, st) { const g = c.createRadialGradient(x, y, 0, x, y, r); st.forEach(([o, s]) => g.addColorStop(o, s)); return g; }
function box(c, x, y, w, h, f) { c.fillStyle = f; c.fillRect(x, y, w, h); }
function poly(c, p, f) { c.fillStyle = f; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.closePath(); c.fill(); }
function line(c, p, s, w) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.stroke(); }

// the shape of the city and the dome. The city climbs a hill in three rows (0 the front, 2 the back, highest); each row is
// cut into lots of their own widths and heights, so the hillside steps irregularly instead of in even layers
export const DOME_W = 520, DOME_H = 500, FLOOR = -4;
const ROWF = [0.36, 0.66, 1], ROWX = [480, 440, 400];
// the ground isn't one centred hill: a high hill left of centre (the colony hall on top), a lower hill to the right where
// the towers stand, a dip between them, and shoulders out toward the glass
const bump = (u, c, w) => Math.exp(-(((u - c) / w) ** 2));
export const HALL_U = -190;
const mound = u => Math.max(0, 238 * bump(u, HALL_U, 210) + 132 * bump(u, 245, 150) + 46 * bump(u, 40, 90) + 40 * bump(u, -420, 80) + 28 * bump(u, 430, 70))
  * Math.pow(Math.max(0, Math.cos(Math.min(1, Math.abs(u) / 505) * Math.PI / 2)), 0.45);
const downtown = u => bump(u, 250, 120);
const LOTS = [0, 1, 2].map(r => { const out = []; let x = -ROWX[r];
  while (x < ROWX[r]) { const w = 46 + H(x * 0.13 + r * 7) * 64, m = x + w / 2; out.push({ x0: x, x1: Math.min(ROWX[r], x + w), y: FLOOR - Math.round(mound(m) * ROWF[r] * (0.86 + H(m + r) * 0.28) / 12) * 12 }); x += w; }
  return out; });
export function groundAt(u, r) { if (r === 5) return groundAt(HALL_U, 2) - 14; const L = LOTS[Math.min(2, r)]; for (const l of L) if (u < l.x1) return l.y; return FLOOR; }
const dGap = d => { const r = d.t === 5 ? 2 : d.t; return r < 2 ? Math.max(0, groundAt(d.u, r) - groundAt(d.u, r + 1)) * 0.85 : 0; };
const roof = u => -DOME_H * Math.sqrt(Math.max(0, 1 - (u / DOME_W) ** 2)) + 34;      // keep clear of the glass

// the still parts of the scene (painted once into a bitmap): S = { districts: [{i, b, l, u, w, t}], summit: {l}, grow }
export function scene(c, S, N, t) {
  const D0 = v => rgb(v.map(q => q * (1 - N * 0.66)));
  outside(c, D0, N);
  backDome(c, N);
  c.fillStyle = N ? '#2a2622' : '#cdbfa8'; c.fillRect(-DOME_W + 30, FLOOR - 2, 2 * DOME_W - 60, 6);
  for (let r = 2; r >= 0; r--) {
    if (r < 2) { c.fillStyle = lin(c, 0, -260, 0, FLOOR, [[0, 'rgba(0,0,0,0)'], [1, N ? 'rgba(255,190,120,.05)' : 'rgba(236,226,210,.12)']]); c.fillRect(-DOME_W, -260, 2 * DOME_W, 256); }
    const hz = [0.26, 0.12, 0][r], HZ = N ? [26, 30, 40] : [214, 208, 200];
    const D = v => rgb(mix(v, HZ, hz).map(q => q * (1 - N * 0.66)));
    const lit = (x, y, w, h, seed) => { const on = N > 0.3 ? H(seed) > 0.32 : H(seed) > 0.88; box(c, x, y, w, h, on ? rgb(WARM, (N ? 0.9 : 0.6) * (1 - hz)) : rgb(mix([52, 68, 82], HZ, hz), 0.9)); };
    // the lots' retaining walls: rough concrete down to the floor (the rows in front hide most of it), a few doors
    for (const l of LOTS[r]) { c.fillStyle = lin(c, 0, l.y, 0, FLOOR, [[0, D([150, 142, 130])], [1, D([110, 104, 94])]]); c.fillRect(l.x0, l.y, l.x1 - l.x0 + 0.5, FLOOR - l.y);
      box(c, l.x0, l.y, l.x1 - l.x0, 1.6, D([206, 198, 184]));
      }
    const here = S.districts.filter(d => (d.t === 5 ? 2 : d.t) === r);
    const taken = u => here.some(d => Math.abs(u - d.u) < d.w / 2 + 4);
    // the city's own buildings on every lot not given to a district: mixed heights, a tower now and then, fuller as it grows
    for (const l of LOTS[r]) {
      let x = l.x0 + 2;
      while (x < l.x1 - 10) {
        const w = Math.min(l.x1 - 2 - x, 16 + H(x * 0.37 + r * 11) * 30); if (w < 10) break;
        const m = x + w / 2; if (taken(m) || (r === 2 && Math.abs(m - HALL_U) < 112)) { x += w + 2; continue; }
        // (Mike, 28 Dec 2026: fewer buildings, so the districts stand out: half the city's own are left out, the rest lower)
        if (H(x * 0.71 + r * 9) < 0.5) { x += w + 3; continue; }
        // tall enough to stand above the next row's lot line (so the walls behind stay hidden), plus some of its own
        const tall = H(x * 1.7 + r) > 0.88 - 0.06 * r - 0.42 * downtown(m), gap = r < 2 ? Math.max(0, l.y - groundAt(m, r + 1)) : 0;
        let h = (gap + (12 + H(x * 0.9 + r * 5) * 34) * (0.55 + 0.45 * S.grow) * (1 - 0.45 * bump(m, 40, 110)) + (r === 2 ? 18 : 0)) * (tall ? 1.6 + H(x) * 0.8 + downtown(m) * 1.6 : 1);
        h = Math.min(h, l.y - roof(m)); if (h < 8) { x += w + 2; continue; }
        if (H(x * 2.3 + r * 3) < 0.06 + (1 - S.grow) * 0.45) { if (H(x) > 0.5) broad(c, m, l.y, 18 + H(x) * 10, Math.round(x + r), N); }
        else bld(c, D, N, x, w, l.y, h * 0.8, Math.round(x * 3 + r * 101), tall, lit);
        x += w + (H(x * 1.3 + r) > 0.85 ? 4 + H(x) * 6 : 1);
      }
    }
    for (const d of here) { if (d.t === 5) continue; district(c, D, N, d, groundAt(d.u, r), t, lit); }
    if (r === 2) {
      // the colony hall's podium: solid down into the hill (no gap under it where the lots dip), two steps, a grand stair
      const k = S.summit && S.summit.l > 0 ? Math.min(12, S.summit.l) : 0, hw = 50 + k * 3, ys = groundAt(0, 5), x0 = HALL_U - hw - 26, x1 = HALL_U + hw + 26;
      for (const [a, b2, y, sh] of [[x0, x1, ys + 14, 0.9], [x0 + 12, x1 - 12, ys, 1]]) {
        c.fillStyle = lin(c, 0, y, 0, FLOOR, [[0, D([196 * sh, 188 * sh, 174 * sh])], [0.25, D([160, 152, 140])], [1, D([120, 114, 104])]]); c.fillRect(a, y, b2 - a, FLOOR - y);
        box(c, a - 2, y - 2, b2 - a + 4, 3, D([228, 222, 210])); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(b2 - 6, y, 6, FLOOR - y);
        for (let x = a + 8; x < b2 - 10; x += 12) lit(x, y + 6, 6, 5, x * 3 + y); }
      for (let q = 0; q < 7; q++) box(c, HALL_U - 16 - q * 2, ys + q * 2, 32 + q * 4, 2, D([234 - q * 6, 228 - q * 6, 216 - q * 6]));
      for (const dx of [-hw - 18, hw + 18]) { line(c, [[HALL_U + dx, ys], [HALL_U + dx, ys - 12]], D([96, 98, 104]), 0.8); c.fillStyle = N > 0.3 ? 'rgba(255,220,170,.95)' : D([236, 234, 228]); c.beginPath(); c.arc(HALL_U + dx, ys - 12.5, 1.4, 0, TAU); c.fill(); }
      c.save(); c.translate(HALL_U, 0); hall(c, D, N, S.summit, ys); c.restore();
    }
    // downtown: a cluster of towers on the right-hand hill, the tallest things under the glass (they rise as the colony grows)
    if (r === 2 || r === 1) for (const [u, hh, w, sd] of (r === 2 ? [[208, 250, 26, 1], [262, 330, 30, 2], [318, 270, 24, 3], [372, 190, 22, 4]] : [[232, 190, 24, 5], [292, 230, 26, 6]])) {
      if (here.some(d => Math.abs(u - d.u) < d.w / 2)) continue;
      const yb = groundAt(u, r), h = Math.min(yb - roof(u), hh * (0.45 + 0.55 * S.grow));
      if (h > 30) { bld(c, D, N, u - w / 2, w, yb, h, 900 + sd * 17, true, lit, sd % 2 === 0); }
    }
    // the monorail: a line on slender pylons threading the middle of the city, a train on it
    if (r === 1) { const ty = u => groundAt(u, 1) - 30 - 18 * Math.sin(u * 0.006); c.strokeStyle = D([120, 124, 130]); c.lineWidth = 2.6; c.beginPath(); for (let u = -440; u <= 440; u += 8) c[u === -440 ? 'moveTo' : 'lineTo'](u, ty(u)); c.stroke();
      c.strokeStyle = D([224, 222, 216]); c.lineWidth = 1; c.stroke();
      for (let u = -420; u <= 420; u += 70) line(c, [[u, ty(u) + 1], [u, groundAt(u, 1)]], D([150, 152, 156]), 1.4);
      const tx = 70; for (let k = 0; k < 3; k++) { const u = tx + k * 15, y = ty(u); c.save(); c.translate(u, y - 3); c.rotate(Math.atan2(ty(u + 2) - ty(u - 2), 4)); c.fillStyle = D([238, 236, 230]); c.beginPath(); c.roundRect(-7, -3.5, 14, 6, 3); c.fill(); box(c, -5, -2.4, 10, 1.8, N ? rgb(WARM, 0.9) : 'rgba(60,84,104,.9)'); box(c, -7, 1.6, 14, 0.8, '#f06a2c'); c.restore(); } }
    if (r === 0) { for (let u = -460; u <= 460; u += 34) { const y = groundAt(u, 0); line(c, [[u, y], [u, y - 9]], D([96, 98, 104]), 0.7); c.fillStyle = N ? 'rgba(190,230,255,.95)' : D([236, 234, 228]); c.beginPath(); c.arc(u, y - 9.5, 1.1, 0, TAU); c.fill(); if (N) { c.fillStyle = rad(c, u, y - 9, 10, [[0, 'rgba(180,225,255,.35)'], [1, 'rgba(180,225,255,0)']]); c.fillRect(u - 10, y - 19, 20, 20); } } }
    // skywalks between some neighbours in the middle row
    if (r === 1) for (let k = 0; k < 6; k++) { const u = -300 + k * 120 + H(k) * 40, y = groundAt(u, 1) - 22 - H(k * 3) * 16; box(c, u - 18, y, 36, 5, D([214, 210, 202])); box(c, u - 16, y + 1.4, 32, 2, N ? rgb(WARM, 0.8) : rgb([80, 104, 120], 0.9)); }
  }
  frontDome(c, D0, N);
}
// a city building: walls with a little colour of its own, rows of windows, and a roof of its own kind
function bld(c, D, N, x0, w, yb, h, seed, tall, lit, fg) {
  const col = [[222, 214, 200], [206, 196, 180], [232, 228, 220], [198, 202, 198], [214, 200, 186], [190, 194, 204], [226, 206, 184]][Math.floor(H(seed) * 7)];
  const kind = H(seed * 3), dw = Math.min(7, w * 0.2);           // dw: the side wall seen in perspective
  const glass = fg != null ? fg : tall && kind > 0.72, sb = !glass && tall && kind > 0.45;
  const outline = () => { c.beginPath();
    if (sb) { const s1 = h * 0.62; c.moveTo(x0, yb); c.lineTo(x0, yb - s1); c.lineTo(x0 + w * 0.15, yb - s1); c.lineTo(x0 + w * 0.15, yb - h); c.lineTo(x0 + w * 0.85, yb - h); c.lineTo(x0 + w * 0.85, yb - s1); c.lineTo(x0 + w, yb - s1); c.lineTo(x0 + w, yb); }
    else if (!tall && kind > 0.8) { c.moveTo(x0, yb); c.lineTo(x0, yb - h * 0.8); c.lineTo(x0 + w / 2, yb - h); c.lineTo(x0 + w, yb - h * 0.8); c.lineTo(x0 + w, yb); }
    else if (!tall && kind > 0.66) { c.moveTo(x0, yb); c.lineTo(x0, yb - h * 0.78); c.quadraticCurveTo(x0 + w / 2, yb - h * 1.08, x0 + w, yb - h * 0.78); c.lineTo(x0 + w, yb); }
    else c.rect(x0, yb - h, w, h);
    c.closePath(); };
  // the side wall, in shadow, stepping back to the right
  { const top = sb ? yb - h * 0.62 : !tall && kind > 0.66 ? yb - h * 0.78 : yb - h; poly(c, [[x0 + w, yb], [x0 + w, top], [x0 + w + dw, top - dw * 0.5], [x0 + w + dw, yb]], D(col.map(v => v * 0.56)));
    if (sb) poly(c, [[x0 + w * 0.85, yb - h * 0.62], [x0 + w * 0.85, yb - h], [x0 + w * 0.85 + dw * 0.8, yb - h - dw * 0.4], [x0 + w * 0.85 + dw * 0.8, yb - h * 0.62 - dw * 0.4]], D(col.map(v => v * 0.56)));
    for (let y = top + 6; y < yb - 4; y += 8) box(c, x0 + w + 1.5, y, dw - 3, 2.4, N && H(seed + y) > 0.4 ? rgb(WARM, 0.55) : 'rgba(30,40,50,.35)'); }
  if (glass) {                    // a curtain-wall tower: blue glass with a sky reflection and a fine grid
    c.fillStyle = lin(c, x0, yb - h, x0 + w, yb, [[0, N > 0.3 ? '#1c2a3c' : rgb([164, 196, 216])], [0.45, N > 0.3 ? '#16202e' : rgb([108, 146, 172])], [1, N > 0.3 ? '#0e1622' : rgb([70, 98, 122])]]); outline(); c.fill();
    c.save(); outline(); c.clip();
    c.fillStyle = `rgba(255,255,255,${N > 0.3 ? 0.05 : 0.22})`; c.beginPath(); c.moveTo(x0, yb - h * 0.75); c.lineTo(x0 + w, yb - h * 0.95); c.lineTo(x0 + w, yb - h * 0.85); c.lineTo(x0, yb - h * 0.62); c.fill();
    c.strokeStyle = N > 0.3 ? 'rgba(120,150,180,.25)' : 'rgba(230,240,248,.4)'; c.lineWidth = 0.4; c.beginPath();
    for (let y = yb - h + 4; y < yb; y += 4) { c.moveTo(x0, y); c.lineTo(x0 + w, y); } for (let x = x0 + 4; x < x0 + w; x += 5) { c.moveTo(x, yb - h); c.lineTo(x, yb); } c.stroke();
    if (N > 0.3) for (let y = yb - h + 4, i = 0; y < yb - 2; y += 4, i++) for (let x = x0 + 1, j = 0; x < x0 + w - 2; x += 5, j++) if (H(seed + i * 9 + j) > 0.55) box(c, x, y + 0.6, 4, 2.8, rgb(WARM, 0.6));
    c.restore();
    box(c, x0 - 0.5, yb - h - 2, w + 1, 2, D([200, 204, 210]));
  } else {
    c.fillStyle = lin(c, x0, 0, x0 + w, 0, [[0, D(col.map(v => Math.min(255, v * 1.08)))], [0.6, D(col)], [1, D(col.map(v => v * 0.82))]]); outline(); c.fill();
    c.save(); outline(); c.clip();
    const strip = H(seed * 11) > 0.62, rows = Math.max(1, Math.floor((h - 6) / 8));
    for (let rr = 0; rr < rows; rr++) { const y = yb - h + 5 + rr * 8;
      box(c, x0, y + 5.4, w, 0.7, 'rgba(0,0,0,.08)');                                     // floor line
      if (strip) { lit(x0 + 2, y, w - 4, 3.4, seed * 13 + rr); for (let x = x0 + 5; x < x0 + w - 3; x += 5) box(c, x, y, 0.6, 3.4, 'rgba(200,210,215,.35)'); }
      else { const n = Math.max(1, Math.floor(w / 7)); for (let q = 0; q < n; q++) { const x = x0 + 2 + q * (w - 4) / n, ww = Math.max(1.6, (w - 4) / n - 2.4); lit(x, y, ww, 3.6, seed * 13 + rr * 5 + q); box(c, x, y + 3.6, ww, 0.6, 'rgba(255,255,255,.25)'); } }
      if (!tall && rr % 2 === 1 && H(seed * 5 + rr) > 0.6) { box(c, x0 + w * 0.15, y + 4, w * 0.4, 1.2, D([236, 232, 224])); for (let x = x0 + w * 0.15 + 2; x < x0 + w * 0.55; x += 6) shrub(c, x, y + 4, 3.5, seed + x + rr, N); }   // balcony with plants
    }
    c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x0, yb - h, 0.9, h);             // lit edge
    c.fillStyle = lin(c, 0, yb - 10, 0, yb, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.22)']]); c.fillRect(x0, yb - 10, w, 10);    // grounded at the foot
    c.restore();
    if (!(kind > 0.66 && !tall)) box(c, x0 - 0.5, yb - h - 1.6, w + 1, 1.6, D([156, 152, 146]));
    if (h > 18 && H(seed * 17) > 0.5) { box(c, x0 + w * 0.5 - 4, yb - 7, 8, 7, N ? rgb(WARM, 0.85) : D([78, 82, 88])); box(c, x0 + w * 0.5 - 5, yb - 8, 10, 1, D([236, 230, 220])); }   // an entrance
  }
  const top = sb || glass ? yb - h : yb - h - 1.6, rk = H(seed * 7);
  if (tall && rk > 0.4) { line(c, [[x0 + w / 2, top], [x0 + w / 2, top - 14 - rk * 12]], D([140, 140, 136]), 0.8); box(c, x0 + w / 2 - 1, top - 16 - rk * 12, 2, 2, N ? '#ff5a3c' : '#c04030'); }
  else if (rk > 0.78) { box(c, x0 + w * 0.2, top - 6, 8, 6, D([150, 152, 156])); for (let q = 0; q < 3; q++) box(c, x0 + w * 0.2 + 1 + q * 2.4, top - 5, 1.2, 4, 'rgba(0,0,0,.25)'); }
  else if (rk > 0.6) for (let x = x0 + 2; x < x0 + w - 4; x += 6) poly(c, [[x, top], [x + 4.6, top], [x + 5.4, top - 2.6], [x + 0.8, top - 2.6]], rgb(mix([46, 70, 98], [26, 30, 40], N * 0.6)));
  else if (rk > 0.42 && w > 18) for (let x = x0 + 3; x < x0 + w - 3; x += 7) shrub(c, x, top, 6, seed + x, N);
  else if (rk > 0.3) { const tx = x0 + w * 0.7; box(c, tx - 3, top - 7, 6, 7, D([170, 150, 120])); line(c, [[tx - 3, top - 7], [tx + 3, top - 7]], D([110, 100, 90]), 0.8); }
}
function house(c, D, N, x0, w, yb, h, seed, col) { bld(c, D, N, x0, w, yb, h, seed, false, (x, y, ww, hh, sd) => { const on = N > 0.3 ? H(sd) > 0.35 : H(sd) > 0.86; box(c, x, y, ww, hh, on ? rgb(WARM, N ? 0.9 : 0.6) : 'rgba(54,70,84,.88)'); }); }
// ---- the districts: each building of the base, drawn as its patch of the city
const glowAt = (c, x, y, r, col, a) => { if (a < 0.01) return; c.fillStyle = rad(c, x, y, r, [[0, rgb(col, a)], [1, rgb(col, 0)]]); c.fillRect(x - r, y - r, 2 * r, 2 * r); };
// the parts that move (smoke, the crane, the beacon's light), drawn every frame over the painted scene
export function live(c, S, N, t) {
  for (const d of S.districts) { if (!d.b || d.l <= 0) continue;
    const ys = groundAt(d.u, d.t === 5 ? 2 : d.t), k = Math.min(10, Math.max(1, d.l)), H0 = dGap(d) + (16 + 2.4 * k) * (1 - d.t / 10), x0 = d.u - d.w / 2;
    if (d.b === 'mine') { const n = Math.min(5, 1 + Math.ceil(k / 2.5)); for (let i = 0; i < n; i++) { const sx = x0 + 14 + i * (d.w - 28) / Math.max(1, n - 1), sh = H0 * 0.9 + 22 + k * 2.5 + (i % 2) * 6;
      for (let q = 0; q < 3; q++) { const ph = (t * 0.22 + q / 3 + i * 0.3) % 1; c.fillStyle = `rgba(232,228,222,${0.22 * (1 - ph)})`; c.beginPath(); c.arc(sx + ph * 8, ys - sh - 6 - ph * 24, 4 + ph * 7, 0, TAU); c.fill(); } } }
    if (d.b === 'track') { const th = 50 + k * 8, on = Math.floor(t * 0.9) % 2 === 0; box(c, d.u - 1.5, ys - th - 29, 3, 3, on ? '#ff5a3c' : '#5a2016'); if (on) glowAt(c, d.u, ys - th - 28, 10, [255, 90, 60], 0.3 * Math.max(0.4, N)); }
  }
}
function district(c, D, N, d, ys, t, lit) {
  const { b, l, u, w } = d, x0 = u - w / 2, x1 = u + w / 2, k = Math.min(10, Math.max(1, l));
  if (!b || l <= 0) {                      // an open lot: a slab, the outline of a frame, a small crane
    box(c, x0 + 6, ys - 3, w - 12, 3, D([170, 160, 144]));
    c.strokeStyle = D([214, 210, 200]); c.globalAlpha = 0.6; c.setLineDash([2, 3]); c.lineWidth = 0.8; c.strokeRect(x0 + 12, ys - 30, w - 24, 27); c.setLineDash([]); c.globalAlpha = 1;
    line(c, [[x1 - 14, ys], [x1 - 14, ys - 40], [x0 + 20, ys - 38]], D([214, 170, 70]), 1.4);
    return;
  }
  const H0 = dGap(d) + (16 + 2.4 * k) * (1 - d.t / 10);   // the district's buildings get taller with its level (and stand clear of the row behind)
  const seed = d.i * 37 + 5;
  const block = (xa, xb, h, col, s2) => house(c, D, N, xa, xb - xa, ys, h, seed + s2, col);
  if (b === 'mine') {                      // Glassworks: a long furnace hall with its stacks, glowing at the throat
    block(x0 + 4, x1 - 4, H0 * 0.9, [196, 186, 172], 1);
    const n = Math.min(5, 1 + Math.ceil(k / 2.5));
    for (let i = 0; i < n; i++) { const sx = x0 + 14 + i * (w - 28) / Math.max(1, n - 1), sh = H0 * 0.9 + 22 + k * 2.5 + (i % 2) * 6;
      c.fillStyle = lin(c, sx - 4, 0, sx + 4, 0, [[0, D([206, 200, 192])], [1, D([112, 110, 106])]]); c.fillRect(sx - 4, ys - sh, 8, sh); box(c, sx - 5, ys - sh, 10, 2.4, D([84, 84, 84]));
      glowAt(c, sx, ys - sh, 10, [255, 150, 70], 0.3 + 0.3 * N); }
    return;
  }
  if (b === 'fuel') {                      // Cisterns: a row of tall tanks, piped, beside a pump house
    block(x0 + 4, x0 + w * 0.32, H0 * 0.8, null, 2);
    const n = Math.min(6, 2 + Math.floor(k / 2)), r = Math.min(9, (w * 0.62) / n / 2 - 1.5);
    for (let i = 0; i < n; i++) { const tx = x0 + w * 0.36 + r + i * (2 * r + 3), th = 26 + k * 3 + (i % 2) * 6;
      c.fillStyle = lin(c, tx - r, 0, tx + r, 0, [[0, D([246, 242, 234])], [1, D([140, 138, 132])]]); c.fillRect(tx - r, ys - th, 2 * r, th);
      c.fillStyle = D([222, 218, 210]); c.beginPath(); c.ellipse(tx, ys - th, r, r * 0.3, 0, 0, TAU); c.fill(); box(c, tx - r, ys - th * 0.45, 2 * r, 1.6, '#f06a2c'); }
    line(c, [[x0 + w * 0.3, ys - 8], [x1 - 6, ys - 8]], D([130, 132, 136]), 1.6);
    return;
  }
  if (b === 'solar') {                     // Hearth: the reactor block with its glowing core, and sun mirrors on the roof round it
    block(x0 + 6, x1 - 6, H0 * 0.7, [210, 206, 198], 3);
    const ch = H0 * 0.7; box(c, u - 14, ys - ch - 18, 28, 18, D([170, 174, 178])); c.fillStyle = rgb(mix([255, 220, 160], [255, 150, 80], 0.3)); c.beginPath(); c.arc(u, ys - ch - 22, 6, 0, TAU); c.fill(); glowAt(c, u, ys - ch - 22, 26, [255, 210, 150], 0.35 + 0.2 * N);
    for (let x = x0 + 10; x < x1 - 8; x += 10) { if (Math.abs(x - u) < 20) continue; line(c, [[x, ys - ch], [x, ys - ch - 5]], D([110, 110, 106]), 0.8); poly(c, [[x - 4.5, ys - ch - 6], [x + 4.5, ys - ch - 8.4], [x + 4.5, ys - ch - 6], [x - 4.5, ys - ch - 3.6]], D([186, 210, 226])); }
    return;
  }
  if (b === 'wind') {                      // Grow Dome: farm terraces under a long glass vault, green inside
    const vh = 20 + k * 2.4, hw2 = w / 2 - 6;
    c.fillStyle = lin(c, 0, ys - vh, 0, ys, [[0, D([196, 230, 220])], [1, D([120, 160, 156])]]); c.beginPath(); c.ellipse(u, ys, hw2, vh, 0, Math.PI, 0); c.closePath(); c.fill();
    c.save(); c.beginPath(); c.ellipse(u, ys, hw2 - 1, vh - 1, 0, Math.PI, 0); c.closePath(); c.clip();
    for (let j = 0; j < 3; j++) { const y = ys - 3 - j * vh * 0.28; c.fillStyle = `rgba(${90 + j * 12},${168 + j * 10},86,${0.7 + 0.2 * N})`; c.fillRect(u - hw2, y - 3, 2 * hw2, 3); }
    if (N) glowAt(c, u, ys - vh * 0.4, hw2, [190, 255, 170], 0.18 * N); c.restore();
    c.strokeStyle = `rgba(255,255,255,${0.45 * (1 - N * 0.7)})`; c.lineWidth = 0.5; for (let f = -0.84; f <= 0.85; f += 0.14) { const x = u + f * hw2; c.beginPath(); c.moveTo(x, ys); c.lineTo(x, ys - vh * Math.sqrt(1 - f * f)); c.stroke(); }
    c.strokeStyle = D([226, 226, 222]); c.lineWidth = 1; c.beginPath(); c.ellipse(u, ys, hw2, vh, 0, Math.PI, 0); c.stroke();
    return;
  }
  if (b === 'track') {                     // Beacon: a slender tower rising out of the roofs, a lit band, a mast
    block(x0 + 6, x0 + w * 0.42, H0 * 0.7, null, 4); block(x0 + w * 0.6, x1 - 6, H0 * 0.6, null, 5);
    const th = 50 + k * 8, tw = 9; poly(c, [[u - tw, ys], [u + tw, ys], [u + tw * 0.6, ys - th], [u - tw * 0.6, ys - th]], lin(c, u - tw, 0, u + tw, 0, [[0, D([236, 232, 222])], [1, D([150, 146, 140])]]));
    for (let y = ys - 10; y > ys - th + 8; y -= 8) lit(u - 3, y, 6, 3, y);
    box(c, u - tw, ys - th - 4, 2 * tw, 4, N ? 'rgba(130,215,255,.95)' : D([110, 170, 200])); line(c, [[u, ys - th - 4], [u, ys - th - 26]], D([150, 150, 146]), 1.2);
    return;
  }
  if (b === 'salvage') {                   // Workshop: a big bay hall with a roll-up door and a jib crane over it
    block(x0 + 4, x1 - 4, H0, [200, 196, 188], 6);
    const dw = Math.min(26, w * 0.34), dh = Math.min(H0 - 4, 18); box(c, u - dw / 2, ys - dh, dw, dh, N ? rgb(WARM, 0.6) : D([86, 88, 92])); for (let y = ys - dh + 2; y < ys; y += 2) box(c, u - dw / 2, y, dw, 0.4, 'rgba(0,0,0,.2)');
    const cx = x0 + 12, ch = H0 + 20 + k * 2; line(c, [[cx, ys - H0], [cx, ys - ch]], D([214, 170, 70]), 2.2); line(c, [[cx - 6, ys - ch], [cx + w * 0.6, ys - ch + 2]], D([214, 170, 70]), 1.6);
    line(c, [[cx + w * 0.5, ys - ch + 2], [cx + w * 0.5, ys - H0 - 4]], D([70, 70, 70]), 0.5);
    return;
  }
  if (b === 'hangar') {                    // Sled Yard: a tall hangar with a slot door the height of a stage, a gantry over it
    const hh = H0 * 1.25 + 8; block(x0 + 4, x1 - 4, hh, [214, 208, 196], 7);
    const dw = 14, dh = hh - 8; box(c, u - dw / 2, ys - dh, dw, dh, N ? lin(c, 0, ys - dh, 0, ys, [[0, rgb(WARM, 0.4)], [1, rgb([120, 84, 50], 0.95)]]) : D([62, 66, 72]));
    box(c, u - dw * 0.35, ys - dh * 0.6, dw * 0.7, dh * 0.5, D([232, 230, 224])); box(c, u - dw * 0.35, ys - dh * 0.6, dw * 0.7, 1, '#f06a2c');
    box(c, x0 + 8, ys - hh - 10, w - 16, 2, D([228, 172, 70])); for (const xx of [x0 + 9, x1 - 9]) line(c, [[xx, ys - hh], [xx, ys - hh - 10]], D([104, 108, 116]), 1.2);
    return;
  }
  if (b === 'obs') {                       // Mirror Array: dishes on the roofs, the big one in the middle
    block(x0 + 6, x1 - 6, H0 * 0.75, null, 8);
    const dish = (x, y, r, a) => { line(c, [[x, y], [x, y - r]], D([130, 130, 126]), 1.6); c.save(); c.translate(x, y - r); c.rotate(a); c.fillStyle = D([244, 242, 236]); c.beginPath(); c.ellipse(0, 0, r, r * 0.32, 0, 0, TAU); c.fill(); c.fillStyle = D([180, 200, 214]); c.beginPath(); c.ellipse(0, -1, r * 0.8, r * 0.22, 0, 0, TAU); c.fill(); line(c, [[0, -r * 0.2], [0, -r * 0.75]], D([90, 94, 100]), 0.8); c.restore(); };
    const y = ys - H0 * 0.75; dish(u, y, 12 + k * 1.2, -0.55); if (k >= 3) dish(x0 + 18, y, 8, -0.4); if (k >= 6) dish(x1 - 18, y, 8.5, -0.7);
    return;
  }
  if (b === 'complex') {                   // Roundhouse: a curved shed with a bay door per lifter
    const hh = H0 + 4; c.fillStyle = lin(c, 0, ys - hh - 12, 0, ys, [[0, D([226, 220, 208])], [1, D([160, 152, 138])]]); c.beginPath(); c.moveTo(x0 + 4, ys); c.lineTo(x0 + 4, ys - hh); c.quadraticCurveTo(u, ys - hh - 18, x1 - 4, ys - hh); c.lineTo(x1 - 4, ys); c.fill();
    const n = Math.min(6, 2 + Math.floor(k / 2)), bw = (w - 12) / n, dh = Math.min(14, hh - 4);
    for (let i = 0; i < n; i++) { box(c, x0 + 7 + i * bw, ys - dh, bw - 2, dh, N ? rgb(WARM, 0.35 + 0.4 * N) : D([70, 72, 76])); box(c, x0 + 7 + i * bw, ys - dh - 1, bw - 2, 1, '#e8b04a'); }
    return;
  }
  block(x0 + 4, x1 - 4, H0, null, 9);
}
// the colony hall on the summit (the First Dome's place): an arched civic hall and the spire, bigger with its level
function hall(c, D, N, s, ys) {
  const k = s && s.l > 0 ? Math.min(12, s.l) : 0, hw = 50 + k * 3, hh = 30 + k * 2;
  if (!k) {                                 // not built yet: the slab and a frame going up
    box(c, -hw, ys - 3, 2 * hw, 3, D([170, 160, 144])); c.strokeStyle = D([214, 210, 200]); c.lineWidth = 1; c.strokeRect(-hw + 6, ys - hh, 2 * hw - 12, hh - 3);
    c.beginPath(); c.ellipse(0, ys - hh, hw - 6, 20, 0, Math.PI, 0); c.stroke(); line(c, [[hw - 6, ys], [hw - 6, ys - hh - 40], [-hw * 0.5, ys - hh - 38]], D([214, 170, 70]), 1.6); return;
  }
  box(c, -hw, ys - hh, 2 * hw, hh, lin(c, -hw, 0, hw, 0, [[0, D([238, 234, 224])], [1, D([170, 164, 152])]]));
  c.fillStyle = N ? rgb(WARM, 0.75) : D([110, 140, 158]); c.beginPath(); c.ellipse(0, ys - hh, hw, 18 + k, 0, Math.PI, 0); c.fill();
  c.strokeStyle = D([228, 228, 224]); c.lineWidth = 1.6; c.stroke();
  c.strokeStyle = `rgba(255,255,255,${0.35 * (1 - N * 0.7)})`; c.lineWidth = 0.5; for (let f = -0.8; f <= 0.81; f += 0.2) { c.beginPath(); c.moveTo(f * hw, ys - hh); c.lineTo(f * hw, ys - hh - (18 + k) * Math.sqrt(1 - f * f)); c.stroke(); }
  for (let x = -hw + 8; x < hw - 8; x += 11) box(c, x, ys - hh + 6, 6, hh - 12, N ? rgb(WARM, 0.85) : D([80, 100, 114]));
  box(c, -hw - 4, ys - 4, 2 * hw + 8, 4, D([224, 218, 206]));
  const sh = 70 + k * 6; box(c, -4, ys - hh - sh, 8, sh - 10, lin(c, -4, 0, 4, 0, [[0, D([236, 232, 222])], [1, D([150, 146, 140])]])); box(c, -9, ys - hh - sh - 6, 18, 7, D([110, 114, 120]));
  c.fillStyle = '#e0523a'; c.beginPath(); c.arc(0, ys - hh - sh - 11, 2.6, 0, TAU); c.fill();
  for (const dx of [-hw - 18, hw + 18]) broad(c, dx, ys, 30, Math.round(dx), N);
}
// ---- outside the dome: the power field and radiators to the right, a comms mast
function outside(c, D, N) {
  for (let r = 0; r < 3; r++) for (let x = 580 + r * 10; x < 760; x += 24) { const y = -2 - r * 9; line(c, [[x + 9, y], [x + 9, y - 6]], D([90, 92, 96]), 1.2); poly(c, [[x, y - 6], [x + 20, y - 6], [x + 22, y - 12], [x + 2, y - 12]], N ? '#1a2230' : lin(c, 0, y - 12, 0, y - 6, [[0, '#3c5874'], [1, '#22344a']])); }
  for (let k = 0; k < 4; k++) { const x = 600 + k * 38; line(c, [[x, -30], [x, 0]], D([120, 122, 126]), 1.4); box(c, x - 2, -64, 4, 34, D([236, 234, 228])); }
  const mx = 770, mh = 110; for (const s of [-1, 1]) line(c, [[mx + s * 4, 0], [mx + s * 1, -mh]], D([96, 100, 106]), 1); for (let y = 8; y < mh; y += 10) line(c, [[mx - 4 + y * 0.03, -y], [mx + 4 - y * 0.03, -y - 8]], D([96, 100, 106]), 0.6);
  c.fillStyle = '#e0523a'; c.beginPath(); c.arc(mx, -mh - 2, 2, 0, TAU); c.fill();
}
// the back face of the great dome, seen through the front: the inner triangle net of its double-layer frame
function backDome(c, N) {
  const w = DOME_W, h = DOME_H;
  c.save(); c.beginPath(); c.ellipse(0, 0, w, h, 0, Math.PI, 0); c.closePath(); c.clip();
  c.fillStyle = `rgba(${N ? '30,40,56' : '210,222,230'},${N ? 0.18 : 0.1})`; c.fillRect(-w, -h, 2 * w, h);
  c.strokeStyle = `rgba(${N ? '120,130,140' : '255,255,255'},${N ? 0.07 : 0.12})`; c.lineWidth = 0.6; c.beginPath();
  for (let r = 1; r < 18; r++) { const f = r / 18, y = -h * f, half = w * Math.sqrt(1 - f * f), f0 = (r - 1) / 18, h0 = w * Math.sqrt(1 - f0 * f0); c.moveTo(-half, y); c.lineTo(half, y); const n = Math.round(half / 30); for (let i = -n; i <= n; i++) { c.moveTo(half * i / n, y); c.lineTo(h0 * (i + 0.5) / n, -h * f0); } }
  c.stroke(); c.restore();
}
// the front of the great dome: hexagonal cushions, the steel ribs to a crown ring, the ring footing, regolith, airlocks
function frontDome(c, D, N) {
  const w = DOME_W, h = DOME_H;
  c.save(); c.beginPath(); c.ellipse(0, 0, w, h, 0, Math.PI, 0); c.closePath(); c.clip();
  c.fillStyle = lin(c, 0, -h, 0, 0, [[0, `rgba(210,226,236,${N ? 0.06 : 0.13})`], [1, `rgba(120,140,150,${N ? 0.08 : 0.13})`]]); c.fillRect(-w, -h, 2 * w, h);
  const P = (lon, lat) => [w * Math.cos(lat) * Math.sin(lon), -h * Math.sin(lat)], rows = 16;
  c.lineWidth = 0.9; c.strokeStyle = `rgba(${N ? '120,130,140' : '245,248,250'},${N ? 0.18 : 0.36})`;
  for (let r = 0; r < rows; r++) { const lat = (r + 0.5) / rows * Math.PI / 2, n = Math.max(1, Math.round(30 * Math.cos(lat))), dl = Math.PI / n, dL = Math.PI / 2 / rows;
    for (let k = 0; k < n; k++) { const lon = -Math.PI / 2 + (k + 0.5 + (r % 2) * 0.5) * dl; if (lon > Math.PI / 2) continue;
      c.beginPath(); for (let q = 0; q < 6; q++) { const a = q * Math.PI / 3 + Math.PI / 6, [x, y] = P(lon + Math.cos(a) * dl * 0.58, Math.max(0, Math.min(Math.PI / 2, lat + Math.sin(a) * dL * 0.66))); c[q ? 'lineTo' : 'moveTo'](x, y); } c.closePath();
      const sh = 0.5 + 0.5 * Math.sin(lon * 1.3 - 0.4) * Math.cos(lat); c.fillStyle = `rgba(${N ? '40,60,80' : '230,242,248'},${(N ? 0.03 : 0.04) + sh * (N ? 0.03 : 0.06)})`; c.fill(); c.stroke(); } }
  if (!N) for (let k = 0; k < 4; k++) { const x = -w * 0.7 + k * w * 0.42 + H(k) * 40; c.fillStyle = lin(c, x, -h, x + 160, 0, [[0, 'rgba(255,246,226,.10)'], [1, 'rgba(255,246,226,0)']]); c.beginPath(); c.moveTo(x, -h); c.lineTo(x + 36, -h); c.lineTo(x + 230, 0); c.lineTo(x + 150, 0); c.fill(); }
  if (!N) { c.fillStyle = rad(c, -w * 0.55, -h * 0.62, w * 0.45, [[0, 'rgba(255,248,236,.2)'], [1, 'rgba(255,248,236,0)']]); c.fillRect(-w, -h, 2 * w, h); }
  else { c.fillStyle = rad(c, 0, -160, w, [[0, 'rgba(255,200,130,.14)'], [1, 'rgba(255,200,130,0)']]); c.fillRect(-w, -h, 2 * w, h); }
  c.restore();
  for (let k = 1; k < 12; k++) { const f = -1 + k / 6, rx = Math.abs(f) * w;
    c.strokeStyle = D([150, 154, 160]); c.lineWidth = 3; c.beginPath(); c.ellipse(0, 0, Math.max(0.01, rx), h, 0, f < 0 ? Math.PI : Math.PI * 1.5, f < 0 ? Math.PI * 1.5 : TAU); c.stroke();
    c.strokeStyle = `rgba(255,255,255,${N ? 0.1 : 0.22})`; c.lineWidth = 1; c.stroke(); }
  for (const f of [0.35, 0.62, 0.84]) { const y = -h * f, half = w * Math.sqrt(1 - f * f); line(c, [[-half, y], [half, y]], D([150, 154, 160]), 2.2); }
  c.strokeStyle = D([200, 202, 204]); c.lineWidth = 6; c.beginPath(); c.ellipse(0, 0, w, h, 0, Math.PI, 0); c.stroke(); c.strokeStyle = D([110, 114, 120]); c.lineWidth = 2; c.stroke();
  box(c, -30, -h - 8, 60, 10, D([170, 172, 176])); box(c, -1.5, -h - 34, 3, 26, D([140, 140, 136])); c.fillStyle = '#e0523a'; c.beginPath(); c.arc(0, -h - 36, 3, 0, TAU); c.fill();
  box(c, -w - 14, -18, 2 * w + 28, 18, lin(c, 0, -18, 0, 0, [[0, D([190, 184, 172])], [1, D([128, 122, 112])]]));
  for (let x = -w; x < w; x += 9) box(c, x, -12, 5, 3, N && H(x) > 0.3 ? rgb(WARM, 0.85) : 'rgba(40,52,62,.7)');
  box(c, -w - 14, -7, 2 * w + 28, 1.2, '#f06a2c');
  c.fillStyle = lin(c, 0, -26, 0, 4, [[0, N ? '#3a3029' : '#c9a57c'], [1, N ? '#221c17' : '#a07e58']]);
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * (w + 70), 4); c.quadraticCurveTo(s * (w + 20), -30, s * (w - 30), -18); c.lineTo(s * (w - 30), 4); c.fill(); }
  for (const s of [-1, 1]) { const ax = s > 0 ? w - 64 : -w - 6; box(c, ax, -46, 70, 46, lin(c, 0, -46, 0, 0, [[0, D([206, 200, 188])], [1, D([142, 136, 124])]])); box(c, ax + 20, -30, 30, 30, D([70, 74, 80])); box(c, ax + 22, -28, 26, 6, N ? rgb(WARM, 0.8) : D([96, 116, 128])); }
}

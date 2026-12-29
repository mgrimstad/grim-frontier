// Vesper's orbital colonies and station modules, in Vesper's own look: glass bubbles in white collars on a slim keel,
// gold sunshades and sails (Mike's picks, 27 Dec 2026). The sections sit exactly where Sol's do (the same layouts from
// orbital3.js), so taps, selection and every gameplay number are unchanged.
//   Halcyon: a ring skimmer that rides the ring plane and scoops ring ice with long arms
//   Nerea:   the station in orbit, a tether down to a sea harbour floating on the ocean, its sea pumps working
// Units: metres, x along the keel, y down (as the orbital layouts); k = px per metre; N = night 0..1.
const TAU = Math.PI * 2;
const H = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
const dim = (c, N, f = 0.86) => mix(c, [14, 16, 24], Math.min(1, N * 1.5) * f);      // (as dark as Sol's hulls go in a planet's shadow)
const WARM = [255, 210, 140], GOLD = [214, 170, 80], WHITE = [236, 234, 226], GLASS = [150, 196, 216];
function lin(c, x0, y0, x1, y1, st) { const g = c.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, s]) => g.addColorStop(o, s)); return g; }
function glow(c, x, y, r, col, a) { if (a < 0.01 || !(r > 0)) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgb(col, a)); g.addColorStop(1, rgb(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
function line(c, p, s, w) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.stroke(); }
function blink(c, x, y, k, t, N, ph = 0) { const on = Math.floor(t * 0.9 + ph) % 2 === 0; c.fillStyle = on ? '#ff5a3c' : '#5a2016'; c.beginPath(); c.arc(x, y, Math.max(0.8, 0.22 * k), 0, TAU); c.fill(); if (on) glow(c, x, y, 2 * k, [255, 90, 60], 0.3); }

// a glass bubble in a white collar: geodesic lines, a warm room inside, a highlight on the sun side
export function bubble(c, x, y, r, k, N, o = {}) {
  const R = r * k, X = x * k, Y = y * k;
  c.fillStyle = rgb(dim(WHITE, N)); c.beginPath(); c.ellipse(X, Y + R * 0.78, R * 0.7, R * 0.22, 0, 0, TAU); c.fill();
  c.fillStyle = lin(c, X - R, Y - R, X + R, Y + R, [[0, rgb(dim(mix(GLASS, [255, 255, 255], 0.35), N))], [1, rgb(dim(mix(GLASS, [40, 60, 80], 0.4), N))]]);
  c.beginPath(); c.arc(X, Y, R, 0, TAU); c.fill();
  const inside = o.inside || WARM; c.fillStyle = rgb(inside, 0.25 + 0.35 * N); c.beginPath(); c.arc(X, Y + R * 0.25, R * 0.62, 0, TAU); c.fill();
  if (N > 0.2) glow(c, X, Y, R * 2, inside, 0.16 * N);
  c.strokeStyle = `rgba(255,255,255,${0.35 * (1 - N * 0.85)})`; c.lineWidth = Math.max(0.4, 0.05 * k);
  for (let i = -2; i <= 2; i++) { c.beginPath(); c.ellipse(X, Y, R * Math.abs(i) / 2.4 + 0.01, R, 0, 0, TAU); c.stroke(); }
  for (const f of [-0.5, 0, 0.5]) { c.beginPath(); c.ellipse(X, Y + f * R, R * Math.sqrt(1 - f * f), R * 0.18, 0, 0, TAU); c.stroke(); }
  c.fillStyle = `rgba(255,255,255,${0.4 * (1 - N * 0.9)})`; c.beginPath(); c.ellipse(X - R * 0.4, Y - R * 0.45, R * 0.25, R * 0.14, -0.6, 0, TAU); c.fill();
  c.strokeStyle = rgb(dim(WHITE, N)); c.lineWidth = Math.max(0.8, 0.22 * k); c.beginPath(); c.arc(X, Y, R, 0, TAU); c.stroke();
}
// a white pod (labs, docks): a capsule with a window band and the orange stripe
export function pod(c, x, y, L, D, k, N, o = {}) {
  const X = x * k, Y = y * k, w = L * k, h = D * k;
  c.fillStyle = lin(c, 0, Y - h / 2, 0, Y + h / 2, [[0, rgb(dim([248, 246, 240], N))], [1, rgb(dim([170, 166, 158], N))]]);
  c.beginPath(); c.roundRect(X - w / 2, Y - h / 2, w, h, h / 2); c.fill();
  for (let i = 0; i < Math.max(2, Math.floor(L / 1.6)); i++) { const wx = X - w / 2 + h * 0.5 + i * (w - h) / Math.max(1, Math.floor(L / 1.6) - 1) - h * 0.12, on = N > 0.15 && H(i + x) > 0.25; c.fillStyle = on ? rgb(WARM, 0.8) : rgb(dim([70, 90, 104], N)); c.fillRect(wx, Y - h * 0.18, h * 0.24, h * 0.22); }
  c.fillStyle = '#f06a2c'; c.fillRect(X - w / 2 + h * 0.3, Y + h * 0.22, w - h * 0.6, Math.max(0.6, h * 0.08));
  // panel seams, end rings, a handrail and RCS quads at the shoulders
  c.fillStyle = 'rgba(0,0,0,0.12)'; for (let q = 1; q < Math.max(2, Math.round(L / 1.6)); q++) c.fillRect(X - w / 2 + w * q / Math.max(2, Math.round(L / 1.6)), Y - h / 2 + h * 0.08, Math.max(0.3, 0.05 * k), h * 0.84);
  for (const s2 of [-1, 1]) { c.fillStyle = rgb(dim([150, 148, 142], N)); c.fillRect(X + s2 * (w / 2 - h * 0.18) - Math.max(0.3, 0.08 * k), Y - h * 0.42, Math.max(0.6, 0.16 * k), h * 0.84);
    c.fillStyle = rgb(dim([90, 92, 98], N)); c.fillRect(X + s2 * (w / 2 - h * 0.45) - 0.15 * k, Y - h / 2 - 0.3 * k, 0.3 * k, 0.3 * k); }
  c.strokeStyle = rgb(dim([200, 190, 150], N), 0.6); c.lineWidth = Math.max(0.3, 0.05 * k); c.beginPath(); c.moveTo(X - w / 2 + h * 0.4, Y - h * 0.38); c.lineTo(X + w / 2 - h * 0.4, Y - h * 0.38); c.stroke();
  if (o.dish) { const dx = X + w * 0.2, dy = Y - h / 2; line(c, [[dx, dy], [dx, dy - h * 0.7]], rgb(dim([150, 150, 146], N)), Math.max(0.5, 0.1 * k)); c.save(); c.translate(dx, dy - h * 0.7); c.rotate(-0.5 + Math.sin((o.t || 0) * 0.06) * 0.15); c.fillStyle = rgb(dim(WHITE, N)); c.beginPath(); c.ellipse(0, 0, h * 0.6, h * 0.2, 0, 0, TAU); c.fill(); c.restore(); }
}
// a soft-goods drum habitat: a woven shell over hoops, ends rounded, a row of small windows, the orange stripe
export function drum(c, x, y, L, D, k, N, seed = 0) {
  const X = x * k, Y = y * k, w = L * k, h = D * k;
  c.fillStyle = lin(c, 0, Y - h / 2, 0, Y + h / 2, [[0, rgb(dim([242, 236, 222], N))], [0.45, rgb(dim([226, 218, 202], N))], [1, rgb(dim([150, 142, 128], N))]]);
  c.beginPath(); c.roundRect(X - w / 2, Y - h / 2, w, h, h * 0.42); c.fill();
  c.strokeStyle = `rgba(110,98,80,${0.35 * (1 - N * 0.5)})`; c.lineWidth = Math.max(0.4, 0.07 * k);
  for (let q = 1; q < Math.max(2, Math.round(L / 1.1)); q++) { const xx = X - w / 2 + w * q / Math.max(2, Math.round(L / 1.1)); c.beginPath(); c.moveTo(xx, Y - h / 2 + 0.2 * k); c.quadraticCurveTo(xx + 0.15 * k, Y, xx, Y + h / 2 - 0.2 * k); c.stroke(); }
  for (let i = 0; i < Math.floor(L / 1.3); i++) { const wx = X - w / 2 + h * 0.35 + i * (w - h * 0.7) / Math.max(1, Math.floor(L / 1.3) - 1), on = N > 0.15 && H(i + seed + x) > 0.25;
    c.fillStyle = on ? rgb(WARM, 0.85) : rgb(dim([90, 104, 116], N)); c.beginPath(); c.arc(wx, Y - h * 0.12, Math.max(0.5, 0.18 * k), 0, TAU); c.fill(); }
  c.fillStyle = '#f06a2c'; c.fillRect(X - w / 2 + h * 0.3, Y + h * 0.26, w - h * 0.6, Math.max(0.6, h * 0.06));
}
// a docking collar joining two sections end to end
function collar(c, x0, x1, D, k, N) {
  c.fillStyle = lin(c, 0, -D * k / 2, 0, D * k / 2, [[0, rgb(dim([200, 198, 190], N))], [1, rgb(dim([120, 118, 112], N))]]); c.fillRect(x0 * k, -D * k / 2, (x1 - x0) * k, D * k);
  for (const x of [x0, x1]) { c.fillStyle = rgb(dim([150, 148, 142], N)); c.fillRect(x * k - 0.15 * k, -D * k * 0.62, 0.3 * k, D * k * 1.24); }
}
// a gold sail (a sunshade or power sail) on a short mast
function sail(c, x, y, w, h, k, N, ang = 0) {
  c.save(); c.translate(x * k, y * k); c.rotate(ang);
  line(c, [[0, 0], [0, -h * k * 0.2]], rgb(dim([150, 150, 146], N)), Math.max(0.5, 0.1 * k));
  c.fillStyle = lin(c, -w * k / 2, 0, w * k / 2, 0, [[0, rgb(dim(GOLD, N, 0.8))], [0.5, rgb(dim(mix(GOLD, [255, 240, 200], 0.4), N, 0.8))], [1, rgb(dim(mix(GOLD, [90, 60, 20], 0.4), N, 0.8))]]);
  c.beginPath(); c.moveTo(-w * k / 2, -h * k * 0.2); c.lineTo(w * k / 2, -h * k * 0.2); c.lineTo(w * k * 0.42, -h * k); c.lineTo(-w * k * 0.42, -h * k); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(90,60,20,0.35)'; c.lineWidth = Math.max(0.3, 0.05 * k); for (let i = 1; i < 5; i++) { const f = i / 5; c.beginPath(); c.moveTo(-w * k / 2 * (1 - 0.16 * f) + 0, -h * k * (0.2 + 0.8 * f)); c.lineTo(w * k / 2 * (1 - 0.16 * f), -h * k * (0.2 + 0.8 * f)); c.stroke(); }
  c.restore();
}
// the keel the sections hang on: a slim white truss with light beads along it
function keel(c, x0, x1, k, t, N) {
  c.fillStyle = rgb(dim([200, 198, 190], N)); c.fillRect(x0 * k, -0.35 * k, (x1 - x0) * k, 0.7 * k);
  c.strokeStyle = rgb(dim([150, 150, 146], N)); c.lineWidth = Math.max(0.3, 0.06 * k); c.beginPath();
  for (let x = x0; x < x1; x += 1.4) { c.moveTo(x * k, -0.35 * k); c.lineTo((x + 0.7) * k, 0.35 * k); c.lineTo((x + 1.4) * k, -0.35 * k); } c.stroke();
  for (let x = x0 + 2, i = 0; x < x1; x += 4, i++) { const on = ((t * 1.2 - i * 0.15) % 1 + 1) % 1 < 0.2; c.fillStyle = on ? 'rgba(255,214,150,0.95)' : rgb(dim([120, 120, 116], N)); c.fillRect(x * k - 0.15 * k, -0.15 * k, 0.3 * k, 0.3 * k); }
}
// a stack of tanks (fuel depots): amber spheres in a frame
function tanks(c, x, w, lvl, k, N) {
  const n = Math.min(6, 1 + lvl), r = Math.min(1.6, w / n / 1.1);
  for (let i = 0; i < n; i++) { const tx = x - w / 2 + r + i * (w - 2 * r) / Math.max(1, n - 1), ty = (i % 2 ? 1.2 : -1.2) * (n > 2 ? 1 : 0);
    c.fillStyle = lin(c, (tx - r) * k, 0, (tx + r) * k, 0, [[0, rgb(dim([240, 200, 124], N))], [1, rgb(dim([160, 110, 50], N))]]); c.beginPath(); c.arc(tx * k, ty * k, r * k, 0, TAU); c.fill(); }
}
// one section of an orbital colony, by kind: rigid nodes and pods, soft-goods drums for living space (Mike prefers drums
// to bubble inflatables), joined end to end as a module train (no girder spine)
function section(c, p, k, t, N, world) {
  const { m, x, w, lvl } = p, D = 2.6 + Math.min(5, lvl || 1) * 0.3;
  if (m === 'hub') {
    pod(c, x, 0, w, D + 0.6, k, N);
    c.fillStyle = rgb(dim(mix(GLASS, [255, 255, 255], 0.2), N)); c.beginPath(); c.arc(x * k, -(D + 0.6) / 2 * k + 0.2 * k, w * 0.3 * k, Math.PI, 0); c.fill();      // its glass cupola
    c.strokeStyle = `rgba(255,255,255,${0.35 * (1 - N * 0.85)})`; c.lineWidth = Math.max(0.4, 0.05 * k); for (const f of [0.35, 0.7]) { c.beginPath(); c.arc(x * k, -(D + 0.6) / 2 * k + 0.2 * k, w * 0.3 * k * f, Math.PI, 0); c.stroke(); }
    if (N > 0.2) glow(c, x * k, -(D + 0.6) / 2 * k, w * 0.5 * k, WARM, 0.2 * N);
    c.fillStyle = rgb(dim(GOLD, N, 0.8)); c.fillRect((x - w / 2) * k, -0.2 * k, w * k, 0.4 * k);
    blink(c, x * k, -((D + 0.6) / 2 + w * 0.3 + 0.6) * k, k, t, N); return;
  }
  if (m === 'hab' || m === 'habx' || m === 'column') {
    const n = Math.max(1, Math.round(w / 7)), L2 = (w - (n - 1) * 0.8) / n;
    for (let i = 0; i < n; i++) { const cx = x - w / 2 + L2 / 2 + i * (L2 + 0.8); drum(c, cx, 0, L2, D + 0.8, k, N, i); if (i) collar(c, cx - L2 / 2 - 0.8, cx - L2 / 2, D * 0.55, k, N); }
    return;
  }
  if (m === 'lab') { pod(c, x, 0, w, D, k, N, { dish: true, t }); return; }
  if (m === 'depot') {
    c.strokeStyle = rgb(dim([200, 198, 190], N)); c.lineWidth = Math.max(0.5, 0.15 * k); c.strokeRect((x - w / 2) * k, -D / 2 * k, w * k, D * k);
    for (let q = 0; q < 3; q++) { const tx = x - w / 2 + w * (q + 0.5) / 3; c.fillStyle = lin(c, 0, -D * 0.4 * k, 0, D * 0.4 * k, [[0, rgb(dim([240, 200, 124], N))], [1, rgb(dim([160, 110, 50], N))]]); c.beginPath(); c.roundRect((tx - w / 6 + 0.2) * k, -D * 0.4 * k, (w / 3 - 0.4) * k, D * 0.8 * k, D * 0.3 * k); c.fill(); }
    return;
  }
  if (m === 'skimmer') {
    pod(c, x, 0, w, D, k, N);
    if (world === 'jovus') for (const s2 of [-1, 1]) {
      const sw = Math.sin(t * 0.3 + s2) * 0.06, ax = x + s2 * w * 0.25, len = 9 + (lvl || 1) * 3, ex = ax + Math.sin(s2 * 0.35 + sw) * len, ey = Math.cos(s2 * 0.35 + sw) * len;
      line(c, [[ax * k, D / 2 * k], [ex * k, ey * k]], rgb(dim([190, 188, 180], N)), Math.max(0.6, 0.35 * k));
      c.fillStyle = rgb(dim([170, 160, 130], N)); c.beginPath(); c.moveTo((ex - 1.4) * k, ey * k); c.lineTo((ex + 1.4) * k, ey * k); c.lineTo((ex + 1) * k, (ey + 1.4) * k); c.lineTo((ex - 1) * k, (ey + 1.4) * k); c.closePath(); c.fill();
      for (let i = 0; i < 4; i++) { const ph = (t * 0.5 + i / 4 + s2) % 1; c.fillStyle = `rgba(230,240,248,${0.4 * (1 - ph)})`; c.beginPath(); c.arc((ex - s2 * ph * 4) * k, (ey + 1 + ph * 2) * k, (0.3 + ph * 0.8) * k, 0, TAU); c.fill(); }
    }
    return;
  }
  pod(c, x, 0, w, D, k, N);
}
// the sections in order along the train, a collar across each gap
function train(c, L, k, t, N, world) {
  const ms = [...L.mods].sort((a, b) => a.x - b.x);
  for (let i = 1; i < ms.length; i++) { const a = ms[i - 1], b = ms[i], x0 = a.x + a.w / 2, x1 = b.x - b.w / 2; if (x1 > x0 - 0.01) collar(c, x0 - 0.3, x1 + 0.3, 1.8, k, N); }
  for (const p of ms) section(c, p, k, t, N, world);
  return ms;
}
// ---- Halcyon's ring skimmer
export function vRefinery(c, L, k, t, N) {
  // the ring plane it rides in, faint bands behind everything
  const x0 = Math.min((L.left - 80) * k, -6000), x1 = Math.max((L.right + 80) * k, 6000);      // (past the screen's edges at any zoom: no box with ends)
  { const g = c.createLinearGradient(0, 4 * k, 0, 24 * k); g.addColorStop(0, 'rgba(230,214,176,0)'); g.addColorStop(0.5, 'rgba(230,214,176,0.08)'); g.addColorStop(1, 'rgba(230,214,176,0)');
    c.fillStyle = g; c.fillRect(x0, 4 * k, x1 - x0, 20 * k); }      // (a soft haze of ring ice: scenery, faint, no hard bands)
  for (let i = 0; i < 60; i++) { const x = L.left - 70 + H(i * 3) * (L.right - L.left + 140), y = 6 + H(i * 7) * 16; c.fillStyle = `rgba(230,224,206,${0.06 + H(i) * 0.03})`; c.fillRect(x * k, y * k, Math.max(0.6, 0.25 * k), Math.max(0.6, 0.25 * k)); }
  const ms = train(c, L, k, t, N, 'jovus'), a = ms[0], b = ms[ms.length - 1];
  sail(c, a.x - a.w / 2 + 0.6, -1, 8, 7, k, N, -0.25); sail(c, b.x + b.w / 2 - 0.6, -1, 8, 7, k, N, 0.25);
}
// ---- Nerea: the station in orbit and its tether down to the sea harbour
export function vSkyhook(c, L, k, t, N, o = {}) {
  const tip = o.tip || 60;
  // the tether, with a climber riding it, down to the harbour
  const sw = Math.sin(t * 0.35) * 0.02;
  c.save(); c.rotate(sw);
  line(c, [[0, 1 * k], [0, tip * k]], rgb(dim([226, 200, 138], N), 0.85), Math.max(0.8, 0.3 * k));
  const cy = (6 + ((t * 0.04) % 1) * (tip - 12)) * k; c.fillStyle = '#f06a2c'; c.fillRect(-0.9 * k, cy, 1.8 * k, 1.4 * k); c.fillStyle = rgb(WARM, 0.8); c.fillRect(-0.5 * k, cy + 0.3 * k, 1 * k, 0.5 * k);
  // the harbour: a floating ring of decks on the swell, sea pumps standing in it, buoys and a lit quay
  c.translate(0, tip * k);
  const n = Math.max(1, o.scoops || 1), W = 10 + n * 4, bob = Math.sin(t * 0.6) * 0.25 * k;
  c.fillStyle = 'rgba(40,100,128,0.6)'; c.beginPath(); c.ellipse(0, 1.8 * k, (W * 0.8) * k, 1.2 * k, 0, 0, TAU); c.fill();
  c.fillStyle = rgb(dim([214, 208, 196], N)); c.beginPath(); c.ellipse(0, 1 * k + bob, (W / 2) * k, 1.1 * k, 0, 0, TAU); c.fill();
  c.fillStyle = rgb(dim([170, 164, 152], N)); c.fillRect(-(W / 2) * k, 1 * k + bob, W * k, 0.7 * k);
  for (let i = 0; i < n + 1; i++) { const px = (-W / 2 + 2 + i * (W - 4) / Math.max(1, n)) * k;
    c.fillStyle = rgb(dim([200, 198, 190], N)); c.fillRect(px - 0.6 * k, -2.6 * k + bob, 1.2 * k, 3.6 * k);
    c.fillStyle = rgb(dim([90, 150, 180], N)); c.fillRect(px - 0.9 * k, -3.2 * k + bob, 1.8 * k, 0.8 * k);
    const ph = (t * 0.8 + i * 0.3) % 1; c.fillStyle = `rgba(220,240,246,${0.4 * (1 - ph)})`; c.beginPath(); c.arc(px + 1.4 * k, (1.6 - ph * 0.6) * k, (0.4 + ph) * k, 0, TAU); c.fill(); }
  for (let i = 0; i < 6; i++) { const lx = (-W / 2 + 0.8 + i * (W - 1.6) / 5) * k; c.fillStyle = N > 0.2 ? rgb(WARM, 0.9) : rgb(dim([90, 110, 124], N)); c.fillRect(lx - 0.3 * k, 0.6 * k + bob, 0.6 * k, 0.4 * k); if (N > 0.2) glow(c, lx, 0.8 * k + bob, 2.5 * k, WARM, 0.2 * N); }
  for (const s of [-1, 1]) { const bx = s * (W / 2 + 3) * k, by = 1.6 * k + Math.sin(t * 0.9 + s) * 0.3 * k; c.fillStyle = '#f06a2c'; c.beginPath(); c.arc(bx, by, 0.6 * k, Math.PI, 0); c.fill(); blink(c, bx, by - 1 * k, k, t, N, s); }
  c.restore();
  // the station: keel, sails and its sections
  const ms = train(c, L, k, t, N, 'aurelia'), a = ms[0], b = ms[ms.length - 1];
  sail(c, a.x - a.w / 2 + 0.6, -1, 7, 6, k, N, -0.2); sail(c, b.x + b.w / 2 - 0.6, -1, 7, 6, k, N, 0.2);
}
// ---- Vesper's satellites (Mike, 29 Dec 2026: "Satellite at solace looks terrible. Make more detailed"; picked C · Vesper
// glass): white panelled buses with a copper trim strip and glass optics. Survey: a faceted glass lens dome under the
// bus. Science: a long white telescope with a glazed bay and a sunshade. Comm: two reflectors and a glass relay dome.
// Cell-gridded arrays on yokes that unfold (f 0..1), star trackers, thrusters and nav lights. Drawn in the sketch's
// units (u px = 1/27 m) about the bus's centre; N: night 0..1
export function vSat(c, id, k, t, f = 1, N = 0) {
  const u = k / 27, ff = Math.max(0.05, f), lw = w2 => Math.max(0.3, w2) / u;
  c.save(); c.scale(u, u);
  const D = col => rgb(dim(col, N)), white = (x, y, w, h) => { c.fillStyle = lin(c, x, y, x + w, y + h, [[0, D([245, 243, 238])], [1, D([169, 166, 159])]]); c.fillRect(x, y, w, h);
      c.strokeStyle = 'rgba(0,0,0,0.2)'; c.lineWidth = lw(0.4); c.strokeRect(x, y, w, h); for (let q = 1; q < 3; q++) { c.beginPath(); c.moveTo(x + w * q / 3, y); c.lineTo(x + w * q / 3, y + h); c.stroke(); } },
    thrusters = (x, y, w, h) => { c.fillStyle = D([90, 95, 104]); for (const [a, b] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { c.beginPath(); c.moveTo(a - 2, b - 2); c.lineTo(a + 2, b - 2); c.lineTo(a + 3, b + 3); c.lineTo(a - 3, b + 3); c.fill(); } },
    bus = (x, y, w, h) => { white(x, y, w, h);
      // a copper foil skirt over the lower bus, crinkled, with its tape seams
      const fy = y + h * 0.62, fh = h * 0.38 - 3; c.fillStyle = lin(c, x, fy, x + w, fy + fh, [[0, D([214, 150, 92])], [0.5, D([160, 98, 52])], [1, D([206, 140, 80])]]); c.fillRect(x, fy, w, fh);
      c.strokeStyle = `rgba(255,220,170,${0.45 * (1 - N)})`; c.lineWidth = lw(0.2); for (let q = 0; q < w * fh / 40; q++) { const a = x + H(q * 3.1 + w) * w, b2 = fy + H(q * 7.7 + h) * fh; c.beginPath(); c.moveTo(a, b2); c.lineTo(a + H(q) * 5 - 2.5, b2 + H(q + 9) * 4 - 2); c.stroke(); }
      c.fillStyle = 'rgba(60,30,10,0.35)'; c.fillRect(x + w / 2 - 0.4, fy, 0.8, fh);
      // a radiator panel and an instrument box on the face, the mission stripe and its name plate
      c.fillStyle = D([226, 224, 218]); c.fillRect(x + w * 0.08, y + h * 0.1, w * 0.3, h * 0.44); c.strokeStyle = 'rgba(0,0,0,0.16)'; c.lineWidth = lw(0.2);
      for (let q = 1; q < 6; q++) { c.beginPath(); c.moveTo(x + w * 0.08, y + h * 0.1 + q * h * 0.44 / 6); c.lineTo(x + w * 0.38, y + h * 0.1 + q * h * 0.44 / 6); c.stroke(); }
      c.fillStyle = D([70, 74, 82]); c.fillRect(x + w * 0.58, y + h * 0.14, w * 0.28, h * 0.18); c.fillStyle = N > 0.15 ? '#4bff7a' : '#2f9a4c'; c.fillRect(x + w * 0.62, y + h * 0.19, 1.6, 1.6); c.fillStyle = '#f06a2c'; c.fillRect(x + w * 0.7, y + h * 0.19, 1.6, 1.6);
      c.fillStyle = '#f06a2c'; c.fillRect(x + w * 0.5, y + h * 0.42, w * 0.44, 2); c.fillStyle = D([60, 64, 72]); c.fillRect(x + w * 0.5, y + h * 0.48, w * 0.3, 1.2);
      c.fillStyle = D([230, 199, 154]); c.fillRect(x, y + h - 3, w, 3); c.fillStyle = D([184, 120, 70]); c.fillRect(x, y + h - 3, w, 0.8); thrusters(x, y, w, h); },
    wing = (x, y, w, h, dir) => { w *= ff;                 // (a solar wing on its yoke, unfolding outward)
      c.fillStyle = D([154, 158, 166]); c.fillRect(dir > 0 ? x : x - 14, y - 1.2, 14, 2.4);
      const x0 = dir > 0 ? x + 14 : x - 14 - w, n = Math.max(1, Math.round(w / 26));
      for (let q = 0; q < n; q++) { const px = x0 + q * (w / n) + 1, pw = w / n - 2; c.fillStyle = lin(c, px, y - h / 2, px + pw, y + h / 2, [[0, D([32, 50, 92])], [0.5, D([24, 38, 74])], [1, D([42, 61, 106])]]); c.fillRect(px, y - h / 2, pw, h);
        c.strokeStyle = 'rgba(150,170,220,0.35)'; c.lineWidth = lw(0.25); for (let a = 1; a < 6; a++) { c.beginPath(); c.moveTo(px + a * pw / 6, y - h / 2); c.lineTo(px + a * pw / 6, y + h / 2); c.stroke(); }
        for (let b = 1; b < 4; b++) { c.beginPath(); c.moveTo(px, y - h / 2 + b * h / 4); c.lineTo(px + pw, y - h / 2 + b * h / 4); c.stroke(); }
        c.fillStyle = `rgba(255,255,255,${0.07 * (1 - N)})`; c.fillRect(px, y - h / 2, pw * 0.4, h); }
      c.fillStyle = D([201, 196, 184]); c.fillRect(x0 - 1, y - h / 2 - 1.5, w + 2, 1.5); c.fillRect(x0 - 1, y + h / 2, w + 2, 1.5); },
    glass = a => `rgba(150,210,240,${a * (1 - 0.5 * N)})`, mull = () => { c.strokeStyle = `rgba(230,245,255,${0.8 * (1 - 0.6 * N)})`; c.lineWidth = lw(0.3); },
    dish = (x, y, r, ang) => { c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = lin(c, -r, 0, r, 0, [[0, D([245, 243, 238])], [1, D([169, 166, 159])]]); c.beginPath(); c.ellipse(0, 0, r * 0.32, r, 0, 0, TAU); c.fill();
      c.strokeStyle = D([214, 170, 80]); c.lineWidth = lw(0.4); c.stroke();
      c.strokeStyle = D([191, 194, 200]); c.lineWidth = lw(0.4); c.beginPath(); c.moveTo(r * 0.25, -r * 0.7); c.lineTo(r * 0.9, 0); c.lineTo(r * 0.25, r * 0.7); c.stroke(); c.fillStyle = D([74, 79, 87]); c.fillRect(r * 0.85, -3, 6, 6); c.restore(); },
    tracker = (x, y) => { c.fillStyle = D([43, 46, 52]); c.fillRect(x, y, 6, 8); c.fillStyle = '#1b3550'; c.beginPath(); c.arc(x + 3, y, 3, Math.PI, 0); c.fill(); },
    nav = (x, y, col, ph) => { const on = Math.floor(t * 0.9 + ph) % 2 === 0; c.fillStyle = on ? col : '#2a2a2a'; c.fillRect(x - 1.5, y - 1.5, 3, 3); if (on) { c.restore(); c.save(); c.scale(u, u); glow(c, x, y, 8, col === '#ff4b3a' ? [255, 75, 58] : [75, 255, 122], 0.35 + 0.3 * N); } },
    warm = (x, y, r) => { if (N > 0.15) glow(c, x, y, r, WARM, 0.25 * N); };
  if (id === 'sat2') {            // science: a telescope with a glazed instrument bay and a sunshade, one wing, a dish and a radiator
    wing(-30, 10, 64, 30, -1); bus(-30, -10, 60, 46);
    c.fillStyle = lin(c, -24, 0, 24, 0, [[0, D([143, 139, 132])], [0.4, D([240, 237, 230])], [1, D([119, 115, 108])]]); c.fillRect(-22, -110, 44, 100);
    c.fillStyle = D([217, 212, 202]); c.beginPath(); c.moveTo(-24, -110); c.lineTo(-30, -140); c.lineTo(24, -122); c.lineTo(24, -110); c.fill();
    c.fillStyle = '#0c0d0f'; c.beginPath(); c.moveTo(-22, -110); c.lineTo(22, -110); c.lineTo(22, -114); c.lineTo(-22, -114); c.fill();
    c.fillStyle = glass(0.55); c.fillRect(-22, -80, 44, 30); c.fillStyle = N > 0.15 ? 'rgba(255,214,150,0.95)' : 'rgba(255,214,150,0.7)'; c.fillRect(-6, -70, 12, 8); warm(0, -66, 30);
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(-22, -80, 44, 6);
    mull(); for (let q = 1; q < 4; q++) { c.beginPath(); c.moveTo(-22 + q * 11, -80); c.lineTo(-22 + q * 11, -50); c.stroke(); } c.strokeRect(-22, -80, 44, 30);
    c.strokeStyle = 'rgba(0,0,0,0.2)'; c.lineWidth = lw(0.3); for (let q = 1; q < 5; q++) { if (q === 2 || q === 3) continue; c.beginPath(); c.moveTo(-22, -110 + q * 20); c.lineTo(22, -110 + q * 20); c.stroke(); }
    c.fillStyle = D([184, 120, 70]); c.fillRect(-22, -48, 44, 2);
    dish(44, 20, 14, 0.3); c.fillStyle = D([233, 230, 223]); c.fillRect(30, -8, 24, 40); c.strokeStyle = 'rgba(0,0,0,0.15)'; c.lineWidth = lw(0.3); for (let q = 1; q < 6; q++) { c.beginPath(); c.moveTo(30 + q * 4, -8); c.lineTo(30 + q * 4, 32); c.stroke(); }
    tracker(-10, 36); nav(-28, 32, '#ff4b3a', 0.4); nav(28, -8, '#4bff7a', 0);
  } else if (id === 'comm1') {    // comm: two big reflectors, long wings, a glass relay dome on top and a whip below
    wing(-24, 0, 60, 26, -1); wing(24, 0, 60, 26, 1); bus(-24, -26, 48, 52);
    dish(-34, -50, 26, -0.5 + Math.sin(t * 0.05) * 0.05); dish(34, -50, 26, 0.5 + Math.PI - Math.sin(t * 0.05) * 0.05);
    c.fillStyle = glass(0.5); c.beginPath(); c.arc(0, -26, 12, Math.PI, 0); c.fill(); mull(); c.beginPath(); c.arc(0, -26, 12, Math.PI, 0); c.stroke(); c.beginPath(); c.arc(0, -26, 7, Math.PI, 0); c.stroke();
    c.beginPath(); c.moveTo(0, -38); c.lineTo(0, -26); c.moveTo(-8.5, -34.5); c.lineTo(0, -26); c.moveTo(8.5, -34.5); c.lineTo(0, -26); c.stroke();
    c.fillStyle = N > 0.15 ? 'rgba(255,214,150,0.9)' : 'rgba(255,214,150,0.5)'; c.beginPath(); c.arc(0, -28, 2.5, 0, TAU); c.fill(); warm(0, -30, 20);
    c.strokeStyle = D([191, 194, 200]); c.lineWidth = lw(0.4); c.beginPath(); c.moveTo(0, 26); c.lineTo(0, 50); c.stroke(); c.fillStyle = D([217, 212, 202]); c.beginPath(); c.arc(0, 54, 5, 0, TAU); c.fill();
    tracker(12, -34); nav(22, 24, '#4bff7a', 0); nav(-22, 24, '#ff4b3a', 0.4);
  } else {                        // survey: a faceted glass lens dome under the bus, two wings, a whip antenna
    wing(-28, 0, 62, 34, -1); wing(28, 0, 62, 34, 1); bus(-28, -30, 56, 60);
    c.fillStyle = D([80, 84, 92]); c.fillRect(-20, 30, 40, 4);
    c.fillStyle = glass(0.5); c.beginPath(); c.arc(0, 34, 18, 0, Math.PI); c.fill();
    c.fillStyle = 'rgba(20,40,70,0.55)'; c.beginPath(); c.arc(0, 38, 8, 0, TAU); c.fill(); c.fillStyle = 'rgba(120,180,255,0.8)'; c.beginPath(); c.arc(-2, 36, 2.5, 0, TAU); c.fill();
    mull(); for (let q = 1; q < 4; q++) { c.beginPath(); c.arc(0, 34, 18 * q / 4, 0, Math.PI); c.stroke(); }
    c.beginPath(); c.moveTo(0, 34); c.lineTo(0, 52); c.moveTo(-18, 34); c.lineTo(18, 34); c.moveTo(0, 34); c.lineTo(-12.7, 46.7); c.moveTo(0, 34); c.lineTo(12.7, 46.7); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.ellipse(-8, 40, 4, 2, 0.6, 0, TAU); c.fill();
    tracker(14, -40); c.strokeStyle = D([191, 194, 200]); c.lineWidth = lw(0.4); c.beginPath(); c.moveTo(-20, -30); c.lineTo(-26, -56); c.stroke(); nav(-26.5, -56.5, '#ff4b3a', 0.4); nav(26, -28, '#4bff7a', 0);
  }
  c.restore();
}
// ---- Skydock's modules: the same sizes as Sol's (d: the module's length and width, in its own frame along x)
export function vStationModule(c, m, d, k, t, seed, N) {
  const L = d.L, D = d.D, tube = (l, w) => { c.fillStyle = lin(c, 0, -w * k / 2, 0, w * k / 2, [[0, rgb(dim([236, 234, 226], N))], [1, rgb(dim([150, 148, 140], N))]]); c.fillRect(-l * k / 2, -w * k / 2, l * k, w * k); };
  if (m === 'core') {
    tube(L, D * 0.5);
    for (const s of [-1, 1]) { c.fillStyle = rgb(dim([214, 212, 204], N)); c.fillRect((s * L / 2 - (s > 0 ? 0.8 : 0)) * k, -D * 0.32 * k, 0.8 * k, D * 0.64 * k); }
    bubble(c, 0, 0, D * 0.62, k, N);
    c.fillStyle = rgb(dim(GOLD, N, 0.8)); c.fillRect(-D * 0.62 * k, -0.18 * k, D * 1.24 * k, 0.36 * k);
    return;
  }
  // (Mike, 29 Dec 2026: "Skydock modules ... look bland. Also add more glass to them"; picked A · Glass bands) every
  // module is a white hull wearing wide glazed bands, its rooms (or the greenhouse's crops) showing through
  if (m === 'hab') { hull(c, L, D, k, N, seed); band(c, -L * 0.4, L * 0.8, -D * 0.2, D * 0.34, k, N, seed, 'warm'); band(c, -L * 0.4, L * 0.8, D * 0.2, D * 0.26, k, N, seed + 7, 'warm');
    for (const s2 of [-1, 1]) cupola(c, s2 * L * 0.22, -D / 2, D * 0.22, k, N); ends(c, L, D, k, N); return; }
  if (m === 'bio') { hull(c, L, D * 0.95, k, N, seed); band(c, -L * 0.42, L * 0.84, 0, D * 0.62, k, N, seed, 'green'); ends(c, L, D * 0.95, k, N);
    if (N > 0.2) glow(c, 0, 0, L * 0.6 * k, [255, 120, 200], 0.1 * N); return; }
  if (m === 'depot') { tube(L, D * 0.3); tanks(c, 0, L * 0.92, 3, k, N); band(c, -L * 0.12, L * 0.24, 0, D * 0.2, k, N, seed, 'warm'); return; }
  if (m === 'air') { hull(c, L, D * 0.8, k, N, seed); band(c, -L * 0.34, L * 0.42, 0, D * 0.3, k, N, seed, 'warm'); ends(c, L, D * 0.8, k, N);
    cupola(c, -L * 0.1, -D * 0.4, D * 0.3, k, N);
    c.strokeStyle = rgb(dim([110, 112, 118], N)); c.lineWidth = Math.max(0.5, 0.12 * k); c.beginPath(); c.arc(L * 0.3 * k, 0, D * 0.22 * k, 0, TAU); c.stroke();
    c.fillStyle = rgb(dim([200, 198, 190], N)); c.beginPath(); c.arc(L * 0.3 * k, 0, D * 0.16 * k, 0, TAU); c.fill(); return; }
  if (m === 'obs') { hull(c, L, D * 0.85, k, N, seed); band(c, -L * 0.4, L * 0.8, -D * 0.08, D * 0.4, k, N, seed, 'warm'); ends(c, L, D * 0.85, k, N);
    bay(c, 0, D * 0.42, L * 0.5, D * 0.42, k, N); return; }
  hull(c, L, D * 0.9, k, N, seed); band(c, -L * 0.4, L * 0.8, -D * 0.04, D * 0.44, k, N, seed, 'warm'); ends(c, L, D * 0.9, k, N);
  if (m === 'lab') { const dx = L * 0.22 * k, dy = -D * 0.45 * k; line(c, [[dx, dy], [dx, dy - D * 0.5 * k]], rgb(dim([150, 150, 146], N)), Math.max(0.5, 0.1 * k));
    c.save(); c.translate(dx, dy - D * 0.5 * k); c.rotate(-0.5 + Math.sin(t * 0.06) * 0.15); c.fillStyle = rgb(dim(WHITE, N)); c.beginPath(); c.ellipse(0, 0, D * 0.42 * k, D * 0.13 * k, 0, 0, TAU); c.fill(); c.restore();
    c.fillStyle = rgb(dim([120, 124, 132], N)); c.fillRect(-L * 0.3 * k, D * 0.42 * k, L * 0.24 * k, D * 0.14 * k); }    // (an experiment pallet under the lab)
}
// a module's white hull: shaded like a cylinder, its blanket seams and a gold handrail
function hull(c, L, D, k, N, seed) {
  const w = L * k, h = D * k, f = q => rgb(dim([236 * q, 233 * q, 226 * q], N));
  c.fillStyle = lin(c, 0, -h / 2, 0, h / 2, [[0, f(0.74)], [0.18, f(1.03)], [0.42, f(0.95)], [0.85, f(0.56)], [1, f(0.42)]]);
  c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, h * 0.34); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.13)'; c.lineWidth = Math.max(0.3, 0.04 * k); const n = Math.max(2, Math.round(L / 1.2));
  for (let i = 1; i < n; i++) { const x = -w / 2 + i * w / n; c.beginPath(); c.moveTo(x, -h / 2 + 0.1 * k); c.lineTo(x, h / 2 - 0.1 * k); c.stroke(); }
  c.strokeStyle = rgb(dim([214, 178, 90], N), 0.8); c.lineWidth = Math.max(0.3, 0.06 * k); c.beginPath(); c.moveTo(-w / 2 + 0.3 * k, -h * 0.42); c.lineTo(w / 2 - 0.3 * k, -h * 0.42); c.stroke();
}
// a band of glazing round a module, centred at y, thick th: the rooms behind it (or crops) lit, the glass catching the
// sun on top, mullions, white trim above and below. warm rooms by night, dim by day
function band(c, x0, L, y, th, k, N, seed, kind) {
  const X0 = x0 * k, W = L * k, Y = y * k, T2 = th * k / 2;
  c.save(); c.beginPath(); c.rect(X0, Y - T2, W, 2 * T2); c.clip();
  c.fillStyle = rgb(dim([27, 38, 51], N * 0.5)); c.fillRect(X0, Y - T2, W, 2 * T2);
  const n = Math.max(3, Math.round(L / 0.9));
  for (let i = 0; i < n; i++) { const x = X0 + (i + 0.15 + H(seed + i) * 0.2) * W / n, ww = W / n * 0.62, r = H(seed * 3 + i);
    if (kind === 'green') { c.fillStyle = rgb(r < 0.6 ? [95, 138, 82] : [122, 163, 95], 0.75 + 0.25 * N); c.fillRect(x, Y - T2 * 0.1 + r * T2 * 0.3, ww, T2 * 0.9);
      c.fillStyle = rgb([150, 200, 110], 0.6); c.fillRect(x, Y - T2 * 0.1 + r * T2 * 0.3, ww, T2 * 0.18); }
    else { const on = r < 0.7, x2 = X0 + i * W / n; c.fillStyle = on ? rgb(mix([214, 190, 150], WARM, N), 0.7 + 0.3 * N) : rgb(dim([70, 84, 100], N * 0.5)); c.fillRect(x2, Y - T2, W / n, 2 * T2);
      c.fillStyle = rgb([40, 44, 52], 0.55); c.fillRect(x2, Y + T2 * 0.45, W / n, T2 * 0.55); c.fillRect(x2 + W / n - Math.max(0.4, 0.06 * k), Y - T2, Math.max(0.4, 0.06 * k), 2 * T2);   // (the deck and the wall between rooms)
      if (on) { c.fillStyle = 'rgba(255,248,230,0.9)'; c.fillRect(x2 + W / n * 0.25, Y - T2 + 0.04 * k, W / n * 0.5, Math.max(0.4, 0.06 * k));            // (the ceiling light)
        const fx = x2 + W / n * (0.25 + H(seed + i * 5) * 0.4); c.fillStyle = rgb([50, 46, 46], 0.75); c.fillRect(fx, Y - T2 * 0.05, Math.max(0.5, 0.12 * k), T2 * 0.5); c.beginPath(); c.arc(fx + 0.06 * k, Y - T2 * 0.15, Math.max(0.4, 0.09 * k), 0, TAU); c.fill(); }   // (someone in the room)
      else { c.fillStyle = rgb(dim([120, 130, 140], N * 0.5), 0.6); c.fillRect(x2 + W / n * 0.2, Y - T2 * 0.4, W / n * 0.25, T2 * 0.85); } } }   // (racks in a dim room)
  if (kind === 'green') { c.fillStyle = `rgba(255,150,220,${0.08 + 0.22 * N})`; c.fillRect(X0, Y - T2, W, T2 * 0.5); }
  c.fillStyle = lin(c, 0, Y - T2, 0, Y + T2, [[0, `rgba(200,235,255,${0.4 * (1 - N * 0.7)})`], [0.3, 'rgba(200,235,255,0.05)'], [1, 'rgba(0,0,0,0.32)']]); c.fillRect(X0, Y - T2, W, 2 * T2);
  c.strokeStyle = rgb(dim([230, 238, 246], N), 0.75); c.lineWidth = Math.max(0.3, 0.05 * k);
  for (let i = 0; i <= Math.round(L / 0.55); i++) { const x = X0 + i * W / Math.round(L / 0.55); c.beginPath(); c.moveTo(x, Y - T2); c.lineTo(x, Y + T2); c.stroke(); }
  c.restore();
  if (N > 0.2 && kind !== 'green') glow(c, X0 + W / 2, Y, W * 0.55, WARM, 0.08 * N);
  c.fillStyle = rgb(dim([217, 212, 202], N)); c.fillRect(X0, Y - T2 - 0.1 * k, W, Math.max(0.5, 0.12 * k)); c.fillRect(X0, Y + T2 - 0.02 * k, W, Math.max(0.5, 0.12 * k));
}
// the module's ends: grey berthing rings with the orange stripe inboard of them, RCS quads and nav lights
function ends(c, L, D, k, N) {
  const w = L * k, h = D * k;
  for (const s2 of [-1, 1]) { const x = s2 * w / 2;
    c.fillStyle = rgb(dim([150, 148, 142], N)); c.fillRect(x - (s2 > 0 ? 0.3 * k : 0), -h * 0.44, 0.3 * k, h * 0.88);
    c.fillStyle = '#f06a2c'; c.fillRect(x - s2 * 0.55 * k - 0.08 * k, -h / 2 + 0.06 * k, Math.max(0.5, 0.16 * k), h - 0.12 * k);
    c.fillStyle = rgb(dim([90, 92, 98], N)); c.fillRect(x - s2 * 0.95 * k - 0.15 * k, -h / 2 - 0.25 * k, 0.3 * k, 0.3 * k); c.fillRect(x - s2 * 0.95 * k - 0.15 * k, h / 2 - 0.05 * k, 0.3 * k, 0.3 * k); }
  c.fillStyle = N > 0.2 ? '#ff5a3c' : '#c8462c'; c.fillRect(-w / 2 + 0.2 * k, -h / 2 + 0.05 * k, Math.max(0.5, 0.14 * k), Math.max(0.5, 0.14 * k));
  c.fillStyle = N > 0.2 ? '#4bff7a' : '#2f9a4c'; c.fillRect(w / 2 - 0.34 * k, -h / 2 + 0.05 * k, Math.max(0.5, 0.14 * k), Math.max(0.5, 0.14 * k));
}
// a cupola: a faceted glass bay standing up off the hull (or down, r < 0 never: it stands on the -y side at y)
function cupola(c, x, y, r, k, N) {
  const X = x * k, Y = y * k, R = r * k;
  c.fillStyle = rgb(dim([216, 212, 204], N)); c.beginPath(); c.moveTo(X - R, Y + 0.05 * k); c.lineTo(X - R * 0.7, Y - R * 0.8); c.lineTo(X + R * 0.7, Y - R * 0.8); c.lineTo(X + R, Y + 0.05 * k); c.fill();
  for (let i = 0; i < 3; i++) { const wx = X - R * 0.62 + i * R * 0.42, wy = Y - R * 0.68;
    c.fillStyle = lin(c, wx, wy, wx + R * 0.34, wy + R * 0.55, [[0, N > 0.2 ? rgb(WARM, 0.9) : '#9fd2ff'], [0.4, '#1b3550'], [1, '#0b1522']]); c.fillRect(wx, wy, R * 0.32, R * 0.55); }
}
// the observatory's big window bay underneath: a faceted glass bay with its telescope barrel pointing out
function bay(c, x, y, w, h, k, N) {
  const X = x * k, Y = y * k, W = w * k, Hh = h * k;
  c.fillStyle = rgb(dim([216, 212, 204], N)); c.beginPath(); c.moveTo(X - W / 2 - 0.3 * k, Y); c.lineTo(X - W / 2, Y + Hh); c.lineTo(X + W / 2, Y + Hh); c.lineTo(X + W / 2 + 0.3 * k, Y); c.fill();
  const n = Math.max(3, Math.round(w / 0.7));
  for (let i = 0; i < n; i++) { const wx = X - W / 2 + 0.1 * k + i * (W - 0.2 * k) / n;
    c.fillStyle = lin(c, wx, Y, wx + W / n, Y + Hh, [[0, N > 0.2 ? rgb(WARM, 0.85) : '#9fd2ff'], [0.4, '#1b3550'], [1, '#0b1522']]); c.fillRect(wx, Y + 0.08 * k, W / n - 0.12 * k, Hh - 0.16 * k); }
  c.fillStyle = lin(c, X - 0.5 * k, 0, X + 0.5 * k, 0, [[0, rgb(dim([240, 238, 232], N))], [1, rgb(dim([140, 138, 132], N))]]); c.fillRect(X + W * 0.25, Y + Hh * 0.3, 0.8 * k, Hh * 1.3);
  c.fillStyle = '#0c0d0f'; c.fillRect(X + W * 0.25, Y + Hh * 1.6 - 0.12 * k, 0.8 * k, 0.12 * k);
}

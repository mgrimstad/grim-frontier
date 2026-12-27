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
// ---- Vesper's satellites: a hexagonal bus in a white frame with a glass face, gold sails that unfold (f 0..1)
export function vSat(c, id, k, t, f = 1, N = 0) {
  const hex = (r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * k, Math.sin(a) * r * k); } c.closePath(); c.fill(); };
  const sailPair = (y, len, h) => { for (const s of [-1, 1]) {
    line(c, [[s * 0.85 * k, y * k], [s * 1.25 * k, y * k]], rgb(dim([170, 170, 166], N)), Math.max(0.4, 0.08 * k));
    const L2 = len * Math.max(0.05, f), x0 = s * 1.25 * k, x1 = s * (1.25 + L2) * k;
    c.fillStyle = lin(c, x0, 0, x1, 0, [[0, rgb(dim(mix(GOLD, [255, 240, 200], 0.4), N, 0.8))], [1, rgb(dim(GOLD, N, 0.8))]]);
    c.beginPath(); c.moveTo(x0, (y - h * 0.5) * k); c.lineTo(x1, (y - h * 0.35) * k); c.lineTo(x1, (y + h * 0.35) * k); c.lineTo(x0, (y + h * 0.5) * k); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(90,60,20,0.35)'; c.lineWidth = Math.max(0.3, 0.04 * k); for (let q = 1; q < 4; q++) { const x = x0 + (x1 - x0) * q / 4; c.beginPath(); c.moveTo(x, (y - h * 0.46) * k); c.lineTo(x, (y + h * 0.46) * k); c.stroke(); } } };
  if (id === 'sat2') { sailPair(-0.6, 3.6, 1.2); sailPair(0.8, 2.6, 1.0); }
  else sailPair(0, id === 'comm1' ? 2.8 : 3.2, 1.3);
  hex(1.05, rgb(dim([236, 234, 226], N))); hex(0.78, rgb(dim([120, 170, 196], N)));
  c.fillStyle = N > 0.2 ? rgb(WARM, 0.6) : 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(-0.2 * k, -0.2 * k, 0.2 * k, 0, TAU); c.fill();
  c.fillStyle = '#f06a2c'; c.fillRect(-0.7 * k, 0.62 * k, 1.4 * k, Math.max(0.6, 0.1 * k));
  if (id === 'sat2') {            // a telescope barrel out of the bottom face
    c.fillStyle = lin(c, -0.45 * k, 0, 0.45 * k, 0, [[0, rgb(dim([240, 238, 232], N))], [1, rgb(dim([140, 138, 132], N))]]); c.fillRect(-0.45 * k, 0.9 * k, 0.9 * k, 2.2 * k);
    c.fillStyle = '#0c0d0f'; c.beginPath(); c.ellipse(0, 3.1 * k, 0.45 * k, 0.12 * k, 0, 0, TAU); c.fill();
  } else if (id === 'comm1') {    // a big dish on a short boom over the top, and a whip
    line(c, [[0, -1 * k], [0, -1.7 * k]], rgb(dim([170, 170, 166], N)), Math.max(0.5, 0.1 * k));
    c.save(); c.translate(0, -2 * k); c.rotate(Math.sin(t * 0.05) * 0.1); c.fillStyle = rgb(dim([244, 242, 236], N)); c.beginPath(); c.ellipse(0, 0, 1.5 * k, 0.45 * k, 0, 0, TAU); c.fill(); c.fillStyle = rgb(dim([190, 200, 206], N)); c.beginPath(); c.ellipse(0, -0.06 * k, 1.2 * k, 0.3 * k, 0, 0, TAU); c.fill(); c.restore();
    line(c, [[0.7 * k, -0.9 * k], [1.1 * k, -2.6 * k]], rgb(dim([170, 170, 166], N)), Math.max(0.3, 0.04 * k));
  } else {                        // the survey camera: a short lens below
    c.fillStyle = rgb(dim([60, 64, 70], N)); c.fillRect(-0.3 * k, 0.9 * k, 0.6 * k, 0.8 * k); c.fillStyle = 'rgba(90,120,170,0.6)'; c.beginPath(); c.ellipse(0, 1.7 * k, 0.3 * k, 0.08 * k, 0, 0, TAU); c.fill();
  }
  blink(c, 0.9 * k, -0.6 * k, k * 0.5, t, Math.max(0.3, N), 0.4);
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
  if (m === 'hab') { drum(c, 0, 0, L, D, k, N, seed); return; }
  if (m === 'bio') { drum(c, 0, 0, L, D * 0.9, k, N, seed); c.fillStyle = `rgba(140,220,120,${0.35 + 0.3 * N})`; c.fillRect(-L * 0.3 * k, -D * 0.2 * k, L * 0.6 * k, D * 0.14 * k); return; }
  if (m === 'depot') { tube(L, D * 0.3); tanks(c, 0, L * 0.92, 3, k, N); return; }
  if (m === 'air') { pod(c, 0, 0, L, D * 0.8, k, N); c.strokeStyle = rgb(dim([120, 120, 116], N)); c.lineWidth = Math.max(0.5, 0.12 * k); c.beginPath(); c.arc((L * 0.3) * k, 0, D * 0.25 * k, 0, TAU); c.stroke(); return; }
  if (m === 'obs') { pod(c, 0, 0, L, D * 0.85, k, N); c.save(); c.translate(0, D * 0.42 * k); c.fillStyle = lin(c, -0.5 * k, 0, 0.5 * k, 0, [[0, rgb(dim([240, 238, 232], N))], [1, rgb(dim([140, 138, 132], N))]]); c.fillRect(-0.55 * k, 0, 1.1 * k, D * 0.7 * k); c.fillStyle = '#0c0d0f'; c.fillRect(-0.55 * k, D * 0.7 * k - 0.15 * k, 1.1 * k, 0.15 * k); c.restore(); return; }
  pod(c, 0, 0, L, D * 0.9, k, N, { dish: m === 'lab', t });
}

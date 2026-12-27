// Vesper's colonies, each built for its own world (Mike's picks, 27 Dec 2026). Same modules, levels and widths as Sol's
// colonies, so the layout, taps and gameplay are unchanged; only the buildings differ:
//   selene → Lantern: buried under regolith mounds, seen by their skylights, airlocks and masts
//   rubra  → Umbra:   snow-covered glass domes on the frozen plain, joined by drifted-over tunnels
//   ignis  → Fornax:  long halls on stilts above the lava, heat-shield roofs and cooling fins
// Units: metres, ground at y = 0 (up is negative y), x = 0 the module's middle; k = px per metre. N = night 0..1.
const TAU = Math.PI * 2;
const H = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
const NITE = [14, 16, 24];
const dim = (c, N, f = 0.72) => mix(c, NITE, N * f);
const WARM = [255, 210, 140], MOSS = [140, 220, 120], COOL = [150, 210, 255];

function lin(c, x0, y0, x1, y1, st) { const g = c.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, s]) => g.addColorStop(o, s)); return g; }
function box(c, x, y, w, h, f) { c.fillStyle = f; c.fillRect(x, y, w, h); }
function poly(c, p, f) { c.fillStyle = f; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.closePath(); c.fill(); }
function line(c, p, s, w) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.stroke(); }
function glow(c, x, y, r, col, a) { if (a < 0.01) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgb(col, a)); g.addColorStop(1, rgb(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
// a light seen from outside: dim glass by day, warm and glowing at night
function lit(c, x, y, w, h, N, col = WARM, seed = 0) {
  const on = N > 0.15 && H(seed) > 0.18;
  box(c, x, y, w, h, on ? rgb(col, 0.6 + 0.4 * N) : rgb(mix([70, 86, 98], col, 0.12)));
  if (on) glow(c, x + w / 2, y + h / 2, Math.max(w, h) * 1.6, col, 0.18 * N);
}
function blink(c, x, y, k, t, N, ph = 0) {
  const on = Math.floor(t * 0.9 + ph) % 2 === 0;
  c.fillStyle = on ? '#ff5a3c' : '#5a2016'; c.beginPath(); c.arc(x, y, Math.max(0.8, 0.25 * k), 0, TAU); c.fill();
  if (on) glow(c, x, y, 2.2 * k, [255, 90, 60], 0.3 * Math.max(0.3, N));
}
function mast(c, x, g, h, k, t, N) { line(c, [[x, g], [x, g - h]], rgb(dim([150, 150, 146], N)), Math.max(0.8, 0.12 * k)); blink(c, x, g - h, k, t, N, x * 0.01); }

// ---------------------------------------------------------------- Lantern: buried under regolith
const REG = [132, 125, 116], REG_D = [96, 90, 84], METAL = [200, 198, 190];
// the height of a mound's surface at x (metres from its middle): flat crown, falling shoulders. Things standing on a mound
// sit on this (they floated beside its shoulders when placed by a fixed height)
const moundY = (x, w, h) => { const W = w / 2 * 1.08, cr = W * 0.14, a = Math.abs(x); if (a <= cr) return h; const v = Math.min(1, (a - cr) / (W - cr)); return h * Math.pow(Math.max(0, 1 - v * v), 0.85); };
// a mound of regolith over a buried module: soft shoulders, a concrete collar at its foot, banked contour lines, pebbles
function mound(c, w, h, k, N, seed) {
  const W = w * k / 2, Hh = h * k;
  c.fillStyle = lin(c, 0, -Hh, 0, 0, [[0, rgb(dim(mix(REG, [255, 255, 255], 0.1), N))], [0.7, rgb(dim(REG, N))], [1, rgb(dim(REG_D, N))]]);
  c.beginPath(); c.moveTo(-W * 1.08, 0); for (let i = 0; i <= 24; i++) { const x = -w / 2 * 1.08 + i / 24 * w * 1.08; c.lineTo(x * k, -moundY(x, w, h) * k); } c.closePath(); c.fill();
  c.fillStyle = lin(c, -W, 0, W * 1.08, 0, [[0, 'rgba(255,255,255,0.06)'], [0.45, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.2)']]); c.fill();
  c.strokeStyle = rgb(dim(REG_D, N), 0.45); c.lineWidth = Math.max(0.4, 0.07 * k);       // the banked layers of the overburden
  for (const f of [0.3, 0.55, 0.78]) { c.beginPath(); for (let i = 0; i <= 16; i++) { const x = (-0.5 + i / 16) * w * 1.08 * (1 - f * 0.35); c[i ? 'lineTo' : 'moveTo'](x * k, -moundY(x, w, h) * k * (1 - f) - 0.2 * k); } c.stroke(); }
  c.fillStyle = rgb(dim([170, 166, 158], N)); c.fillRect(-W * 1.1, -0.45 * k, W * 2.2, 0.45 * k);
  for (let i = 0; i < 6 + w / 3; i++) { const x = (H(seed + i) - 0.5) * w * 0.9, y = moundY(x, w, h) * (0.15 + H(seed * 3 + i) * 0.6); c.fillStyle = rgb(dim(REG_D, N), 0.8); c.beginPath(); c.ellipse(x * k, -y * k, (0.2 + H(i) * 0.3) * k, 0.12 * k, 0, 0, TAU); c.fill(); }
}
// a skylight dome set into the regolith at x (metres) on a mound of width w and height h
function skylight(c, xm, w, h, r, k, N) {
  const x = xm * k, y = -(moundY(xm, w, h) - 0.12) * k;
  c.fillStyle = rgb(dim(METAL, N)); c.fillRect(x - r * k * 1.15, y - 0.25 * k, r * k * 2.3, 0.35 * k);
  const on = N > 0.15;
  c.fillStyle = on ? rgb(WARM, 0.75 + 0.25 * N) : rgb(dim([150, 178, 194], N)); c.beginPath(); c.ellipse(x, y - 0.25 * k, r * k, r * k * 0.75, 0, Math.PI, 0); c.fill();
  c.strokeStyle = `rgba(255,255,255,${0.35 * (1 - N * 0.8)})`; c.lineWidth = Math.max(0.5, 0.06 * k); c.beginPath(); c.ellipse(x, y - 0.25 * k, r * k * 0.6, r * k * 0.5, 0, Math.PI * 1.15, Math.PI * 1.6); c.stroke();
  for (let i = 1; i < 4; i++) { const a = Math.PI + i * Math.PI / 4; line(c, [[x, y - 0.25 * k], [x + Math.cos(a) * r * k, y - 0.25 * k + Math.sin(a) * r * k * 0.75]], `rgba(60,70,80,${0.35 * (1 - N * 0.6)})`, Math.max(0.3, 0.04 * k)); }
  if (on) glow(c, x, y - r * k * 0.5, r * k * 3, WARM, 0.22 * N);
}
// the airlock: a framed portal into the mound, a lit inner door, a lamp over it and the orange sill
function airlock(c, xm, k, N, w = 2.4, h = 2.8) {
  const x = xm * k;
  poly(c, [[x - w * 0.75 * k, 0], [x - w * 0.58 * k, -h * k], [x + w * 0.58 * k, -h * k], [x + w * 0.75 * k, 0]], rgb(dim(METAL, N)));
  poly(c, [[x - w * 0.58 * k, -h * k], [x + w * 0.58 * k, -h * k], [x + w * 0.5 * k, -(h - 0.35) * k], [x - w * 0.5 * k, -(h - 0.35) * k]], rgb(dim([150, 148, 140], N)));
  lit(c, x - w * 0.35 * k, -h * 0.78 * k, w * 0.7 * k, h * 0.78 * k, N, WARM, xm);
  line(c, [[x, -h * 0.78 * k], [x, 0]], `rgba(0,0,0,0.25)`, Math.max(0.3, 0.05 * k));
  c.fillStyle = N > 0.15 ? rgb(WARM) : rgb(dim([240, 236, 226], N)); c.fillRect(x - 0.3 * k, -(h + 0.3) * k, 0.6 * k, 0.22 * k); if (N > 0.15) glow(c, x, -(h + 0.2) * k, 2.4 * k, WARM, 0.3 * N);
  box(c, x - w * 0.75 * k, -0.25 * k, w * 1.5 * k, 0.25 * k, '#f06a2c');
}
function dish(c, x, y, r, k, t, N, ang = -0.6) { line(c, [[x, y], [x, y - r * 0.9 * k]], rgb(dim([150, 150, 146], N)), Math.max(0.5, 0.1 * k)); c.save(); c.translate(x, y - r * 0.9 * k); c.rotate(ang + Math.sin(t * 0.06 + x) * 0.08); c.fillStyle = rgb(dim([236, 236, 232], N)); c.beginPath(); c.ellipse(0, 0, r * k, r * 0.32 * k, 0, 0, TAU); c.fill(); c.fillStyle = rgb(dim([196, 200, 204], N)); c.beginPath(); c.ellipse(0, -0.04 * k, r * 0.8 * k, r * 0.22 * k, 0, 0, TAU); c.fill(); c.restore(); }
const LANTERN = {
  hub(c, w, lvl, k, t, N) {
    const h = 6 + lvl * 2.2;
    if (lvl >= 3) for (const s of [-1, 1]) { c.save(); c.translate(s * w * 0.42 * k, 0); mound(c, w * 0.26, h * 0.42, k, N, 13 + s); c.restore(); }      // side mounds once it has grown
    mound(c, w, h, k, N, 11);
    const r0 = 1.4 + lvl * 0.4; skylight(c, 0, w, h, r0, k, N);
    for (let i = 1; i < Math.min(lvl + 1, 5); i++) for (const s of [-1, 1]) skylight(c, s * i * w * 0.075, w, h, 0.7, k, N);
    airlock(c, -w * 0.22, k, N, 3, 3.2); airlock(c, w * 0.22, k, N);
    mast(c, w * 0.06 * k, -(h + 1) * k, (4 + lvl * 1.6) * k, k, t, N);
    if (lvl >= 2) dish(c, -w * 0.12 * k, -moundY(-w * 0.12, w, h) * k, 1.2 + lvl * 0.2, k, t, N);
    if (lvl >= 4) for (let i = 0; i < 9; i++) { const x = (-0.42 + i * 0.105) * w; c.fillStyle = N > 0.15 ? '#ffb070' : rgb(dim([200, 190, 170], N)); c.fillRect(x * k - 0.15 * k, -0.7 * k, 0.3 * k, 0.25 * k); }
  },
  hab(c, w, lvl, k, t, N) {
    const h = 4.4 + lvl * 1.2; mound(c, w, h, k, N, 23);
    const n = lvl + 1; for (let i = 0; i < n; i++) skylight(c, (i - (n - 1) / 2) * (w * 0.6 / n), w, h, 0.7, k, N);
    airlock(c, w * 0.32, k, N); if (lvl >= 3) airlock(c, -w * 0.32, k, N, 2, 2.4);
    if (lvl >= 5) skylight(c, 0, w, h, 1.6, k, N);
  },
  mine(c, w, lvl, k, t, N) {
    const h = 3 + lvl * 0.7, mx = -w * 0.2; c.save(); c.translate(mx * k, 0); mound(c, w * 0.5, h, k, N, 31); c.restore();
    const px = w * 0.2 * k, pw = w * 0.3 * k;                        // the open pit, terraced as it deepens
    poly(c, [[px - pw / 2, 0], [px - pw * 0.3, (1 + lvl * 0.25) * k], [px + pw * 0.3, (1 + lvl * 0.25) * k], [px + pw / 2, 0]], rgb(dim([60, 56, 52], N)));
    for (let q = 1; q < Math.min(lvl, 4); q++) line(c, [[px - pw * (0.5 - q * 0.05), q * 0.3 * k], [px + pw * (0.5 - q * 0.05), q * 0.3 * k]], rgb(dim([90, 84, 78], N)), Math.max(0.4, 0.08 * k));
    const sw = Math.sin(t * 0.8) * 0.25, ax = px - pw * 0.62, ay = -1.5 * k, ex = ax + Math.cos(-0.6 + sw) * 4 * k, ey = ay + Math.sin(-0.6 + sw) * 4 * k;
    box(c, ax - 1.6 * k, -1.5 * k, 3.2 * k, 1.5 * k, rgb(dim([214, 170, 70], N))); box(c, ax - 1.2 * k, -2.4 * k, 1.4 * k, 0.9 * k, rgb(dim([120, 140, 150], N)));
    line(c, [[ax, ay], [ex, ey], [ex + 2 * k, ey + 3.4 * k]], rgb(dim([200, 160, 64], N)), Math.max(0.8, 0.35 * k));
    poly(c, [[ex + 1.4 * k, ey + 3 * k], [ex + 2.8 * k, ey + 3 * k], [ex + 2.4 * k, ey + 4 * k], [ex + 1.6 * k, ey + 4 * k]], rgb(dim([90, 86, 80], N)));
    // the conveyor on its trestles up to the hopper, which stands on legs over the heap
    const hx = px + pw * 0.95, hy = -(4 + lvl) * k;
    line(c, [[px + pw * 0.2, -0.3 * k], [hx - 0.8 * k, hy + 0.6 * k]], rgb(dim([110, 108, 104], N)), Math.max(0.8, 0.3 * k));
    for (let q = 1; q < 3; q++) { const f = q / 3, x = px + pw * 0.2 + (hx - 0.8 * k - px - pw * 0.2) * f, y = -0.3 * k + (hy + 0.6 * k + 0.3 * k) * f; line(c, [[x, y], [x, 0]], rgb(dim([110, 108, 104], N)), Math.max(0.4, 0.1 * k)); }
    for (const s of [-1, 1]) line(c, [[hx + s * 0.9 * k, hy + 1.6 * k], [hx + s * 1.3 * k, 0]], rgb(dim([110, 108, 104], N)), Math.max(0.5, 0.14 * k));
    poly(c, [[hx - 1.4 * k, hy], [hx + 1.4 * k, hy], [hx + 0.9 * k, hy + 1.8 * k], [hx - 0.9 * k, hy + 1.8 * k]], rgb(dim(METAL, N)));
    for (let i = 0; i < lvl; i++) { c.fillStyle = rgb(dim([110, 104, 96], N)); c.beginPath(); c.ellipse(hx + (i - lvl / 2) * 1.6 * k, 0, 1.4 * k, (0.6 + i * 0.12) * k, 0, Math.PI, 0); c.fill(); }
    airlock(c, mx, k, N, 2, 2.4);
  },
  ice(c, w, lvl, k, t, N) {
    const h = 3 + lvl * 0.6; mound(c, w * 0.62, h, k, N, 41);
    const dh = (6 + lvl * 2) * k;
    for (const s of [-1, 1]) line(c, [[s * 1.6 * k, 0], [s * 0.4 * k, -dh]], rgb(dim([170, 172, 176], N)), Math.max(0.6, 0.16 * k));
    for (let y = 1; y < 6; y++) line(c, [[-1.6 * k * (1 - y / 6 * 0.75), -dh * y / 6], [1.6 * k * (1 - y / 6 * 0.75), -dh * (y - 0.7) / 6]], rgb(dim([170, 172, 176], N)), Math.max(0.4, 0.07 * k));
    box(c, -0.8 * k, -dh - 0.6 * k, 1.6 * k, 0.6 * k, rgb(dim([214, 170, 70], N))); blink(c, 0, -dh - 0.9 * k, k, t, N, 0.3);
    const n = Math.min(5, lvl + 1); for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, x = s * (w * 0.33 + Math.floor(i / 2) * 2.5) * k;
      c.fillStyle = lin(c, x - 1.1 * k, 0, x + 1.1 * k, 0, [[0, rgb(dim([236, 244, 250], N))], [1, rgb(dim([160, 186, 204], N))]]); c.fillRect(x - 1.1 * k, -3.2 * k, 2.2 * k, 3.2 * k);
      c.fillStyle = rgb(dim([214, 228, 238], N)); c.beginPath(); c.ellipse(x, -3.2 * k, 1.1 * k, 0.4 * k, 0, 0, TAU); c.fill(); box(c, x - 1.1 * k, -1.4 * k, 2.2 * k, 0.2 * k, '#f06a2c'); }
    line(c, [[-w * 0.33 * k, -2.6 * k], [w * 0.33 * k, -2.6 * k]], rgb(dim([150, 150, 146], N)), Math.max(0.4, 0.12 * k));
  },
  lab(c, w, lvl, k, t, N) {
    const h = 3.6 + lvl * 0.8; mound(c, w, h, k, N, 51);
    const dome = (xm, r) => { const y = -(moundY(xm, w, h) - 0.1) * k; c.fillStyle = rgb(dim([226, 224, 218], N)); c.beginPath(); c.arc(xm * k, y, r * k, Math.PI, 0); c.fill(); box(c, xm * k - 0.3 * k, y - r * k, 0.6 * k, r * k, rgb(dim([60, 64, 70], N))); c.fillStyle = rgb(dim([170, 168, 160], N)); c.fillRect(xm * k - r * k * 1.1, y - 0.2 * k, r * k * 2.2, 0.3 * k); };
    dome(-w * 0.1, 1.8 + lvl * 0.3); if (lvl >= 4) dome(w * 0.06, 1.2);
    dish(c, w * 0.24 * k, -moundY(w * 0.24, w, h) * k, 1.6, k, t, N);
    skylight(c, w * 0.32 * (lvl >= 3 ? -1 : 1) * 0.5, w, h, 0.6, k, N); airlock(c, -w * 0.32, k, N);
  },
  he3(c, w, lvl, k, t, N) {
    const h = 3 + lvl * 0.6; mound(c, w * 0.55, h, k, N, 61);
    const drum = (dx, dy, L) => {
      box(c, dx - L / 2, dy, L, 2 * k, lin(c, 0, dy, 0, dy + 2 * k, [[0, rgb(dim([214, 206, 194], N))], [1, rgb(dim([140, 132, 120], N))]]));
      for (let i = 0; i < 5; i++) { const x = dx - L / 2 + ((i / 5 + t * 0.05) % 1) * L; box(c, x, dy, 0.2 * k, 2 * k, 'rgba(0,0,0,0.25)'); }
      for (const f of [-0.4, 0.4]) line(c, [[dx + L * f, dy + 2 * k], [dx + L * f, 0]], rgb(dim([110, 108, 104], N)), Math.max(0.6, 0.2 * k));
      box(c, dx + L * 0.5, dy - 3 * k, 0.8 * k, 5 * k, rgb(dim([120, 116, 110], N)));
    };
    drum(w * 0.14 * k, -(h * 0.6 + 2) * k, w * 0.36 * k); if (lvl >= 3) drum(w * 0.3 * k, -3 * k, w * 0.2 * k);
    // star fuel tanks in a cradle on the ground
    const n = Math.min(4, lvl); box(c, -w * 0.48 * k, -0.4 * k, (n * 2.6 + 0.4) * k, 0.4 * k, rgb(dim([110, 108, 104], N)));
    for (let i = 0; i < n; i++) { const x = (-w * 0.48 + 1.4 + i * 2.6) * k; c.fillStyle = lin(c, x - 1 * k, 0, x + 1 * k, 0, [[0, rgb(dim([236, 196, 120], N))], [1, rgb(dim([170, 120, 60], N))]]); c.fillRect(x - 1 * k, -3 * k, 2 * k, 2.6 * k); c.beginPath(); c.ellipse(x, -3 * k, 1 * k, 0.35 * k, 0, 0, TAU); c.fill(); }
  },
};
LANTERN.habx = LANTERN.hab; LANTERN.farm = LANTERN.hab; LANTERN.solar = LANTERN.he3; LANTERN.skimmer = LANTERN.he3; LANTERN.depot = LANTERN.ice;

// ---------------------------------------------------------------- Umbra: snow-covered domes on the frozen plain
// (Mike, 24 Dec and again 27 Dec: a frigid snowy surface with normal domes, no cave)
const SNOW = [240, 245, 250], SNOW_D = [196, 210, 224], FRAME = [74, 88, 100], GLASSU = [150, 186, 206];
// a geodesic glass dome of radius r (metres) at x, a white ring wall, a snow cap and a drift banked round its foot;
// inside: warm rooms (or the moss garden's green)
function sdome(c, xm, r, k, N, seed, o = {}) {
  const X = xm * k, R = r * k, wall = Math.max(0.6, r * 0.12) * k, cy = -wall, inside = o.inside || WARM;
  c.fillStyle = lin(c, 0, cy - wall, 0, 0, [[0, rgb(dim([226, 230, 232], N))], [1, rgb(dim([150, 160, 170], N))]]); c.fillRect(X - R * 1.02, -wall, R * 2.04, wall);       // ring wall
  for (let i = 0; i < Math.max(3, Math.round(r / 1.6)); i++) { const wx = X - R * 0.85 + i * (R * 1.7) / Math.max(2, Math.round(r / 1.6) - 1); lit(c, wx - 0.3 * k, -wall * 0.75, 0.6 * k, wall * 0.45, N, WARM, seed + i); }
  c.fillStyle = lin(c, X - R, cy - R, X + R, cy, [[0, rgb(dim(mix(GLASSU, [255, 255, 255], 0.3), N))], [1, rgb(dim(mix(GLASSU, [50, 70, 90], 0.45), N))]]);
  c.beginPath(); c.arc(X, cy, R, Math.PI, 0); c.closePath(); c.fill();
  c.fillStyle = rgb(inside, 0.22 + 0.5 * N); c.beginPath(); c.ellipse(X, cy, R * 0.82, R * 0.55, 0, Math.PI, 0); c.fill();
  if (N > 0.15) glow(c, X, cy - R * 0.3, R * 1.6, inside, 0.16 * N);
  if (o.rows) for (let q = 0; q < o.rows; q++) { const y = cy - R * (0.12 + q * 0.18); box(c, X - R * 0.6 * Math.sqrt(1 - (0.12 + q * 0.18) ** 2), y, R * 1.2 * Math.sqrt(1 - (0.12 + q * 0.18) ** 2), Math.max(0.4, 0.1 * k), rgb(dim([90, 80, 70], N), 0.5)); }
  c.strokeStyle = `rgba(255,255,255,${0.4 * (1 - N * 0.8)})`; c.lineWidth = Math.max(0.4, 0.06 * k);          // the geodesic frame
  for (let i = 1; i < 6; i++) { const a = Math.PI + i * Math.PI / 6; c.beginPath(); c.moveTo(X, cy - R); c.quadraticCurveTo(X + Math.cos(a) * R * 0.6, cy + Math.sin(a) * R * 0.8, X + Math.cos(a) * R, cy + Math.sin(a) * R); c.stroke(); }
  for (const f of [0.3, 0.55, 0.78]) { c.beginPath(); c.ellipse(X, cy, R * Math.sqrt(1 - f * f), R * f, 0, Math.PI, 0); c.stroke(); c.beginPath(); c.moveTo(X - R * Math.sqrt(1 - f * f), cy - R * f); c.lineTo(X + R * Math.sqrt(1 - f * f), cy - R * f); c.stroke(); }
  c.strokeStyle = rgb(dim([214, 218, 222], N)); c.lineWidth = Math.max(0.6, 0.14 * k); c.beginPath(); c.arc(X, cy, R, Math.PI, 0); c.stroke();
  // the snow cap: thick on the crown, ragged where it thins down the sides, a little cornice on the lee
  c.fillStyle = rgb(dim(SNOW, N)); c.beginPath();
  const capA = 0.42 + H(seed) * 0.1; c.arc(X, cy, R * 1.015, Math.PI * (1 + capA * 0.55), Math.PI * (2 - capA * 0.45));
  for (let i = 10; i >= 0; i--) { const a = Math.PI * (1 + capA * 0.55) + (Math.PI * (1 - capA)) * i / 10, rr = R * (0.8 - H(seed * 3 + i) * 0.08); c.lineTo(X + Math.cos(a) * rr, cy + Math.sin(a) * rr + (H(seed + i) * 0.4) * k); }
  c.closePath(); c.fill();
  c.fillStyle = rgb(dim(SNOW_D, N), 0.7); c.beginPath(); c.arc(X, cy, R * 1.015, Math.PI * 1.62, Math.PI * (2 - capA * 0.45)); c.lineTo(X + R * 0.5, cy - R * 0.66); c.closePath(); c.fill();
  // the drift round its foot
  c.fillStyle = rgb(dim(SNOW, N)); c.beginPath(); c.moveTo(X - R * 1.3, 0.05 * k); c.quadraticCurveTo(X - R * 1.05, -wall * 1.5, X - R * 0.85, -wall * 0.5); c.lineTo(X + R * 0.9, -wall * 0.3); c.quadraticCurveTo(X + R * 1.15, -wall * 1.1, X + R * 1.4, 0.05 * k); c.closePath(); c.fill();
  return cy - R;
}
// a short pressurised tunnel between domes, drifted over
function stube(c, x0, x1, k, N) { box(c, x0 * k, -1.6 * k, (x1 - x0) * k, 1.4 * k, rgb(dim([170, 180, 190], N))); box(c, x0 * k, -1.75 * k, (x1 - x0) * k, 0.45 * k, rgb(dim(SNOW, N))); for (let x = x0 + 0.8; x < x1 - 0.4; x += 1.6) lit(c, x * k, -1.1 * k, 0.5 * k, 0.4 * k, N, WARM, x * 7); }
function sairlock(c, xm, k, N) { const x = xm * k; box(c, x - 1.3 * k, -2.6 * k, 2.6 * k, 2.6 * k, rgb(dim([190, 196, 204], N))); box(c, x - 1.4 * k, -2.8 * k, 2.8 * k, 0.4 * k, rgb(dim(SNOW, N))); lit(c, x - 0.8 * k, -2.2 * k, 1.6 * k, 2.2 * k, N, WARM, xm); box(c, x - 1.3 * k, -0.25 * k, 2.6 * k, 0.25 * k, '#f06a2c'); }
// a cluster of n domes across width w, the biggest in the middle, joined by tunnels
function cluster(c, w, n, rMax, k, N, seed, o = {}) {
  const xs = [], rs = [];
  for (let i = 0; i < n; i++) { const f = n === 1 ? 0 : (i / (n - 1) - 0.5), r = rMax * (1 - Math.abs(f) * 0.55); xs.push(f * (w - 2 * r * 0.8) ); rs.push(Math.min(r, w / 2)); }
  const order = [...Array(n).keys()].sort((a, b) => rs[a] - rs[b]);
  for (let i = 1; i < n; i++) { const a = Math.min(xs[i - 1], xs[i]), b = Math.max(xs[i - 1], xs[i]); stube(c, a, b, k, N); }
  let top = 0; for (const i of order) top = Math.min(top, sdome(c, xs[i], rs[i], k, N, seed + i, o));
  return top;
}
const UMBRA = {
  hub(c, w, lvl, k, t, N) {
    const r = w * 0.3, top = cluster(c, w, lvl >= 3 ? 3 : 1, r, k, N, 3, { rows: lvl });
    sairlock(c, -w * 0.44, k, N); if (lvl >= 2) sairlock(c, w * 0.44, k, N);
    mast(c, 0, top - 0.3 * k, (4 + lvl * 1.4) * k, k, t, N);
    if (lvl >= 4) dish(c, w * 0.3 * k, -(r * 0.6) * k, 1.6, k, t, N);
    if (lvl >= 5) for (let i = 0; i < 9; i++) { const x = (-0.42 + i * 0.105) * w; c.fillStyle = N > 0.15 ? '#ffb070' : rgb(dim([200, 190, 170], N)); c.fillRect(x * k - 0.15 * k, -0.6 * k, 0.3 * k, 0.25 * k); }
  },
  hab(c, w, lvl, k, t, N) { cluster(c, w, Math.min(4, 1 + Math.floor((lvl + 1) / 2)), Math.min(w * 0.32, 3 + lvl * 0.9), k, N, 7, { rows: Math.min(3, lvl) }); sairlock(c, w * 0.42, k, N); },
  farm(c, w, lvl, k, t, N) { cluster(c, w, Math.min(3, 1 + Math.floor(lvl / 2)), Math.min(w * 0.36, 3.4 + lvl * 0.9), k, N, 9, { inside: MOSS, rows: 1 + Math.floor(lvl / 2) }); },
  mine(c, w, lvl, k, t, N) {
    sdome(c, -w * 0.28, Math.min(w * 0.22, 2.4 + lvl * 0.4), k, N, 13);
    const hx = w * 0.12 * k, hh = (6 + lvl * 1.6) * k;                 // the headframe over the shaft, snow on its beams
    for (const s of [-1, 1]) line(c, [[hx + s * 1.5 * k, 0], [hx + s * 0.4 * k, -hh]], rgb(dim([90, 104, 116], N)), Math.max(0.6, 0.22 * k));
    for (let y = 1; y < 5; y++) { line(c, [[hx - 1.5 * k * (1 - y * 0.17), -hh * y / 5], [hx + 1.5 * k * (1 - y * 0.17), -hh * (y - 0.6) / 5]], rgb(dim([90, 104, 116], N)), Math.max(0.3, 0.08 * k)); box(c, hx - 1.5 * k * (1 - y * 0.17), -hh * y / 5 - 0.12 * k, 3 * k * (1 - y * 0.17), 0.12 * k, rgb(dim(SNOW, N))); }
    c.fillStyle = rgb(dim([160, 166, 172], N)); c.beginPath(); c.arc(hx, -hh, 0.9 * k, 0, TAU); c.fill(); blink(c, hx, -hh - 1.1 * k, k, t, N, 0.4);
    line(c, [[hx + 1 * k, -hh * 0.4], [w * 0.36 * k, -(3 + lvl * 0.4) * k]], rgb(dim([110, 116, 122], N)), Math.max(0.6, 0.25 * k));
    for (let i = 0; i < lvl; i++) { c.fillStyle = rgb(dim([100, 108, 118], N)); c.beginPath(); c.ellipse((w * 0.38 + (i - lvl / 2) * 1.4) * k, 0, 1.3 * k, (0.7 + i * 0.12) * k, 0, Math.PI, 0); c.fill(); c.fillStyle = rgb(dim(SNOW, N)); c.beginPath(); c.ellipse((w * 0.38 + (i - lvl / 2) * 1.4) * k, -(0.5 + i * 0.1) * k, 0.8 * k, 0.25 * k, 0, Math.PI, 0); c.fill(); }
  },
  ice(c, w, lvl, k, t, N) {
    sdome(c, -w * 0.25, Math.min(w * 0.24, 2.4 + lvl * 0.5), k, N, 17);
    const dh = (6 + lvl * 2) * k, dx = w * 0.15 * k;                    // the drill derrick into the ice, a steam plume, melt tanks
    for (const s of [-1, 1]) line(c, [[dx + s * 1.6 * k, 0], [dx + s * 0.4 * k, -dh]], rgb(dim([170, 172, 176], N)), Math.max(0.6, 0.16 * k));
    for (let y = 1; y < 6; y++) line(c, [[dx - 1.6 * k * (1 - y / 6 * 0.75), -dh * y / 6], [dx + 1.6 * k * (1 - y / 6 * 0.75), -dh * (y - 0.7) / 6]], rgb(dim([170, 172, 176], N)), Math.max(0.4, 0.07 * k));
    blink(c, dx, -dh - 0.4 * k, k, t, N, 0.3);
    if (N < 0.95) for (let i = 0; i < 3; i++) { const ph = (t * 0.4 + i / 3) % 1; c.fillStyle = `rgba(240,246,250,${0.35 * (1 - ph)})`; c.beginPath(); c.arc(dx + ph * 2 * k, -2 * k - ph * 5 * k, (0.6 + ph * 1.4) * k, 0, TAU); c.fill(); }
    for (let i = 0; i < Math.min(4, lvl + 1); i++) { const x = (w * 0.34 + (i % 2) * 2.4) * k, y = 0; c.fillStyle = lin(c, x - 1 * k, 0, x + 1 * k, 0, [[0, rgb(dim([236, 244, 250], N))], [1, rgb(dim([160, 186, 204], N))]]); c.fillRect(x - 1 * k, y - (2.6 + Math.floor(i / 2) * 0.4) * k, 2 * k, (2.6 + Math.floor(i / 2) * 0.4) * k); c.fillStyle = rgb(dim(SNOW, N)); c.beginPath(); c.ellipse(x, y - (2.6 + Math.floor(i / 2) * 0.4) * k, 1 * k, 0.35 * k, 0, 0, TAU); c.fill(); }
  },
  lab(c, w, lvl, k, t, N) {
    const r = Math.min(w * 0.3, 2.8 + lvl * 0.6), top = sdome(c, -w * 0.12, r, k, N, 19, { rows: 1 });
    if (lvl >= 3) sdome(c, w * 0.3, r * 0.55, k, N, 23, { inside: COOL });
    dish(c, -w * 0.12 * k, top + 0.3 * k, 1.8, k, t, N, -0.5);
    if (lvl >= 4) dish(c, w * 0.4 * k, 0, 1.4, k, t, N, -0.7);
    sairlock(c, -w * 0.42, k, N);
  },
};
UMBRA.habx = UMBRA.hab; UMBRA.he3 = UMBRA.mine; UMBRA.solar = UMBRA.lab; UMBRA.skimmer = UMBRA.ice; UMBRA.depot = UMBRA.ice;

// ---------------------------------------------------------------- Fornax: halls on stilts above the lava
const WALL = [204, 196, 184], ROOF = [74, 66, 62], STILT = [96, 90, 86];
// a hall: braced stilts down to the rock, a panelled box with a window band, a stair at one end, pipes along its belly,
// a dark heat-shield roof with fins; o.deck adds an upper deck. Returns the roof's top (px)
function hall(c, w, h, k, N, o = {}) {
  const W = w * k / 2, lift = (o.lift || 2.6) * k, Hh = h * k, y0 = -lift - Hh;
  for (let x = -W + 0.6 * k; x <= W - 0.5 * k; x += 4 * k) { line(c, [[x, 0], [x, -lift]], rgb(dim(STILT, N)), Math.max(0.7, 0.32 * k)); line(c, [[x, -lift * 0.15], [x + 2 * k, -lift * 0.85]], rgb(dim(STILT, N)), Math.max(0.4, 0.1 * k)); box(c, x - 0.35 * k, -0.2 * k, 0.7 * k, 0.2 * k, rgb(dim([70, 64, 60], N))); }
  for (const dy of [0.55, 0.85]) line(c, [[-W, -lift * dy], [W, -lift * dy]], rgb(dim([150, 120, 90], N)), Math.max(0.4, 0.14 * k));          // pipes under it
  box(c, -W, y0, W * 2, Hh, lin(c, 0, y0, 0, y0 + Hh, [[0, rgb(dim(WALL, N))], [1, rgb(dim(mix(WALL, [120, 100, 90], 0.4), N))]]));
  for (let x = -W + 2.4 * k; x < W; x += 2.4 * k) box(c, x, y0, Math.max(0.3, 0.06 * k), Hh, 'rgba(0,0,0,0.1)');
  box(c, -W, -lift - 0.4 * k, W * 2, 0.4 * k, rgb(dim([120, 110, 100], N)));
  const rows = o.rows || 1;
  for (let r = 0; r < rows; r++) { const y = y0 + Hh * (0.2 + r * 0.42 / Math.max(1, rows - 0.5)); for (let x = -W + 0.8 * k, i = 0; x < W - 1.2 * k; x += 2 * k, i++) { lit(c, x, y, 1.3 * k, 0.9 * k, N, WARM, (o.seed || 0) + i + r * 31); box(c, x - 0.1 * k, y + 0.9 * k, 1.5 * k, 0.12 * k, rgb(dim([150, 140, 130], N))); } }
  box(c, -W, y0 + Hh - 0.6 * k, W * 2, 0.25 * k, '#f06a2c');
  // the end stair and its door
  const sx = W - 0.2 * k; box(c, sx - 1.6 * k, y0 + Hh - 2.4 * k, 1.2 * k, 2 * k, rgb(dim([60, 58, 56], N))); lit(c, sx - 1.4 * k, y0 + Hh - 2.2 * k, 0.8 * k, 1.6 * k, N, WARM, 99);
  for (let i = 0; i < 5; i++) line(c, [[sx + i * 0.45 * k, -lift + i * lift / 5], [sx + (i + 1) * 0.45 * k, -lift + i * lift / 5]], rgb(dim([120, 116, 110], N)), Math.max(0.4, 0.12 * k));
  line(c, [[sx, -lift - 1 * k], [sx + 2.25 * k, -1 * k]], rgb(dim([150, 146, 140], N)), Math.max(0.3, 0.07 * k));
  // the roof: overhang, flashing, fins
  poly(c, [[-W - 0.9 * k, y0], [-W * 0.2, y0 - 1.8 * k], [W * 0.2, y0 - 1.8 * k], [W + 0.9 * k, y0]], rgb(dim(ROOF, N, 0.5)));
  line(c, [[-W - 0.9 * k, y0], [-W * 0.2, y0 - 1.8 * k], [W * 0.2, y0 - 1.8 * k], [W + 0.9 * k, y0]], rgb(dim([120, 110, 104], N, 0.5)), Math.max(0.4, 0.1 * k));
  let top = y0 - 1.8 * k;
  if (o.deck) {            // an upper deck set back on the roof
    const dw = W * 0.55, dh = 2.4 * k, dy = y0 - 1.2 * k - dh;
    box(c, -dw, dy, dw * 2, dh, lin(c, 0, dy, 0, dy + dh, [[0, rgb(dim(WALL, N))], [1, rgb(dim(mix(WALL, [120, 100, 90], 0.3), N))]]));
    for (let x = -dw + 0.6 * k, i = 0; x < dw - 1 * k; x += 1.8 * k, i++) lit(c, x, dy + 0.7 * k, 1.1 * k, 0.8 * k, N, WARM, i + 300);
    poly(c, [[-dw - 0.6 * k, dy], [-dw * 0.2, dy - 1.2 * k], [dw * 0.2, dy - 1.2 * k], [dw + 0.6 * k, dy]], rgb(dim(ROOF, N, 0.5))); top = dy - 1.2 * k;
  }
  for (let x = -W * 0.7; x <= W * 0.7; x += 1.4 * k) if (!o.deck || Math.abs(x) > W * 0.6) box(c, x, y0 - 1.6 * k - 1.4 * k, Math.max(0.5, 0.18 * k), 1.4 * k, rgb(dim([110, 100, 96], N, 0.5)));
  return top;
}
function stack(c, x, top, k, t, N, h = 5) { box(c, x - 0.5 * k, top - h * k, 1 * k, h * k, rgb(dim([110, 104, 100], N))); for (let q = 1; q < h / 1.5; q++) box(c, x - 0.6 * k, top - q * 1.5 * k, 1.2 * k, 0.15 * k, rgb(dim([90, 84, 80], N))); box(c, x - 0.6 * k, top - h * k, 1.2 * k, 0.4 * k, '#f06a2c');
  for (let i = 0; i < 3; i++) { const ph = (t * 0.35 + i / 3 + x * 0.01) % 1; c.fillStyle = `rgba(120,104,96,${0.35 * (1 - ph)})`; c.beginPath(); c.arc(x + ph * 2 * k, top - h * k - ph * 6 * k, (0.6 + ph * 1.8) * k, 0, TAU); c.fill(); } }
const FORNAX = {
  hub(c, w, lvl, k, t, N) {
    const top = hall(c, w, 4 + lvl * 1.1, k, N, { rows: lvl >= 3 ? 2 : 1, seed: 1, lift: 3, deck: lvl >= 3 });
    const tx = w * 0.34 * k, th = (6 + lvl * 1.6) * k, base = top + 1.8 * k;
    box(c, tx - 0.8 * k, base - th, 1.6 * k, th, rgb(dim([170, 164, 156], N))); for (let q = 1; q < th / k / 2; q++) box(c, tx - 0.8 * k, base - q * 2 * k, 1.6 * k, 0.12 * k, 'rgba(0,0,0,0.15)');
    poly(c, [[tx - 2.6 * k, base - th], [tx + 2.6 * k, base - th], [tx + 2 * k, base - th + 2 * k], [tx - 2 * k, base - th + 2 * k]], rgb(dim(WALL, N)));
    lit(c, tx - 2 * k, base - th + 0.4 * k, 4 * k, 0.9 * k, N, WARM, 77);
    mast(c, tx, base - th, 3 * k, k, t, N);
    if (lvl >= 4) dish(c, -w * 0.3 * k, top, 1.6, k, t, N);
  },
  hab(c, w, lvl, k, t, N) { hall(c, w, 3 + lvl * 1.0, k, N, { rows: lvl >= 3 ? 2 : 1, seed: 5, deck: lvl >= 5 }); },
  mine(c, w, lvl, k, t, N) {
    hall(c, w * 0.45, 3 + lvl * 0.5, k, N, { seed: 9 });
    const gx = w * 0.18 * k, gh = (7 + lvl * 1.4) * k;
    for (const s of [-1, 1]) line(c, [[gx + s * 1.4 * k, 0], [gx + s * 0.6 * k, -gh]], rgb(dim([180, 140, 60], N)), Math.max(0.6, 0.2 * k));
    for (let y = 1; y < 5; y++) line(c, [[gx - 1.4 * k * (1 - y * 0.15), -gh * y / 5], [gx + 1.4 * k * (1 - y * 0.15), -gh * (y - 0.6) / 5]], rgb(dim([180, 140, 60], N)), Math.max(0.3, 0.08 * k));
    const sw = Math.sin(t * 0.4) * 0.3, bx = gx + Math.cos(-0.3 + sw) * w * 0.32 * k, by = -gh + 2 * k;
    line(c, [[gx, -gh], [bx, by - 1 * k]], rgb(dim([214, 170, 70], N)), Math.max(0.7, 0.3 * k));
    const cy = by + (2 + 3 * (0.5 + 0.5 * Math.sin(t * 0.8))) * k; line(c, [[bx, by - 1 * k], [bx, cy]], rgb(dim([80, 80, 80], N)), Math.max(0.4, 0.08 * k));
    poly(c, [[bx - 1 * k, cy], [bx + 1 * k, cy], [bx + 0.7 * k, cy + 1 * k], [bx - 0.7 * k, cy + 1 * k]], rgb(dim([90, 86, 82], N)));
    blink(c, gx, -gh - 0.3 * k, k, t, N, 0.2);
    for (let i = 0; i < lvl; i++) { c.fillStyle = rgb(dim([70, 60, 56], N)); c.beginPath(); c.ellipse((w * 0.4 - i * 1.8) * k, 0, 1.3 * k, (0.9 + i * 0.12) * k, 0, Math.PI, 0); c.fill(); }
  },
  solar(c, w, lvl, k, t, N) {
    const th = (6 + lvl * 1.8) * k;
    for (const s of [-1, 1]) line(c, [[s * 1.4 * k, 0], [s * 0.5 * k, -th]], rgb(dim([180, 172, 162], N)), Math.max(0.6, 0.25 * k));
    for (let y = 1; y < 6; y++) line(c, [[-1.4 * k * (1 - y * 0.12), -th * y / 6], [1.4 * k * (1 - y * 0.12), -th * (y - 0.6) / 6]], rgb(dim([180, 172, 162], N)), Math.max(0.3, 0.08 * k));
    box(c, -1.1 * k, -th - 1.6 * k, 2.2 * k, 1.8 * k, rgb(mix([255, 236, 200], [255, 160, 80], 0.3)));
    glow(c, 0, -th - 0.7 * k, 6 * k, [255, 220, 160], 0.35);
    const n = 2 + lvl; for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const x = s * (2.4 + i * (w * 0.46 / n)) * k, mh = 1.8 + (i % 2) * 0.6; line(c, [[x, 0], [x, -mh * k]], rgb(dim(STILT, N)), Math.max(0.5, 0.18 * k));
      const ang = Math.atan2((-th) - (-mh * k), -x) / 2 - Math.PI / 4 * 0;
      c.save(); c.translate(x, -mh * k); c.rotate(-s * 0.45 - 0.05 * i * s); c.fillStyle = rgb(dim([200, 220, 236], N)); c.fillRect(-1.1 * k, -0.25 * k, 2.2 * k, 0.45 * k); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(-1 * k, -0.22 * k, 0.6 * k, 0.15 * k); c.restore(); void ang; }
  },
  he3(c, w, lvl, k, t, N) {
    const top = hall(c, w * 0.7, 3 + lvl * 0.9, k, N, { seed: 13, deck: lvl >= 4 });
    for (let i = 0; i < Math.min(4, 1 + Math.floor(lvl / 1.5)); i++) stack(c, (-w * 0.25 + i * w * 0.17) * k, top + 1.8 * k, k, t, N, 4 + lvl * 0.6);
    // star fuel spheres on a stilted rack
    const rx = w * 0.42 * k, n = Math.min(4, lvl); for (const s of [-1, 1]) line(c, [[rx + s * 1.6 * k, 0], [rx + s * 1.6 * k, -(1.4 + n * 2.2) * k]], rgb(dim(STILT, N)), Math.max(0.5, 0.2 * k));
    for (let i = 0; i < n; i++) { const y = -(2.4 + i * 2.2) * k; box(c, rx - 1.7 * k, y + 1.1 * k, 3.4 * k, 0.2 * k, rgb(dim(STILT, N))); c.fillStyle = lin(c, rx - 1.1 * k, 0, rx + 1.1 * k, 0, [[0, rgb(dim([240, 196, 120], N))], [1, rgb(dim([170, 120, 60], N))]]); c.beginPath(); c.arc(rx, y, 1.1 * k, 0, TAU); c.fill(); }
  },
  lab(c, w, lvl, k, t, N) {
    const top = hall(c, w * 0.8, 3 + lvl * 0.8, k, N, { seed: 17, deck: lvl >= 4 });
    const r = (1.6 + lvl * 0.35) * k, dx = -w * 0.1 * k; c.fillStyle = rgb(dim([230, 228, 222], N)); c.beginPath(); c.arc(dx, top, r, Math.PI, 0); c.fill();
    box(c, dx - 0.25 * k, top - r, 0.5 * k, r, rgb(dim([60, 64, 70], N))); box(c, dx - r * 1.1, top - 0.2 * k, r * 2.2, 0.3 * k, rgb(dim([150, 146, 140], N)));
    mast(c, w * 0.28 * k, top, (3 + lvl) * k, k, t, N);
  },
};
FORNAX.habx = FORNAX.hab; FORNAX.farm = FORNAX.hab; FORNAX.ice = FORNAX.he3; FORNAX.skimmer = FORNAX.he3; FORNAX.depot = FORNAX.he3;

const STYLE = { selene: LANTERN, rubra: UMBRA, ignis: FORNAX };
export const hasColony = world => !!STYLE[world];
// one module at its level and width (false if this world has no Vesper colony style)
export function vModule(c, m, lvl, w, k, t, world, N) {
  const S = STYLE[world]; if (!S) return false;
  const f = S[m] || S.hab; c.save(); try { f(c, w, lvl, k, t, N || 0); } finally { c.restore(); } return true;
}
// behind the colony: Umbra's ice cliff the whole colony is cut into; the far crater rim on Lantern; Fornax's flows
// (everything that runs along the ground reaches well past the screen's edges at any zoom: a fixed span showed as a
// box with hard ends once you zoomed out, as Rubra's dust haze once did)
const span = (L, k, a = 300, b = 300) => [Math.min((L.left - a) * k, -6000), Math.max((L.right + b) * k, 6000)];
const stepOf = (x0, x1, s) => Math.max(s, (x1 - x0) / 500);
export function vBack(c, L, k, t, world, N) {
  const [x0, x1] = span(L, k);
  if (world === 'rubra') {
    // low snowfields and wind-carved ridges far off across the plain (no cliff: the colony stands out in the open)
    c.fillStyle = rgb(dim([214, 226, 236], N)); c.beginPath(); c.moveTo(x0, 0);
    for (let x = x0, st = stepOf(x0, x1, 8 * k); x <= x1 + st; x += st) c.lineTo(x, -(4 + Math.sin(x / k * 0.006) * 2.5 + H(Math.round(x / k / 8) * 0.31) * 1.5) * k); c.lineTo(x1, 0); c.closePath(); c.fill();
  } else if (world === 'selene') {
    c.fillStyle = rgb(dim([110, 106, 100], N)); c.beginPath(); c.moveTo(x0, 0);
    for (let x = x0, st = stepOf(x0, x1, 8 * k); x <= x1 + st; x += st) c.lineTo(x, -(5 + Math.sin(x / k * 0.004) * 3 + H(Math.round(x / k / 8) * 0.16) * 2) * k); c.lineTo(x1, 0); c.closePath(); c.fill();
  } else if (world === 'ignis') {
    for (let i = 0; i < 6; i++) { const x = (L.left - 200 + H(i * 5) * (L.right - L.left + 400)) * k; glow(c, x, -2 * k, 40 * k, [255, 110, 40], 0.12 + 0.06 * Math.sin(t * 0.5 + i)); }
  }
}
// the town that grows with the colonists: skylights in small mounds (Lantern), windows climbing the cliff (Umbra), a
// back row of little stilt halls (Fornax). Seeded, so it never reshuffles.
export function vTown(c, L, k, t, pop, world, N) {
  if (pop < 1 || !STYLE[world]) return;
  const n = Math.min(56, Math.floor(pop / 2.2) + 1), span = L.right - L.left;
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, slot = Math.floor(i / 2), x = side * (span / 2 * 0.3 + 6 + slot * 5.2 + H(i * 31) * 3) * k;
    if (world === 'selene') { const mw = 4 + H(i) * 3, mh = 1.4 + H(i * 3) * 1.2; c.save(); c.translate(x, 0); mound(c, mw, mh, k, N, i); skylight(c, 0, mw, mh, 0.5, k, N); c.restore(); }
    else if (world === 'rubra') { c.save(); c.translate(x, 0); sdome(c, 0, 1.2 + H(i * 3) * 1.4, k, N, i * 5); c.restore(); }
    else { c.save(); c.translate(x, -1 * k); c.scale(0.55, 0.55); hall(c, 5 + H(i) * 3, 2.4, k, N, { seed: i, lift: 2 }); c.restore(); }
  }
}
// what links the modules: a buried tunnel's berm (Lantern), a lit gallery along the foot of the cliff (Umbra), a
// catwalk on stilts (Fornax)
export function vWalk(c, L, k, world, N) {
  const x0 = L.left * k, x1 = L.right * k;
  if (world === 'selene') { c.fillStyle = rgb(dim(REG_D, N)); c.beginPath(); c.moveTo(x0, 0); c.quadraticCurveTo((x0 + x1) / 2, -1.6 * k, x1, 0); c.lineTo(x1, 0.3 * k); c.lineTo(x0, 0.3 * k); c.fill(); return true; }
  if (world === 'rubra') { stube(c, L.left, L.right, k, N); return true; }
  if (world === 'ignis') { box(c, x0, -2.8 * k, x1 - x0, 0.5 * k, rgb(dim([150, 140, 130], N))); line(c, [[x0, -3.8 * k], [x1, -3.8 * k]], rgb(dim([150, 140, 130], N)), Math.max(0.4, 0.1 * k));
    for (let x = x0; x < x1; x += 5 * k) { line(c, [[x, 0], [x, -2.8 * k]], rgb(dim(STILT, N)), Math.max(0.5, 0.2 * k)); line(c, [[x, -2.8 * k], [x, -3.8 * k]], rgb(dim([150, 140, 130], N)), Math.max(0.3, 0.08 * k)); } return true; }
  return false;
}
// in front: glowing lava channels under Fornax's stilts; snow drifting along Umbra's cliff foot
export function vFront(c, L, k, t, world, N) {
  if (world === 'ignis') {
    const [x0, x1] = span(L, k, 60, 120);
    for (let q = 0; q < 3; q++) { const y = (0.6 + q * 0.9) * k; c.strokeStyle = `rgba(255,${120 + q * 30},50,${0.55 - q * 0.12})`; c.lineWidth = Math.max(0.6, (0.35 - q * 0.08) * k);
      c.beginPath(); for (let x = x0, st = stepOf(x0, x1, 3 * k); x <= x1 + st; x += st) c[x === x0 ? 'moveTo' : 'lineTo'](x, y + Math.sin(x / k * 0.08 + q + t * 0.2) * 0.3 * k); c.stroke(); }
    glow(c, (L.left + L.right) / 2 * k, 1 * k, (L.right - L.left) * 0.8 * k, [255, 110, 40], 0.08 + 0.06 * N);
  } else if (world === 'rubra') {
    const [x0, x1] = span(L, k, 80, 120); c.fillStyle = rgb(dim([244, 248, 252], N)); c.beginPath(); c.moveTo(x0, 0.4 * k);
    for (let x = x0, st = stepOf(x0, x1, 4 * k); x <= x1 + st; x += st) c.lineTo(x, (0.4 - 0.5 - H(Math.round(x / k / 4) * 0.28) * 0.6) * k); c.lineTo(x1, 0.4 * k); c.fill();
  }
}

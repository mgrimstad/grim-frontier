// Vesper's colonies, each built for its own world (Mike's picks, 27 Dec 2026). Same modules, levels and widths as Sol's
// colonies, so the layout, taps and gameplay are unchanged; only the buildings differ:
//   selene → Lantern: buried under regolith mounds, seen by their skylights, airlocks and masts
//   rubra  → Umbra:   cut into an ice cliff, the rooms behind lit windows in the ice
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
// a mound of regolith over a buried module: soft shoulders, a darker skirt, pebbles on its flank
function mound(c, w, h, k, N, seed) {
  const W = w * k / 2, Hh = h * k;
  c.fillStyle = lin(c, 0, -Hh, 0, 0, [[0, rgb(dim(mix(REG, [255, 255, 255], 0.1), N))], [0.7, rgb(dim(REG, N))], [1, rgb(dim(REG_D, N))]]);
  c.beginPath(); c.moveTo(-W * 1.08, 0); c.bezierCurveTo(-W * 0.9, -Hh * 0.5, -W * 0.6, -Hh, -W * 0.15, -Hh);
  c.lineTo(W * 0.15, -Hh); c.bezierCurveTo(W * 0.6, -Hh, W * 0.9, -Hh * 0.5, W * 1.08, 0); c.closePath(); c.fill();
  c.fillStyle = lin(c, -W, 0, W * 1.08, 0, [[0, 'rgba(255,255,255,0.06)'], [0.45, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.2)']]); c.fill();
  for (let i = 0; i < 6 + w / 3; i++) { const x = (H(seed + i) - 0.5) * W * 1.8, y = -Hh * (0.1 + H(seed * 3 + i) * 0.5) * (1 - Math.abs(x) / W / 1.2); c.fillStyle = rgb(dim(REG_D, N), 0.8); c.beginPath(); c.ellipse(x, y, (0.2 + H(i) * 0.3) * k, 0.12 * k, 0, 0, TAU); c.fill(); }
}
// a skylight dome poking out of the regolith
function skylight(c, x, y, r, k, N, seed) {
  c.fillStyle = rgb(dim(METAL, N)); c.fillRect(x - r * k * 1.15, y - 0.25 * k, r * k * 2.3, 0.35 * k);
  const on = N > 0.15;
  c.fillStyle = on ? rgb(WARM, 0.75 + 0.25 * N) : rgb(dim([150, 178, 194], N)); c.beginPath(); c.ellipse(x, y - 0.25 * k, r * k, r * k * 0.75, 0, Math.PI, 0); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = Math.max(0.5, 0.06 * k); c.beginPath(); c.ellipse(x, y - 0.25 * k, r * k * 0.6, r * k * 0.5, 0, Math.PI * 1.15, Math.PI * 1.6); c.stroke();
  if (on) glow(c, x, y - r * k * 0.5, r * k * 3, WARM, 0.22 * N);
}
// the airlock: a framed portal into the mound, with a lit inner door
function airlock(c, xm, k, N, w = 2.4, h = 2.8) {
  const x = xm * k;
  poly(c, [[x - w * 0.7 * k, 0], [x - w * 0.55 * k, -h * k], [x + w * 0.55 * k, -h * k], [x + w * 0.7 * k, 0]], rgb(dim(METAL, N)));
  lit(c, x - w * 0.35 * k, -h * 0.82 * k, w * 0.7 * k, h * 0.82 * k, N, WARM, x);
  box(c, x - w * 0.7 * k, -0.25 * k, w * 1.4 * k, 0.25 * k, '#f06a2c');
}
const LANTERN = {
  hub(c, w, lvl, k, t, N) {
    const h = 6 + lvl * 2.2; mound(c, w, h, k, N, 11);
    skylight(c, 0, -h * k, 1.6 + lvl * 0.35, k, N, 1);
    for (let i = 1; i < lvl; i++) for (const s of [-1, 1]) skylight(c, s * (i * w * 0.14) * k, -h * k * (1 - i * 0.07), 0.8, k, N, i * s);
    airlock(c, -w * 0.25, k, N, 3, 3.2); airlock(c, w * 0.25, k, N);
    mast(c, w * 0.08 * k, -h * k - 1.2 * k, (5 + lvl) * k, k, t, N);
    if (lvl >= 3) { line(c, [[-w * 0.3 * k, -h * k * 0.8], [-w * 0.3 * k, -h * k - 3 * k]], rgb(dim([160, 160, 156], N)), Math.max(0.6, 0.1 * k)); c.fillStyle = rgb(dim([220, 220, 214], N)); c.beginPath(); c.ellipse(-w * 0.3 * k, -h * k - 3 * k, 1.4 * k, 0.5 * k, -0.5, 0, TAU); c.fill(); }
  },
  hab(c, w, lvl, k, t, N) {
    const h = 4.4 + lvl * 1.2; mound(c, w, h, k, N, 23);
    const n = lvl + 1; for (let i = 0; i < n; i++) skylight(c, (i - (n - 1) / 2) * (w * 0.7 / n) * k, -h * k * (1 - 0.04 * Math.abs(i - (n - 1) / 2)), 0.7, k, N, i + 3);
    airlock(c, w * 0.32, k, N);
  },
  mine(c, w, lvl, k, t, N) {
    const h = 3 + lvl * 0.7; c.save(); c.translate(-w * 0.18 * k, 0); mound(c, w * 0.55, h, k, N, 31); c.restore();
    // the open pit, the excavator arm working it, a conveyor up to the hopper
    const px = w * 0.22 * k, pw = w * 0.32 * k;
    poly(c, [[px - pw / 2, 0], [px - pw * 0.3, 1.6 * k], [px + pw * 0.3, 1.6 * k], [px + pw / 2, 0]], rgb(dim([60, 56, 52], N)));
    const sw = Math.sin(t * 0.8) * 0.25, ax = px - pw * 0.6, ay = -1.5 * k, ex = ax + Math.cos(-0.6 + sw) * 4 * k, ey = ay + Math.sin(-0.6 + sw) * 4 * k;
    box(c, ax - 1.6 * k, -1.5 * k, 3.2 * k, 1.5 * k, rgb(dim([214, 170, 70], N)));
    line(c, [[ax, ay], [ex, ey], [ex + 2 * k, ey + 3.4 * k]], rgb(dim([200, 160, 64], N)), Math.max(0.8, 0.35 * k));
    poly(c, [[ex + 1.4 * k, ey + 3 * k], [ex + 2.8 * k, ey + 3 * k], [ex + 2.4 * k, ey + 4 * k], [ex + 1.6 * k, ey + 4 * k]], rgb(dim([90, 86, 80], N)));
    line(c, [[px + pw * 0.2, -0.2 * k], [px + pw * 0.9, -(4 + lvl) * k]], rgb(dim([110, 108, 104], N)), Math.max(0.8, 0.3 * k));
    poly(c, [[px + pw * 0.75, -(4 + lvl) * k], [px + pw * 1.1, -(4 + lvl) * k], [px + pw * 1.0, -(2.4 + lvl) * k], [px + pw * 0.85, -(2.4 + lvl) * k]], rgb(dim(METAL, N)));
    for (let i = 0; i < lvl; i++) { c.fillStyle = rgb(dim([110, 104, 96], N)); c.beginPath(); c.ellipse((-w * 0.45 + i * 2.4) * k, 0, 1.4 * k, 0.9 * k, 0, Math.PI, 0); c.fill(); }
    airlock(c, -w * 0.18, k, N, 2, 2.4);
  },
  ice(c, w, lvl, k, t, N) {
    const h = 3 + lvl * 0.6; mound(c, w * 0.7, h, k, N, 41);
    const dh = (6 + lvl * 2) * k;               // the drill derrick over the ice seam, frosted tanks beside
    for (const s of [-1, 1]) line(c, [[s * 1.6 * k, 0], [s * 0.4 * k, -dh]], rgb(dim([170, 172, 176], N)), Math.max(0.6, 0.16 * k));
    for (let y = 1; y < 6; y++) line(c, [[-1.6 * k * (1 - y / 6 * 0.75), -dh * y / 6], [1.6 * k * (1 - y / 6 * 0.75), -dh * (y - 0.7) / 6]], rgb(dim([170, 172, 176], N)), Math.max(0.4, 0.07 * k));
    blink(c, 0, -dh - 0.4 * k, k, t, N, 0.3);
    for (let i = 0; i < Math.min(4, lvl + 1); i++) { const x = (w * 0.28 + i * 2.6 - (i % 2) * 0.4) * k * (i % 2 ? 1 : -1) * 0.9;
      c.fillStyle = lin(c, x - 1.1 * k, 0, x + 1.1 * k, 0, [[0, rgb(dim([236, 244, 250], N))], [1, rgb(dim([160, 186, 204], N))]]); c.fillRect(x - 1.1 * k, -3.2 * k, 2.2 * k, 3.2 * k);
      c.fillStyle = rgb(dim([214, 228, 238], N)); c.beginPath(); c.ellipse(x, -3.2 * k, 1.1 * k, 0.4 * k, 0, 0, TAU); c.fill(); }
  },
  lab(c, w, lvl, k, t, N) {
    const h = 3.6 + lvl * 0.8; mound(c, w, h, k, N, 51);
    const r = 1.8 + lvl * 0.3; c.fillStyle = rgb(dim([226, 224, 218], N)); c.beginPath(); c.arc(-w * 0.12 * k, -h * k, r * k, Math.PI, 0); c.fill();
    box(c, -w * 0.12 * k - 0.3 * k, -h * k - r * k, 0.6 * k, r * k, rgb(dim([60, 64, 70], N)));
    c.save(); c.translate(w * 0.22 * k, -h * k * 0.8); c.rotate(-0.6 + Math.sin(t * 0.07) * 0.1); c.fillStyle = rgb(dim([236, 236, 232], N)); c.beginPath(); c.ellipse(0, 0, 1.8 * k, 0.6 * k, 0, 0, TAU); c.fill(); c.restore();
    line(c, [[w * 0.22 * k, -h * k * 0.8], [w * 0.22 * k, -h * k * 0.55]], rgb(dim([140, 140, 136], N)), Math.max(0.5, 0.12 * k));
    skylight(c, w * 0.02 * k, -h * k * 0.98, 0.6, k, N, 7); airlock(c, -w * 0.32, k, N);
  },
  he3(c, w, lvl, k, t, N) {
    const h = 3 + lvl * 0.6; mound(c, w * 0.6, h, k, N, 61);
    // the regolith roaster: a long turning drum on a frame, with a stack and amber star-fuel tanks
    const dx = w * 0.12 * k, dy = -(h + 1.6) * k, L = w * 0.42 * k;
    box(c, dx - L / 2, dy, L, 2 * k, lin(c, 0, dy, 0, dy + 2 * k, [[0, rgb(dim([214, 206, 194], N))], [1, rgb(dim([140, 132, 120], N))]]));
    for (let i = 0; i < 5; i++) { const x = dx - L / 2 + ((i / 5 + t * 0.05) % 1) * L; box(c, x, dy, 0.2 * k, 2 * k, 'rgba(0,0,0,0.25)'); }
    line(c, [[dx - L * 0.4, dy + 2 * k], [dx - L * 0.4, 0]], rgb(dim([110, 108, 104], N)), Math.max(0.6, 0.2 * k)); line(c, [[dx + L * 0.4, dy + 2 * k], [dx + L * 0.4, 0]], rgb(dim([110, 108, 104], N)), Math.max(0.6, 0.2 * k));
    box(c, dx + L * 0.5, dy - 3 * k, 0.8 * k, 5 * k, rgb(dim([120, 116, 110], N)));
    for (let i = 0; i < Math.min(4, lvl); i++) { const x = (-w * 0.42 + i * 2.6) * k; c.fillStyle = lin(c, x - 1 * k, 0, x + 1 * k, 0, [[0, rgb(dim([236, 196, 120], N))], [1, rgb(dim([170, 120, 60], N))]]); c.fillRect(x - 1 * k, -2.6 * k, 2 * k, 2.6 * k); }
  },
};
LANTERN.habx = LANTERN.hab; LANTERN.farm = LANTERN.hab; LANTERN.solar = LANTERN.he3; LANTERN.skimmer = LANTERN.he3; LANTERN.depot = LANTERN.ice;

// ---------------------------------------------------------------- Umbra: cut into an ice cliff
const ICE = [222, 232, 240], ICE_D = [168, 190, 208], FRAME = [74, 88, 100];
// a facade set into the cliff: a recess, a heavy frame, a snow lip with icicles over it
function facade(c, w, h, k, N, seed) {
  const W = w * k / 2, Hh = h * k;
  box(c, -W, -Hh, W * 2, Hh, rgb(dim(mix(ICE_D, FRAME, 0.35), N)));
  c.strokeStyle = rgb(dim(FRAME, N)); c.lineWidth = Math.max(0.8, 0.3 * k); c.strokeRect(-W, -Hh, W * 2, Hh);
  c.fillStyle = rgb(dim([246, 250, 252], N)); c.beginPath(); c.moveTo(-W * 1.08, -Hh); for (let x = -1.08; x <= 1.08; x += 0.12) c.lineTo(x * W, -Hh - (0.4 + H(seed + x * 9) * 0.5) * k); c.lineTo(W * 1.08, -Hh + 0.35 * k); c.lineTo(-W * 1.08, -Hh + 0.35 * k); c.fill();
  for (let i = 0; i < w / 1.6; i++) { const x = -W + (i + 0.5) * (W * 2) / (w / 1.6), l = (0.4 + H(seed * 7 + i) * 0.9) * k; poly(c, [[x - 0.12 * k, -Hh + 0.3 * k], [x + 0.12 * k, -Hh + 0.3 * k], [x, -Hh + 0.3 * k + l]], rgb(dim([236, 244, 250], N), 0.9)); }
}
function windowGrid(c, x0, y0, w, h, rows, cols, k, N, col = WARM, seed = 0) {
  const gw = w / cols, gh = h / rows;
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) lit(c, x0 + q * gw + gw * 0.18, y0 + r * gh + gh * 0.2, gw * 0.64, gh * 0.55, N, col, seed + r * 13 + q);
}
const UMBRA = {
  hub(c, w, lvl, k, t, N) {
    const h = 7 + lvl * 2.2; facade(c, w, h, k, N, 3);
    const aw = Math.min(w * 0.3, 9) * k, ah = Math.min(h * 0.55, 8) * k;     // the great arched gate
    c.fillStyle = rgb(dim(FRAME, N)); c.beginPath(); c.moveTo(-aw / 2 - 0.5 * k, 0); c.lineTo(-aw / 2 - 0.5 * k, -ah + aw / 2); c.arc(0, -ah + aw / 2, aw / 2 + 0.5 * k, Math.PI, 0); c.lineTo(aw / 2 + 0.5 * k, 0); c.fill();
    c.fillStyle = N > 0.15 ? rgb(WARM, 0.7 + 0.3 * N) : rgb([60, 74, 86]); c.beginPath(); c.moveTo(-aw / 2, 0); c.lineTo(-aw / 2, -ah + aw / 2); c.arc(0, -ah + aw / 2, aw / 2, Math.PI, 0); c.lineTo(aw / 2, 0); c.fill();
    if (N > 0.15) glow(c, 0, -ah * 0.4, aw * 1.4, WARM, 0.25 * N);
    windowGrid(c, -w * 0.48 * k, -h * k * 0.92, w * 0.3 * k, h * k * 0.8, lvl + 1, 3, k, N, WARM, 1);
    windowGrid(c, w * 0.18 * k, -h * k * 0.92, w * 0.3 * k, h * k * 0.8, lvl + 1, 3, k, N, WARM, 2);
    box(c, -w * 0.5 * k, -h * k * 0.62, w * k, 0.5 * k, rgb(dim([150, 160, 170], N)));       // a balcony along the face
    for (let x = -w * 0.48; x < w * 0.5; x += 1.4) box(c, x * k, -h * k * 0.62 - 1 * k, Math.max(0.4, 0.08 * k), 1 * k, rgb(dim([150, 160, 170], N)));
    mast(c, w * 0.4 * k, -h * k - 0.8 * k, (4 + lvl) * k, k, t, N);
  },
  hab(c, w, lvl, k, t, N) { const h = 5 + lvl * 1.8; facade(c, w, h, k, N, 7); windowGrid(c, -w * 0.46 * k, -h * k * 0.94, w * 0.92 * k, h * k * 0.82, lvl + 1, Math.max(3, Math.round(w / 2.6)), k, N, WARM, 5); box(c, -1.2 * k, -2.6 * k, 2.4 * k, 2.6 * k, rgb(dim(FRAME, N))); lit(c, -0.9 * k, -2.4 * k, 1.8 * k, 2.4 * k, N, WARM, 9); },
  farm(c, w, lvl, k, t, N) {
    const h = 5 + lvl * 1.6; facade(c, w, h, k, N, 9);
    // the moss garden: one tall pane of glass with racks of green behind it
    const x0 = -w * 0.44 * k, y0 = -h * k * 0.92, gw = w * 0.88 * k, gh = h * k * 0.78;
    box(c, x0, y0, gw, gh, rgb(mix(dim([60, 90, 70], N, 0.4), MOSS, 0.25 + 0.4 * N)));
    for (let r = 1; r < lvl + 2; r++) box(c, x0, y0 + gh * r / (lvl + 2), gw, Math.max(0.6, 0.18 * k), rgb(dim([40, 70, 50], N * 0.4)));
    for (let q = 1; q < 6; q++) box(c, x0 + gw * q / 6, y0, Math.max(0.5, 0.12 * k), gh, rgb(dim(FRAME, N)));
    glow(c, 0, y0 + gh / 2, gw * 0.7, MOSS, 0.12 + 0.18 * N);
  },
  mine(c, w, lvl, k, t, N) {
    const h = 4 + lvl * 1.2; facade(c, w, h, k, N, 13);
    const aw = Math.min(w * 0.5, 8) * k, ah = Math.min(h * 0.75, 6) * k;      // the tunnel mouth, rails and an ore cart
    c.fillStyle = rgb([20, 24, 30]); c.beginPath(); c.moveTo(-aw / 2, 0); c.lineTo(-aw / 2, -ah + aw / 2); c.arc(0, -ah + aw / 2, aw / 2, Math.PI, 0); c.lineTo(aw / 2, 0); c.fill();
    if (N > 0.15) glow(c, 0, -ah * 0.5, aw, WARM, 0.12 * N);
    line(c, [[-w * 0.5 * k, -0.2 * k], [w * 0.5 * k, -0.2 * k]], rgb(dim([120, 124, 130], N)), Math.max(0.5, 0.12 * k));
    const cx = ((t * 0.12) % 1 - 0.5) * w * k; box(c, cx - 1.4 * k, -1.6 * k, 2.8 * k, 1.3 * k, rgb(dim([170, 120, 70], N))); c.fillStyle = rgb(dim([90, 96, 104], N)); c.beginPath(); c.ellipse(cx, -1.6 * k, 1.3 * k, 0.5 * k, 0, Math.PI, 0); c.fill();
    for (let i = 0; i < lvl; i++) { c.fillStyle = rgb(dim([120, 128, 138], N)); c.beginPath(); c.ellipse((w * 0.38 - i * 1.6) * k, 0, 1.2 * k, 0.8 * k, 0, Math.PI, 0); c.fill(); }
  },
  ice(c, w, lvl, k, t, N) {
    const h = 4 + lvl; facade(c, w, h, k, N, 17);
    const th = (7 + lvl * 2) * k;           // a cutting frame stands against the face; cut blocks stacked beside it
    for (const s of [-1, 1]) line(c, [[s * 2 * k, 0], [s * 2 * k, -th]], rgb(dim([90, 104, 116], N)), Math.max(0.7, 0.25 * k));
    box(c, -2.6 * k, -th, 5.2 * k, 0.6 * k, rgb(dim([90, 104, 116], N)));
    const sy = -th * (0.3 + 0.5 * (0.5 + 0.5 * Math.sin(t * 0.5))); box(c, -1.8 * k, sy, 3.6 * k, 0.8 * k, rgb(dim([214, 170, 70], N)));
    for (let i = 0; i < lvl + 1; i++) { const bx = (w * 0.24 + (i % 3) * 1.6) * k, by = -(Math.floor(i / 3) + 1) * 1.3 * k; box(c, bx, by, 1.5 * k, 1.25 * k, rgb(dim([200, 226, 244], N))); }
    if (N < 0.9) for (let i = 0; i < 3; i++) { const ph = (t * 0.4 + i / 3) % 1; c.fillStyle = `rgba(240,246,250,${0.3 * (1 - ph)})`; c.beginPath(); c.arc((-0.5 + ph * 1.5) * k, (-th * 0.4 - ph * 4 * k), (0.6 + ph * 1.4) * k, 0, TAU); c.fill(); }
  },
  lab(c, w, lvl, k, t, N) {
    const h = 5 + lvl * 1.4; facade(c, w, h, k, N, 19);
    // an observation bay standing out of the face, a dish on the cliff above it
    const bw = w * 0.5 * k, by = -h * k * 0.75;
    poly(c, [[-bw / 2, by], [bw / 2, by], [bw / 2 + 1.2 * k, by + 2.2 * k], [-bw / 2 - 1.2 * k, by + 2.2 * k]], rgb(dim(FRAME, N)));
    poly(c, [[-bw / 2 + 0.3 * k, by + 0.3 * k], [bw / 2 - 0.3 * k, by + 0.3 * k], [bw / 2 + 0.7 * k, by + 1.9 * k], [-bw / 2 - 0.7 * k, by + 1.9 * k]], N > 0.15 ? rgb(COOL, 0.6 + 0.3 * N) : rgb([110, 150, 176]));
    windowGrid(c, -w * 0.44 * k, -h * k * 0.45, w * 0.88 * k, h * k * 0.38, 2, Math.max(3, Math.round(w / 3)), k, N, WARM, 21);
    c.save(); c.translate(w * 0.3 * k, -h * k - 2.2 * k); c.rotate(-0.5 + Math.sin(t * 0.06) * 0.1); c.fillStyle = rgb(dim([236, 238, 240], N)); c.beginPath(); c.ellipse(0, 0, 2 * k, 0.7 * k, 0, 0, TAU); c.fill(); c.restore();
    line(c, [[w * 0.3 * k, -h * k - 2.2 * k], [w * 0.3 * k, -h * k - 0.4 * k]], rgb(dim([140, 150, 160], N)), Math.max(0.5, 0.15 * k));
  },
};
UMBRA.habx = UMBRA.hab; UMBRA.he3 = UMBRA.mine; UMBRA.solar = UMBRA.lab; UMBRA.skimmer = UMBRA.ice; UMBRA.depot = UMBRA.ice;

// ---------------------------------------------------------------- Fornax: halls on stilts above the lava
const WALL = [204, 196, 184], ROOF = [74, 66, 62], STILT = [96, 90, 86];
// a hall: stilts down to the rock, a box with a window strip, a dark heat-shield roof with fins on top
function hall(c, w, h, k, N, o = {}) {
  const W = w * k / 2, lift = (o.lift || 2.6) * k, Hh = h * k, y0 = -lift - Hh;
  for (let x = -W + 0.6 * k; x <= W - 0.5 * k; x += 4 * k) { line(c, [[x, 0], [x, -lift]], rgb(dim(STILT, N)), Math.max(0.7, 0.32 * k)); line(c, [[x, -lift * 0.2], [x + 2 * k, -lift * 0.8]], rgb(dim(STILT, N)), Math.max(0.4, 0.1 * k)); }
  box(c, -W, y0, W * 2, Hh, lin(c, 0, y0, 0, y0 + Hh, [[0, rgb(dim(WALL, N))], [1, rgb(dim(mix(WALL, [120, 100, 90], 0.4), N))]]));
  box(c, -W, -lift - 0.4 * k, W * 2, 0.4 * k, rgb(dim([120, 110, 100], N)));
  const rows = o.rows || 1;
  for (let r = 0; r < rows; r++) { const y = y0 + Hh * (0.22 + r * 0.42 / Math.max(1, rows - 0.5)); for (let x = -W + 0.8 * k, i = 0; x < W - 1.2 * k; x += 2 * k, i++) lit(c, x, y, 1.3 * k, 0.9 * k, N, WARM, (o.seed || 0) + i + r * 31); }
  box(c, -W, y0 + Hh - 0.6 * k, W * 2, 0.25 * k, '#f06a2c');
  poly(c, [[-W - 0.9 * k, y0], [-W * 0.2, y0 - 1.8 * k], [W * 0.2, y0 - 1.8 * k], [W + 0.9 * k, y0]], rgb(dim(ROOF, N, 0.5)));
  for (let x = -W * 0.7; x <= W * 0.7; x += 1.4 * k) box(c, x, y0 - 1.8 * k - 1.4 * k, Math.max(0.5, 0.18 * k), 1.4 * k, rgb(dim([110, 100, 96], N, 0.5)));
  return y0 - 1.8 * k;
}
function stack(c, x, top, k, t, N, h = 5) { box(c, x - 0.5 * k, top - h * k, 1 * k, h * k, rgb(dim([110, 104, 100], N))); box(c, x - 0.6 * k, top - h * k, 1.2 * k, 0.4 * k, '#f06a2c');
  for (let i = 0; i < 3; i++) { const ph = (t * 0.35 + i / 3 + x * 0.01) % 1; c.fillStyle = `rgba(120,104,96,${0.35 * (1 - ph)})`; c.beginPath(); c.arc(x + ph * 2 * k, top - h * k - ph * 6 * k, (0.6 + ph * 1.8) * k, 0, TAU); c.fill(); } }
const FORNAX = {
  hub(c, w, lvl, k, t, N) {
    const top = hall(c, w, 4 + lvl * 1.1, k, N, { rows: lvl >= 3 ? 2 : 1, seed: 1, lift: 3 });
    // the control tower at one end, its cab looking out over the flows
    const tx = w * 0.32 * k, th = (6 + lvl * 1.6) * k;
    box(c, tx - 0.8 * k, top - th, 1.6 * k, th, rgb(dim([170, 164, 156], N)));
    poly(c, [[tx - 2.6 * k, top - th], [tx + 2.6 * k, top - th], [tx + 2 * k, top - th + 2 * k], [tx - 2 * k, top - th + 2 * k]], rgb(dim(WALL, N)));
    lit(c, tx - 2 * k, top - th + 0.4 * k, 4 * k, 0.9 * k, N, WARM, 77);
    mast(c, tx, top - th, 3 * k, k, t, N);
  },
  hab(c, w, lvl, k, t, N) { hall(c, w, 3 + lvl * 1.0, k, N, { rows: lvl >= 3 ? 2 : 1, seed: 5 }); },
  mine(c, w, lvl, k, t, N) {
    const top = hall(c, w * 0.45, 3 + lvl * 0.5, k, N, { seed: 9 });
    void top;
    // a crane on a stilted gantry reaching down into the cooled flow, swinging a bucket of rock up to the hopper
    const gx = w * 0.18 * k, gh = (7 + lvl * 1.4) * k;
    for (const s of [-1, 1]) line(c, [[gx + s * 1.4 * k, 0], [gx + s * 0.6 * k, -gh]], rgb(dim([180, 140, 60], N)), Math.max(0.6, 0.2 * k));
    const sw = Math.sin(t * 0.4) * 0.3, bx = gx + Math.cos(-0.3 + sw) * w * 0.32 * k, by = -gh + 2 * k;
    line(c, [[gx, -gh], [bx, by - 1 * k]], rgb(dim([214, 170, 70], N)), Math.max(0.7, 0.3 * k));
    const cy = by + (2 + 3 * (0.5 + 0.5 * Math.sin(t * 0.8))) * k; line(c, [[bx, by - 1 * k], [bx, cy]], rgb(dim([80, 80, 80], N)), Math.max(0.4, 0.08 * k));
    poly(c, [[bx - 1 * k, cy], [bx + 1 * k, cy], [bx + 0.7 * k, cy + 1 * k], [bx - 0.7 * k, cy + 1 * k]], rgb(dim([90, 86, 82], N)));
    for (let i = 0; i < lvl; i++) { c.fillStyle = rgb(dim([70, 60, 56], N)); c.beginPath(); c.ellipse((w * 0.4 - i * 1.8) * k, 0, 1.3 * k, 0.9 * k, 0, Math.PI, 0); c.fill(); }
  },
  solar(c, w, lvl, k, t, N) {
    // sun mirrors: heliostats on stilts turned to a receiver tower that glows white-hot
    const tx = 0, th = (6 + lvl * 1.8) * k;
    box(c, tx - 0.7 * k, -th, 1.4 * k, th, rgb(dim([180, 172, 162], N)));
    c.fillStyle = rgb(mix([255, 236, 200], [255, 140, 60], N * 0.5)); c.beginPath(); c.arc(tx, -th - 0.8 * k, 1.2 * k, 0, TAU); c.fill();
    glow(c, tx, -th - 0.8 * k, 5 * k, [255, 220, 160], 0.35);
    const n = 2 + lvl; for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const x = s * (2.2 + i * (w * 0.46 / n)) * k; line(c, [[x, 0], [x, -1.8 * k]], rgb(dim(STILT, N)), Math.max(0.5, 0.18 * k));
      c.save(); c.translate(x, -1.8 * k); c.rotate(-s * 0.5); c.fillStyle = rgb(dim([200, 220, 236], N)); c.fillRect(-1.1 * k, -0.25 * k, 2.2 * k, 0.4 * k); c.restore(); }
  },
  he3(c, w, lvl, k, t, N) {
    const top = hall(c, w * 0.7, 3 + lvl * 0.9, k, N, { seed: 13 });
    for (let i = 0; i < Math.min(4, 1 + Math.floor(lvl / 1.5)); i++) stack(c, (-w * 0.25 + i * w * 0.17) * k, top, k, t, N, 4 + lvl * 0.6);
    for (let i = 0; i < lvl; i++) { const x = (w * 0.38 + (i % 2) * 1.2) * k, y = -(Math.floor(i / 2) * 2.4 + 2.4) * k; c.fillStyle = rgb(dim([226, 176, 100], N)); c.beginPath(); c.arc(x, y, 1.1 * k, 0, TAU); c.fill(); }
  },
  lab(c, w, lvl, k, t, N) {
    const top = hall(c, w * 0.8, 3 + lvl * 0.8, k, N, { seed: 17 });
    const r = (1.6 + lvl * 0.35) * k; c.fillStyle = rgb(dim([230, 228, 222], N)); c.beginPath(); c.arc(-w * 0.1 * k, top, r, Math.PI, 0); c.fill();
    box(c, -w * 0.1 * k - 0.25 * k, top - r, 0.5 * k, r, rgb(dim([60, 64, 70], N)));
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
export function vBack(c, L, k, t, world, N) {
  const x0 = (L.left - 300) * k, x1 = (L.right + 300) * k;
  if (world === 'rubra') {
    const top = -(30 + Math.min(20, (L.right - L.left) * 0.06)) * k;
    c.fillStyle = lin(c, 0, top, 0, 0, [[0, rgb(dim([236, 244, 250], N))], [0.5, rgb(dim(ICE, N))], [1, rgb(dim(ICE_D, N))]]);
    c.beginPath(); c.moveTo(x0, 0); for (let x = x0; x <= x1; x += 6 * k) c.lineTo(x, top - (H(x / k * 0.013) * 8 + H(x / k * 0.07) * 3) * k); c.lineTo(x1, 0); c.closePath(); c.fill();
    c.strokeStyle = rgb(dim([180, 200, 216], N), 0.6); c.lineWidth = Math.max(0.5, 0.15 * k);
    for (let i = 0; i < 40; i++) { const x = (L.left - 280 + H(i * 3) * (L.right - L.left + 560)) * k, y = top * (0.2 + H(i * 7) * 0.6); c.beginPath(); c.moveTo(x, y); c.lineTo(x + (H(i) - 0.5) * 4 * k, y + (3 + H(i * 9) * 6) * k); c.stroke(); }
  } else if (world === 'selene') {
    c.fillStyle = rgb(dim([110, 106, 100], N)); c.beginPath(); c.moveTo(x0, 0);
    for (let x = x0; x <= x1; x += 8 * k) c.lineTo(x, -(5 + Math.sin(x / k * 0.004) * 3 + H(x / k * 0.02) * 2) * k); c.lineTo(x1, 0); c.closePath(); c.fill();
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
    if (world === 'selene') { c.save(); c.translate(x, 0); mound(c, 4 + H(i) * 3, 1.4 + H(i * 3) * 1.2, k, N, i); skylight(c, 0, -(1.4 + H(i * 3) * 1.2) * k, 0.5, k, N, i); c.restore(); }
    else if (world === 'rubra') { const y = -(8 + H(i * 5) * 16 + slot * 0.4) * k; lit(c, x, y, 1.3 * k, 0.9 * k, N, WARM, i * 7); if (H(i * 11) > 0.6) lit(c, x + 1.8 * k, y, 1.3 * k, 0.9 * k, N, WARM, i * 9); }
    else { c.save(); c.translate(x, -1 * k); c.scale(0.55, 0.55); hall(c, 5 + H(i) * 3, 2.4, k, N, { seed: i, lift: 2 }); c.restore(); }
  }
}
// what links the modules: a buried tunnel's berm (Lantern), a lit gallery along the foot of the cliff (Umbra), a
// catwalk on stilts (Fornax)
export function vWalk(c, L, k, world, N) {
  const x0 = L.left * k, x1 = L.right * k;
  if (world === 'selene') { c.fillStyle = rgb(dim(REG_D, N)); c.beginPath(); c.moveTo(x0, 0); c.quadraticCurveTo((x0 + x1) / 2, -1.6 * k, x1, 0); c.lineTo(x1, 0.3 * k); c.lineTo(x0, 0.3 * k); c.fill(); return true; }
  if (world === 'rubra') { box(c, x0, -1.4 * k, x1 - x0, 1.4 * k, rgb(dim(FRAME, N))); for (let x = x0 + 1.5 * k; x < x1; x += 3 * k) lit(c, x, -1.1 * k, 1.6 * k, 0.6 * k, N, WARM, x / k); return true; }
  if (world === 'ignis') { box(c, x0, -2.8 * k, x1 - x0, 0.5 * k, rgb(dim([150, 140, 130], N))); line(c, [[x0, -3.8 * k], [x1, -3.8 * k]], rgb(dim([150, 140, 130], N)), Math.max(0.4, 0.1 * k));
    for (let x = x0; x < x1; x += 5 * k) { line(c, [[x, 0], [x, -2.8 * k]], rgb(dim(STILT, N)), Math.max(0.5, 0.2 * k)); line(c, [[x, -2.8 * k], [x, -3.8 * k]], rgb(dim([150, 140, 130], N)), Math.max(0.3, 0.08 * k)); } return true; }
  return false;
}
// in front: glowing lava channels under Fornax's stilts; snow drifting along Umbra's cliff foot
export function vFront(c, L, k, t, world, N) {
  if (world === 'ignis') {
    const x0 = (L.left - 60) * k, x1 = (L.right + 120) * k;
    for (let q = 0; q < 3; q++) { const y = (0.6 + q * 0.9) * k; c.strokeStyle = `rgba(255,${120 + q * 30},50,${0.55 - q * 0.12})`; c.lineWidth = Math.max(0.6, (0.35 - q * 0.08) * k);
      c.beginPath(); for (let x = x0; x <= x1; x += 3 * k) c[x === x0 ? 'moveTo' : 'lineTo'](x, y + Math.sin(x / k * 0.08 + q + t * 0.2) * 0.3 * k); c.stroke(); }
    glow(c, (L.left + L.right) / 2 * k, 1 * k, (L.right - L.left) * 0.8 * k, [255, 110, 40], 0.08 + 0.06 * N);
  } else if (world === 'rubra') {
    c.fillStyle = rgb(dim([244, 248, 252], N)); c.beginPath(); c.moveTo((L.left - 80) * k, 0.4 * k);
    for (let x = L.left - 80; x <= L.right + 120; x += 4) c.lineTo(x * k, (0.4 - 0.5 - H(x * 0.07) * 0.6) * k); c.lineTo((L.right + 120) * k, 0.4 * k); c.fill();
  }
}

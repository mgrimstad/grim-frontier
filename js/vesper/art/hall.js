// Solace's base as one building (Mike's pick, 27 Dec 2026): the colony hall, a great glass dome, in the middle, and every
// other building joined onto it as a wing stepping down to either side, all on one plinth with a gallery running its
// length. Each wing carries the signature of what it is (furnace stacks on the Glassworks, tanks on the Cisterns...).
// Units: the base scene's (about a metre each at baseK 1), ground at y = 0, up negative; N = night 0..1.
const TAU = Math.PI * 2;
const H = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
const dim = (c, N, f = 0.74) => mix(c, [16, 18, 26], N * f);
const WARM = [255, 210, 140], GLASS = [150, 192, 212], PEARL = [238, 232, 220], SAND = [196, 168, 128];
function lin(c, x0, y0, x1, y1, st) { const g = c.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, s]) => g.addColorStop(o, s)); return g; }
function box(c, x, y, w, h, f) { c.fillStyle = f; c.fillRect(x, y, w, h); }
function poly(c, p, f) { c.fillStyle = f; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.closePath(); c.fill(); }
function line(c, p, s, w) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.stroke(); }
function glow(c, x, y, r, col, a) { if (a < 0.01) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgb(col, a)); g.addColorStop(1, rgb(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
function lit(c, x, y, w, h, N, seed) { const on = N > 0.15 && H(seed) > 0.2; box(c, x, y, w, h, on ? rgb(WARM, 0.62 + 0.35 * N) : rgb(dim([92, 112, 126], N))); if (!on) box(c, x, y, w * 0.25, h, 'rgba(255,255,255,0.16)'); }
function blink(c, x, y, t, N, ph = 0) { const on = Math.floor(t * 0.9 + ph) % 2 === 0; box(c, x - 1, y - 1, 2, 2, on ? '#ff5a3c' : '#5a2016'); if (on) glow(c, x, y, 7, [255, 90, 60], 0.3 * Math.max(0.3, N)); }

// ---- the colony hall: a geodesic glass dome on a ring wall; under construction it is a bare frame
export function greatDome(c, R, lvl, N, t) {
  const wall = 10 + Math.min(10, lvl) * 0.8, cy = -wall;
  box(c, -R - 6, -wall, 2 * R + 12, wall, lin(c, 0, -wall, 0, 0, [[0, rgb(dim(PEARL, N))], [1, rgb(dim(mix(PEARL, [120, 110, 96], 0.45), N))]]));
  for (let x = -R + 4, i = 0; x < R - 6; x += 7, i++) lit(c, x, -wall + 3, 4, 3.2, N, i + 50);
  box(c, -R - 6, -3, 2 * R + 12, 1.4, '#f06a2c');
  if (lvl <= 0) {                // the frame going up: meridian ribs and two rings, no glass yet, a crane beside it
    c.strokeStyle = rgb(dim([200, 200, 204], N)); c.lineWidth = 1;
    for (const f of [1, 0.72, 0.38, 0]) { c.beginPath(); c.ellipse(0, cy, Math.max(0.01, R * f), R, 0, Math.PI, 0); c.stroke(); }
    for (const f of [0.35, 0.7]) { const r2 = R * Math.sqrt(1 - f * f); c.beginPath(); c.moveTo(-r2, cy - R * f); c.lineTo(r2, cy - R * f); c.stroke(); }
    const kx = R * 0.9; c.strokeStyle = rgb(dim([214, 170, 70], N)); c.lineWidth = 1.6; c.beginPath(); c.moveTo(kx, -wall); c.lineTo(kx, cy - R - 14); c.lineTo(kx - R * 0.9, cy - R - 10); c.stroke();
    c.lineWidth = 0.5; c.beginPath(); c.moveTo(kx - R * 0.6, cy - R - 11); c.lineTo(kx - R * 0.6, cy - R * 0.8); c.stroke(); blink(c, kx, cy - R - 15, t, N);
    return cy - R;
  }
  c.fillStyle = lin(c, -R, cy - R, R, cy, [[0, rgb(dim(mix(GLASS, [255, 255, 255], 0.35), N))], [0.55, rgb(dim(GLASS, N))], [1, rgb(dim(mix(GLASS, [40, 60, 80], 0.5), N))]]);
  c.beginPath(); c.arc(0, cy, R, Math.PI, 0); c.closePath(); c.fill();
  // inside, seen through the glass: the town's floors as soft warm bands and a few lit windows (no tiers piled up)
  c.save(); c.beginPath(); c.arc(0, cy, R - 1, Math.PI, 0); c.closePath(); c.clip();
  for (let q = 0; q < 3 + Math.min(4, lvl); q++) { const y = cy - 4 - q * R * 0.14, w = Math.sqrt(Math.max(0, R * R - (cy - y) ** 2)) * 0.8;
    box(c, -w, y, 2 * w, 1.2, rgb(dim([200, 190, 170], N), 0.45)); for (let x = -w + 3, i = 0; x < w - 3; x += 6, i++) if (H(i + q * 17) > 0.45) lit(c, x, y - 3.4, 2.4, 2.4, N, i * 3 + q); }
  if (N > 0.15) glow(c, 0, cy - R * 0.3, R * 1.2, WARM, 0.22 * N);
  c.restore();
  c.strokeStyle = `rgba(255,255,255,${0.42 * (1 - N * 0.75)})`; c.lineWidth = 0.6;          // geodesic frame: meridians, rings and diagonals
  for (let i = 1; i < 10; i++) { const a = Math.PI + i * Math.PI / 10; c.beginPath(); c.moveTo(0, cy - R); c.quadraticCurveTo(Math.cos(a) * R * 0.55, cy + Math.sin(a) * R * 0.85, Math.cos(a) * R, cy + Math.sin(a) * R); c.stroke(); }
  for (const f of [0.2, 0.4, 0.6, 0.8]) { const r2 = R * Math.sqrt(1 - f * f); c.beginPath(); c.moveTo(-r2, cy - R * f); c.lineTo(r2, cy - R * f); c.stroke(); }
  c.fillStyle = `rgba(255,255,255,${0.3 * (1 - N * 0.9)})`; c.beginPath(); c.ellipse(-R * 0.42, cy - R * 0.6, R * 0.16, R * 0.07, -0.7, 0, TAU); c.fill();
  c.strokeStyle = rgb(dim([226, 226, 222], N)); c.lineWidth = 1.6; c.beginPath(); c.arc(0, cy, R, Math.PI, 0); c.stroke();
  // the oculus and spire at the crown
  box(c, -4, cy - R - 2, 8, 3, rgb(dim([214, 212, 206], N))); line(c, [[0, cy - R - 2], [0, cy - R - 16 - lvl]], rgb(dim([150, 150, 146], N)), 1); blink(c, 0, cy - R - 17 - lvl, t, N);
  // the main entrance at its foot
  box(c, -9, -wall - 6, 18, 6 + wall, rgb(dim([110, 112, 116], N))); lit(c, -7, -wall - 4.6, 14, 4.6 + wall - 1.5, N, 7); box(c, -10, -wall - 7, 20, 1.4, rgb(dim([200, 198, 190], N)));
  return cy - R;
}

// ---- a wing: a hall block from x0 to x1 with a roof height h; the side away from the dome steps down a little
function wingBlock(c, x0, x1, h, N, side, seed, bare) {
  const w = x1 - x0, y0 = -h;
  box(c, x0, y0, w, h, lin(c, 0, y0, 0, 0, [[0, rgb(dim(PEARL, N))], [0.6, rgb(dim(mix(PEARL, [200, 190, 172], 0.5), N))], [1, rgb(dim(mix(PEARL, [120, 110, 96], 0.45), N))]]));
  for (let x = x0 + 6; x < x1 - 2; x += 6) box(c, x, y0 + 2, 0.5, h - 4, 'rgba(0,0,0,0.07)');
  const rows = Math.max(1, Math.floor((h - 14) / 9));
  for (let r = 0; r < rows; r++) for (let x = x0 + 3, i = 0; x < x1 - 5; x += 5.5, i++) lit(c, x, y0 + 5 + r * 9, 3.2, 3, N, seed * 31 + r * 7 + i);
  box(c, x0, y0, w, 2, rgb(dim([200, 194, 182], N)));
  box(c, x0, y0 - 1.2, w, 1.2, rgb(dim([140, 138, 132], N)));
  if (bare) { box(c, x0, -5, w, 5, rgb(dim(mix(PEARL, [150, 140, 124], 0.4), N))); box(c, x0, -6, w, 1, '#f06a2c'); return; }
  // a glass clerestory along the roof, set back from the parapet, ribbed like the dome (lit warm at night)
  const cx0 = x0 + 5, cw = w - 10, ch = 5;
  c.fillStyle = N > 0.2 ? lin(c, 0, y0 - 1.2 - ch, 0, y0 - 1.2, [[0, rgb(WARM, 0.3 + 0.4 * N)], [1, rgb(WARM, 0.12 + 0.3 * N)]]) : lin(c, 0, y0 - 1.2 - ch, 0, y0 - 1.2, [[0, rgb(dim(mix(GLASS, [255, 255, 255], 0.3), N))], [1, rgb(dim(GLASS, N))]]);
  c.beginPath(); c.moveTo(cx0, y0 - 1.2); c.lineTo(cx0 + 2, y0 - 1.2 - ch); c.lineTo(cx0 + cw - 2, y0 - 1.2 - ch); c.lineTo(cx0 + cw, y0 - 1.2); c.closePath(); c.fill();
  for (let x = cx0 + 4; x < cx0 + cw - 2; x += 4) box(c, x, y0 - 1.2 - ch, 0.5, ch, `rgba(255,255,255,${0.35 * (1 - N * 0.7)})`);
  box(c, cx0 + 2, y0 - 1.2 - ch - 0.8, cw - 4, 0.8, rgb(dim([226, 226, 222], N)));
  // the band at the foot where it meets the plinth, and a strip of orange (the hall's one colour)
  box(c, x0, -5, w, 5, rgb(dim(mix(PEARL, [150, 140, 124], 0.4), N))); box(c, x0, -6, w, 1, '#f06a2c');
  const ex = side > 0 ? x1 : x0;                 // the outer end: a darker return wall
  box(c, side > 0 ? x1 - 2 : x0, y0, 2, h, 'rgba(0,0,0,0.12)');
  void ex;
}
// the Sled Yard's tall barrel roof (it has to hold a whole stage upright), ribbed
function barrel(c, x0, x1, y, r, N) {
  const m = (x0 + x1) / 2, w = (x1 - x0) / 2;
  c.fillStyle = lin(c, 0, -y - r, 0, -y, [[0, rgb(dim([236, 232, 222], N))], [1, rgb(dim([176, 170, 158], N))]]);
  c.beginPath(); c.ellipse(m, -y, w, r, 0, Math.PI, 0); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.1)'; c.lineWidth = 0.6; for (let f = -0.8; f <= 0.81; f += 0.2) { const x = m + f * w, yy = -y - r * Math.sqrt(1 - f * f); c.beginPath(); c.moveTo(x, -y); c.lineTo(x, yy); c.stroke(); }
  c.fillStyle = N > 0.2 ? rgb(WARM, 0.35 + 0.4 * N) : rgb(dim(GLASS, N)); c.beginPath(); c.ellipse(m, -y, w * 0.18, r * 0.98, 0, Math.PI, 0); c.closePath(); c.fill();
  c.strokeStyle = rgb(dim([206, 204, 198], N)); c.lineWidth = 1; c.beginPath(); c.ellipse(m, -y, w, r, 0, Math.PI, 0); c.stroke();
}
// the Hearth's sawtooth roof: north lights of glass facing the sun
function saw(c, x0, x1, h, N) {
  const n = Math.max(3, Math.round((x1 - x0) / 14)), tw = (x1 - x0) / n;
  for (let i = 0; i < n; i++) { const a = x0 + i * tw;
    poly(c, [[a, -h], [a + tw, -h], [a + tw, -h - 9]], rgb(dim([214, 208, 196], N)));
    poly(c, [[a + tw - 0.6, -h - 9], [a + tw, -h - 9], [a + tw, -h], [a + tw * 0.15, -h]], N > 0.2 ? rgb(WARM, 0.12) : 'rgba(0,0,0,0)');
    c.fillStyle = N > 0.2 ? rgb(WARM, 0.4 + 0.4 * N) : rgb(dim(mix(GLASS, [255, 255, 255], 0.2), N)); c.beginPath(); c.moveTo(a + tw - 1.2, -h - 8); c.lineTo(a + tw - 1.2, -h); c.lineTo(a + tw * 0.55, -h); c.closePath(); c.fill(); }
}
// the Grow Dome wing: one long glass vault on a low wall, green inside, ribbed every few metres
function greenVault(c, x0, x1, h, lvl, N) {
  const wall = 9, m = (x0 + x1) / 2, w = (x1 - x0) / 2, r = Math.max(14, h - wall);
  box(c, x0, -wall, x1 - x0, wall, rgb(dim(mix(PEARL, [150, 140, 124], 0.3), N))); box(c, x0, -6, x1 - x0, 1, '#f06a2c');
  c.fillStyle = lin(c, 0, -wall - r, 0, -wall, [[0, rgb(dim([196, 230, 220], N))], [1, rgb(dim([120, 160, 156], N))]]);
  c.beginPath(); c.ellipse(m, -wall, w, r, 0, Math.PI, 0); c.closePath(); c.fill();
  c.save(); c.beginPath(); c.ellipse(m, -wall, w - 1, r - 1, 0, Math.PI, 0); c.closePath(); c.clip();
  for (let i = 0; i < 4 + lvl; i++) { const x = x0 + 4 + H(i * 7 + lvl) * (x1 - x0 - 8), rr = 4 + H(i * 3) * 6; c.fillStyle = `rgba(${90 + H(i) * 40 | 0},${170 + H(i * 5) * 50 | 0},${90 + H(i * 9) * 30 | 0},${0.55 + 0.25 * N})`; c.beginPath(); c.arc(x, -wall, rr, Math.PI, 0); c.fill(); }
  if (N > 0.15) glow(c, m, -wall - r * 0.4, w, [190, 255, 170], 0.18 * N);
  c.restore();
  c.strokeStyle = `rgba(255,255,255,${0.45 * (1 - N * 0.7)})`; c.lineWidth = 0.5;
  for (let f = -0.84; f <= 0.85; f += 0.12) { const x = m + f * w; c.beginPath(); c.moveTo(x, -wall); c.lineTo(x, -wall - r * Math.sqrt(1 - f * f)); c.stroke(); }
  c.beginPath(); c.ellipse(m, -wall, w * 0.7, r * 0.7, 0, Math.PI, 0); c.stroke();
  c.strokeStyle = rgb(dim([226, 226, 222], N)); c.lineWidth = 1.1; c.beginPath(); c.ellipse(m, -wall, w, r, 0, Math.PI, 0); c.stroke();
}
// the Beacon: a narrow tower rising out of the hall, tapering, with a lit band near its top
function tower(c, x0, x1, h, N, seed) {
  const m = (x0 + x1) / 2, w = x1 - x0, bw = w * 0.86, tw = w * 0.56;
  poly(c, [[m - bw / 2, 0], [m + bw / 2, 0], [m + tw / 2, -h], [m - tw / 2, -h]], lin(c, m - bw / 2, 0, m + bw / 2, 0, [[0, rgb(dim([236, 230, 218], N))], [1, rgb(dim([168, 160, 146], N))]]));
  for (let y = -12, r = 0; y > -h + 10; y -= 9, r++) { const f = -y / h, half = (bw + (tw - bw) * f) / 2 - 3; for (let x = m - half + 1, i = 0; x < m + half - 3; x += 5, i++) lit(c, x, y, 2.6, 3, N, seed * 13 + r * 5 + i); }
  box(c, m - tw / 2 - 1, -h - 1.4, tw + 2, 1.4, rgb(dim([140, 138, 132], N)));
  box(c, m - tw / 2, -h + 3, tw, 2.2, N > 0.2 ? 'rgba(130,215,255,0.9)' : rgb(dim([110, 170, 200], N)));
  box(c, m - bw / 2, -5, bw, 5, rgb(dim(mix(PEARL, [150, 140, 124], 0.4), N))); box(c, m - bw / 2, -6, bw, 1, '#f06a2c');
}
// a wing's features, by building: drawn over the block, standing on its roof (y = -h) or at its foot
const FEAT = {
  mine(c, x0, x1, h, lvl, N, t) {            // Glassworks: furnace stacks glowing at the throat, a sand hopper
    const n = Math.min(4, 1 + Math.ceil(lvl / 3));
    for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / n, sh = 12 + lvl * 1.2;
      box(c, x - 2.2, -h - sh, 4.4, sh, rgb(dim([170, 164, 156], N))); box(c, x - 2.6, -h - sh, 5.2, 1.4, rgb(dim([110, 106, 100], N)));
      glow(c, x, -h - sh, 6, [255, 150, 70], 0.25 + 0.2 * N);
      for (let q = 0; q < 2; q++) { const ph = (t * 0.25 + q / 2 + i * 0.3) % 1; c.fillStyle = `rgba(230,226,220,${0.25 * (1 - ph)})`; c.beginPath(); c.arc(x + ph * 4, -h - sh - 3 - ph * 12, 2 + ph * 4, 0, TAU); c.fill(); } }
    poly(c, [[x1 - 10, -h], [x1 - 2, -h], [x1 - 4, -h - 9], [x1 - 8, -h - 9]], rgb(dim([196, 170, 120], N)));
  },
  fuel(c, x0, x1, h, lvl, N) {               // Cisterns: tall tanks in a row on the roof, piped together
    const n = Math.min(6, 2 + Math.floor(lvl / 2)), tw = Math.min(8, (x1 - x0 - 6) / n - 1.5);
    for (let i = 0; i < n; i++) { const x = x0 + 4 + i * (tw + 1.5) + tw / 2, th = 10 + lvl * 1.1 + (i % 2) * 2;
      box(c, x - tw / 2, -h - th, tw, th, lin(c, x - tw / 2, 0, x + tw / 2, 0, [[0, rgb(dim([240, 236, 226], N))], [1, rgb(dim([150, 146, 138], N))]]));
      c.fillStyle = rgb(dim([214, 210, 202], N)); c.beginPath(); c.ellipse(x, -h - th, tw / 2, 1.4, 0, 0, TAU); c.fill(); box(c, x - tw / 2, -h - th * 0.4, tw, 1.2, '#f06a2c'); }
    line(c, [[x0 + 4, -h - 3], [x1 - 4, -h - 3]], rgb(dim([120, 118, 112], N)), 0.8);
  },
  solar(c, x0, x1, h, lvl, N, t) {           // Hearth: a field of tilted sun mirrors on the roof round a glowing receiver
    const n = Math.min(8, 3 + Math.floor(lvl / 2));
    for (let i = 0; i < n; i++) { const x = x0 + 4 + (x1 - x0 - 8) * (i + 0.5) / n; if (Math.abs(x - (x0 + x1) / 2) < 4) continue; line(c, [[x, -h], [x, -h - 3]], rgb(dim([120, 118, 112], N)), 0.7);
      poly(c, [[x - 3.4, -h - 3.6], [x + 3.4, -h - 5.2], [x + 3.4, -h - 3.8], [x - 3.4, -h - 2.2]], rgb(dim([170, 196, 214], N))); }
    const cx = (x0 + x1) / 2, th = 16 + lvl * 1.4; box(c, cx - 1.2, -h - th, 2.4, th, rgb(dim([180, 176, 168], N)));
    c.fillStyle = rgb(mix([255, 240, 210], [255, 160, 80], 0.3)); c.beginPath(); c.arc(cx, -h - th - 1.5, 2.6, 0, TAU); c.fill(); glow(c, cx, -h - th - 1.5, 12, [255, 220, 160], 0.35);
  },
  wind(c, x0, x1, h, lvl, N) {               // Grow Dome: small glass houses on the roof, green inside
    const n = Math.min(4, 1 + Math.floor(lvl / 2.5)), r = Math.min(10, (x1 - x0 - 4) / n / 2 - 1);
    for (let i = 0; i < n; i++) { const x = x0 + 2 + r + 1 + i * (2 * r + 2);
      c.fillStyle = lin(c, x - r, -h - r, x + r, -h, [[0, rgb(dim([190, 226, 214], N))], [1, rgb(dim([110, 150, 150], N))]]); c.beginPath(); c.arc(x, -h, r, Math.PI, 0); c.fill();
      c.fillStyle = `rgba(120,200,110,${0.45 + 0.3 * N})`; c.beginPath(); c.ellipse(x, -h, r * 0.8, r * 0.45, 0, Math.PI, 0); c.fill();
      c.strokeStyle = `rgba(255,255,255,${0.4 * (1 - N * 0.75)})`; c.lineWidth = 0.5; for (const f of [0.4, 0.75]) { c.beginPath(); c.arc(x, -h, r * f, Math.PI, 0); c.stroke(); } c.beginPath(); c.arc(x, -h, r, Math.PI, 0); c.stroke(); }
  },
  track(c, x0, x1, h, lvl, N, t) {           // Beacon: a lattice mast with a dish and a light at the top
    const x = x0 + (x1 - x0) * 0.6, mh = 24 + lvl * 3;
    for (const s of [-1, 1]) line(c, [[x + s * 3, -h], [x + s * 0.8, -h - mh]], rgb(dim([160, 160, 156], N)), 0.9);
    for (let y = 1; y < 7; y++) line(c, [[x - 3 * (1 - y * 0.12), -h - mh * y / 7], [x + 3 * (1 - y * 0.12), -h - mh * (y - 0.6) / 7]], rgb(dim([160, 160, 156], N)), 0.5);
    blink(c, x, -h - mh - 1, t, N);
    c.save(); c.translate(x0 + (x1 - x0) * 0.28, -h - 4); c.rotate(-0.6); c.fillStyle = rgb(dim([236, 236, 232], N)); c.beginPath(); c.ellipse(0, 0, 6, 2, 0, 0, TAU); c.fill(); c.restore();
    line(c, [[x0 + (x1 - x0) * 0.28, -h], [x0 + (x1 - x0) * 0.28, -h - 4]], rgb(dim([150, 150, 146], N)), 0.8);
  },
  store() {},
  salvage(c, x0, x1, h, lvl, N, t) {         // Workshop: a roll-up bay door at its foot and a jib crane on the roof
    const dx = (x0 + x1) / 2, dw = Math.min(22, (x1 - x0) * 0.45), dh = Math.min(h - 6, 16);
    box(c, dx - dw / 2, -dh, dw, dh, N > 0.2 ? lin(c, 0, -dh, 0, 0, [[0, rgb(WARM, 0.5 * N)], [1, rgb([120, 84, 50], 0.9)]]) : rgb(dim([86, 88, 92], N)));
    for (let y = -dh + 2; y < 0; y += 2) box(c, dx - dw / 2, y, dw, 0.4, 'rgba(0,0,0,0.18)');
    const cx = x0 + 6, ch = 14 + lvl; line(c, [[cx, -h], [cx, -h - ch]], rgb(dim([214, 170, 70], N)), 1.6);
    const sw = Math.sin(t * 0.3) * 0.2; line(c, [[cx, -h - ch], [cx + Math.cos(sw) * 22, -h - ch + Math.sin(sw) * 3]], rgb(dim([214, 170, 70], N)), 1.2);
    line(c, [[cx + Math.cos(sw) * 20, -h - ch + Math.sin(sw) * 3], [cx + Math.cos(sw) * 20, -h - 4]], rgb(dim([80, 80, 80], N)), 0.4);
  },
  hangar(c, x0, x1, h, lvl, N, t) {          // Sled Yard: the tall slot door, a stage inside in its cradle, a gantry over the roof
    const dx = (x0 + x1) / 2, dw = Math.min(16, (x1 - x0) * 0.32), dh = h - 8;
    box(c, dx - dw / 2 - 1.2, -dh - 1.2, dw + 2.4, dh + 1.2, rgb(dim([120, 116, 108], N)));
    box(c, dx - dw / 2, -dh, dw, dh, N > 0.2 ? lin(c, 0, -dh, 0, 0, [[0, rgb(WARM, 0.45 * N)], [1, rgb([120, 84, 50], 0.95)]]) : lin(c, 0, -dh, 0, 0, [[0, rgb(dim([42, 44, 48], N))], [1, rgb(dim([70, 72, 76], N))]]));
    box(c, dx - dw * 0.4, -dh * 0.32, dw * 0.8, dh * 0.1, rgb(dim([232, 230, 224], N))); box(c, dx - dw * 0.4, -dh * 0.32 + dh * 0.05, dw * 0.8, 0.8, '#f06a2c');
    box(c, dx - dw / 2 - 1.2, -dh - 3, dw + 2.4, 1.6, rgb(dim([228, 172, 70], N)));
  },
  obs(c, x0, x1, h, lvl, N, t) {             // Mirror Array: dishes on the roof, the big one in the middle
    const dish = (x, r, a) => { line(c, [[x, -h], [x, -h - r * 0.9]], rgb(dim([150, 150, 146], N)), 1); c.save(); c.translate(x, -h - r * 0.9); c.rotate(a + Math.sin(t * 0.05 + x) * 0.06);
      c.fillStyle = rgb(dim([244, 242, 236], N)); c.beginPath(); c.ellipse(0, 0, r, r * 0.33, 0, 0, TAU); c.fill(); c.fillStyle = rgb(dim([186, 204, 216], N)); c.beginPath(); c.ellipse(0, -r * 0.04, r * 0.82, r * 0.24, 0, 0, TAU); c.fill();
      for (const s of [-1, 0, 1]) line(c, [[s * r * 0.7, -r * (s ? 0.06 : 0.22)], [0, -r * 0.7]], rgb(dim([96, 100, 108], N)), 0.4); c.restore(); };
    const m = (x0 + x1) / 2; dish(m, 9 + lvl * 0.8, -0.45); if (lvl >= 3) dish(x0 + 7, 5, -0.6); if (lvl >= 6) dish(x1 - 7, 5.5, -0.35);
  },
  complex(c, x0, x1, h, lvl, N) {            // Roundhouse: a row of bay doors along its foot, one per lifter
    const n = Math.min(6, 2 + Math.floor(lvl / 2)), bw = (x1 - x0 - 4) / n;
    for (let i = 0; i < n; i++) { const x = x0 + 2 + i * bw; box(c, x + 1, -Math.min(14, h - 4), bw - 2, Math.min(14, h - 4), N > 0.2 ? rgb(WARM, 0.35 + 0.4 * N) : rgb(dim([70, 72, 76], N))); box(c, x + 1, -Math.min(14, h - 4) - 1, bw - 2, 1, '#e8b04a'); }
  },
  pad(c, x0, x1, h, lvl, N) {                // Rail Gate: the sled door at its outer end (the track leaves from it), charging drums on the roof
    const n = Math.min(5, 1 + Math.floor(lvl / 2));
    for (let i = 0; i < n; i++) { const x = x0 + 24 + i * 9; box(c, x - 3, -h - 12, 6, 12, lin(c, x - 3, 0, x + 3, 0, [[0, rgb(dim([234, 230, 222], N))], [1, rgb(dim([140, 136, 130], N))]])); box(c, x - 3, -h - 7, 6, 1.2, N > 0.2 ? 'rgba(130,215,255,0.85)' : rgb(dim([90, 150, 180], N))); }
    box(c, x0 + 2, -16, 14, 16, N > 0.2 ? rgb(WARM, 0.5 + 0.4 * N) : rgb(dim([62, 64, 68], N))); box(c, x0 + 1, -17, 16, 1.4, '#e8b04a');
  },
};
export const hasFeature = b => !!FEAT[b];
export function wing(c, b, lvl, x0, x1, h, side, N, t, seed) {
  if (b === 'wind') return greenVault(c, x0, x1, h, lvl, N);
  if (b === 'hangar') { wingBlock(c, x0, x1, h * 0.62, N, side, seed); barrel(c, x0 + 2, x1 - 2, h * 0.62, h * 0.38, N); FEAT.hangar(c, x0, x1, h, Math.max(1, lvl), N, t); return; }
  if (b === 'solar') { wingBlock(c, x0, x1, h, N, side, seed, true); saw(c, x0, x1, h, N); FEAT.solar(c, x0, x1, h + 9, Math.max(1, lvl), N, t); return; }
  if (b === 'track') { tower(c, x0, x1, h, N, seed); FEAT.track(c, x0, x1, h + 6.2, Math.max(1, lvl), N, t); return; }
  wingBlock(c, x0, x1, h, N, side, seed);
  (FEAT[b] || (() => {}))(c, x0, x1, h + 6.2, Math.max(1, lvl), N, t);
}
// an unbuilt plot along the hall: a foundation slab and the start of the frame
export function footing(c, x0, x1, N) {
  box(c, x0, -4, x1 - x0, 4, rgb(dim([170, 160, 144], N)));
  c.strokeStyle = rgb(dim([200, 196, 188], N), 0.6); c.setLineDash([2, 3]); c.lineWidth = 0.7; c.strokeRect(x0 + 2, -24, x1 - x0 - 4, 20); c.setLineDash([]);
  for (const x of [x0 + 2, x1 - 2]) line(c, [[x, -4], [x, -24]], rgb(dim([160, 160, 156], N)), 1);
}
// the plinth all of it stands on, with the gallery that runs the whole length (what makes it one building)
export function plinth(c, x0, x1, N) {
  box(c, x0, -7, x1 - x0, 7, lin(c, 0, -7, 0, 0, [[0, rgb(dim([214, 206, 192], N))], [1, rgb(dim([150, 140, 124], N))]]));
  for (let x = x0 + 3, i = 0; x < x1 - 3; x += 5, i++) lit(c, x, -5.4, 3, 2, N, i + 900);
  box(c, x0, -7.6, x1 - x0, 0.8, rgb(dim([120, 116, 108], N)));
  box(c, x0 - 4, -0.8, x1 - x0 + 8, 0.8, rgb(dim(SAND, N)));
}

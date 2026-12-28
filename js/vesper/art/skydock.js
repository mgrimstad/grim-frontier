// Skydock (Vesper's Station Alpha): a geodesic sphere, armoured below the equator and glazed above, with the station's
// hangar inside the glass (Mike's pick from the sketches, 28 Dec 2026: "C2 d"). A ship sits in its cradles on the hangar
// floor, three tiers of galleries ring the back of the dome and look down on it, a gantry crane runs under the glass and
// a robot arm works the ship; outside, pods sit in the armour under the lit collar, radiator fins fan from the shell, two
// side pods hang at the flanks and an arm crawls over the plating. The station's own modules run off one end, its solar
// arrays off the other, and habitats hang beneath (render.js lays those out).
//
// Everything is drawn about (0,0) in px with the sphere's radius R. The still parts are painted once into a cached
// bitmap per size step, growth stage and night step; the moving parts are drawn live over it each frame.
const TAU = Math.PI * 2, V = Math.PI / 2;
const H = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

// ---- the icosphere (3 subdivisions: 1280 faces), in the sphere's own frame
const ICO = (() => {
  const t = (1 + Math.sqrt(5)) / 2;
  let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(p => { const l = Math.hypot(...p); return p.map(c => c / l); });
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let it = 0; it < 3; it++) {
    const nf = [], cache = {};
    const mid = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (cache[k] != null) return cache[k]; const p = v[a].map((c, i) => (c + v[b][i]) / 2), l = Math.hypot(...p); v.push(p.map(c => c / l)); return cache[k] = v.length - 1; };
    for (const [a, b, c] of f) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
    f = nf;
  }
  // turned a little about the vertical, so no seam faces the viewer square-on
  const ry = 0.4, cY = Math.cos(ry), sY = Math.sin(ry);
  const P = v.map(([x, y, z]) => [x * cY + z * sY, y, -x * sY + z * cY]);
  const faces = f.map((ix, i) => {
    const p = ix.map(j => P[j]), by = (v[ix[0]][1] + v[ix[1]][1] + v[ix[2]][1]) / 3, z = (p[0][2] + p[1][2] + p[2][2]) / 3;
    const u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], w = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const nl = Math.hypot(...n); n = n.map(c => c / nl);
    const c = [(p[0][0] + p[1][0] + p[2][0]) / 3, (p[0][1] + p[1][1] + p[2][1]) / 3, z]; if (n[0] * c[0] + n[1] * c[1] + n[2] * c[2] < 0) n = n.map(q => -q);
    return { p, by, z, n, h: H(i * 1.37 + 0.5) };
  });
  return faces.sort((a, b) => a.z - b.z);
})();
const SHIELD = -0.05;                  // the armour covers everything below this (in the sphere's frame)
const LIGHT = [0.5, 0.6, 0.62];

// ---- small helpers, all in px
function cylH(c, x0, y, L, r, col, nc) {       // a module along x, centre line y, radius r
  const g = c.createLinearGradient(0, y - r, 0, y + r), f = k => nc(col.map(v => v * k));
  g.addColorStop(0, f(0.72)); g.addColorStop(0.18, f(1.04)); g.addColorStop(0.45, f(0.95)); g.addColorStop(0.85, f(0.55)); g.addColorStop(1, f(0.4));
  c.fillStyle = g; c.beginPath(); c.roundRect(x0, y - r, L, 2 * r, Math.min(r * 0.5, 3)); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.14)'; c.lineWidth = Math.max(0.4, r * 0.05); const n = Math.max(2, Math.round(L / (r * 1.4)));
  c.beginPath(); for (let i = 1; i < n; i++) { const x = x0 + i * L / n; c.moveTo(x, y - r + 1); c.lineTo(x, y + r - 1); } c.stroke();
  c.fillStyle = 'rgba(50,52,58,0.85)'; c.fillRect(x0 - 0.5, y - r * 0.92, Math.max(1, r * 0.12), r * 1.84); c.fillRect(x0 + L - Math.max(1, r * 0.12) + 0.5, y - r * 0.92, Math.max(1, r * 0.12), r * 1.84);
}
function win(c, x, y, w, h, lit) {
  c.fillStyle = '#2b2e34'; c.beginPath(); c.roundRect(x - 0.6, y - 0.6, w + 1.2, h + 1.2, Math.min(w, h) * 0.3); c.fill();
  if (lit > 0.5) { c.fillStyle = 'rgba(255,214,150,0.95)'; c.beginPath(); c.roundRect(x, y, w, h, Math.min(w, h) * 0.25); c.fill(); return; }
  const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#9fd2ff'); g.addColorStop(0.35, '#1b3550'); g.addColorStop(1, '#0b1522');
  c.fillStyle = g; c.beginPath(); c.roundRect(x, y, w, h, Math.min(w, h) * 0.25); c.fill();
}
function lamp(c, x, y, col, r) { c.fillStyle = col; c.fillRect(x - r * 0.4, y - r * 0.4, r * 0.8, r * 0.8); const g = c.createRadialGradient(x, y, 0, x, y, r * 3); g.addColorStop(0, col.replace(')', ',0.55)').replace('rgb', 'rgba')); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); }
function glow(c, x, y, r, col) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
function ball(c, x, y, r, nc) { const g = c.createRadialGradient(x + r * 0.3, y - r * 0.4, r * 0.1, x, y, r); g.addColorStop(0, nc([246, 243, 236])); g.addColorStop(1, nc([138, 135, 128])); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
function radiator(c, x, y, w, h, nc) { c.fillStyle = nc([233, 230, 223]); c.fillRect(x, y, w, h); c.strokeStyle = 'rgba(0,0,0,0.16)'; c.lineWidth = Math.max(0.4, w * 0.02); c.beginPath(); for (let i = 1; i < w / Math.max(2, h * 0.3); i++) { const xx = x + i * Math.max(2, h * 0.3); c.moveTo(xx, y); c.lineTo(xx, y + h); } c.stroke(); }
const halfW = (R, y, m = 0.94) => Math.sqrt(Math.max(0, 1 - (y / R) ** 2)) * R * m;

// ---- the hangar inside the glass (still parts). y = 0 is the equator; up is negative
function deckRow(c, R, y, h, seed, lit) {
  const w = halfW(R, y), x0 = -w, x1 = w;
  c.fillStyle = '#cfcac0'; c.fillRect(x0, y, x1 - x0, R * 0.014); c.fillStyle = '#5f5b55'; c.fillRect(x0, y + R * 0.014, x1 - x0, R * 0.012);
  let x = x0 + R * 0.02, i = 0;
  while (x < x1 - R * 0.05) {
    const rw = R * (0.05 + H(seed + i) * 0.08); if (x + rw > x1 - R * 0.02) break;
    c.fillStyle = ['#2f3a48', '#35404e', '#3b3a44'][Math.floor(H(seed + i * 3) * 3)]; c.fillRect(x, y - h, rw - R * 0.008, h);
    const r = H(seed + i * 7);
    if (r < 0.66 || lit) { c.fillStyle = r < 0.8 || lit ? 'rgba(255,214,150,0.92)' : 'rgba(150,215,255,0.85)'; c.fillRect(x + R * 0.008, y - h + R * 0.008, rw - R * 0.024, h * 0.45); }
    else if (r < 0.82) { c.fillStyle = 'rgba(150,215,255,0.85)'; c.fillRect(x + R * 0.008, y - h + R * 0.008, rw - R * 0.024, h * 0.45); }
    c.fillStyle = '#8fa0b3'; c.fillRect(x, y - h, rw - R * 0.008, Math.max(0.5, R * 0.004));
    c.fillStyle = '#1d232b'; c.fillRect(x + R * 0.004, y - h * 0.35, rw - R * 0.016, h * 0.35);
    x += rw; i++;
  }
  c.strokeStyle = 'rgba(235,235,235,0.7)'; c.lineWidth = Math.max(0.4, R * 0.003); c.beginPath(); c.moveTo(x0, y - R * 0.018); c.lineTo(x1, y - R * 0.018);
  for (let xx = x0; xx < x1; xx += R * 0.03) { c.moveTo(xx, y - R * 0.018); c.lineTo(xx, y); } c.stroke();
}
function ship(c, x, y, L, nc) {
  const h = L * 0.17, g = c.createLinearGradient(0, y - h, 0, y + h);
  g.addColorStop(0, nc([244, 241, 234])); g.addColorStop(0.6, nc([200, 196, 188])); g.addColorStop(1, nc([125, 122, 116]));
  c.save(); c.translate(x, y); c.fillStyle = g;
  c.beginPath(); c.moveTo(-L / 2, -h * 0.8); c.lineTo(L * 0.25, -h * 0.8); c.quadraticCurveTo(L * 0.48, -h * 0.6, L * 0.52, 0); c.quadraticCurveTo(L * 0.48, h * 0.6, L * 0.25, h * 0.8); c.lineTo(-L / 2, h * 0.8); c.fill();
  c.fillStyle = '#2b3038'; c.fillRect(-L / 2 - L * 0.05, -h * 0.6, L * 0.05, h * 1.2);
  c.fillStyle = '#3a3f47'; c.beginPath(); c.moveTo(-L * 0.3, -h * 0.8); c.lineTo(-L * 0.42, -h * 1.6); c.lineTo(-L * 0.2, -h * 0.8); c.fill();
  for (let k = 0; k < 5; k++) { c.fillStyle = '#16202c'; c.fillRect(L * 0.05 + k * L * 0.045, -h * 0.35, L * 0.03, h * 0.3); }
  c.fillStyle = '#2b4a66'; c.beginPath(); c.moveTo(L * 0.38, -h * 0.55); c.lineTo(L * 0.47, -h * 0.2); c.lineTo(L * 0.36, -h * 0.2); c.fill();
  c.fillStyle = '#f06a2c'; c.fillRect(-L * 0.12, -h * 0.8, Math.max(1, L * 0.012), h * 1.6);
  c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(-L / 2, h * 0.25, L * 0.75, h * 0.08);
  // panel lines, engine bells at the stern, a lit cockpit, the landing struts
  c.strokeStyle = 'rgba(0,0,0,0.16)'; c.lineWidth = Math.max(0.4, L * 0.004); c.beginPath();
  for (let k = 1; k < 6; k++) { const x = -L / 2 + k * L * 0.13; c.moveTo(x, -h * 0.8); c.lineTo(x, h * 0.8); } c.moveTo(-L / 2, -h * 0.1); c.lineTo(L * 0.3, -h * 0.1); c.stroke();
  for (const yy of [-0.42, 0, 0.42]) { c.fillStyle = '#4a4f57'; c.beginPath(); c.moveTo(-L / 2 - L * 0.05, yy * h - h * 0.14); c.lineTo(-L / 2 - L * 0.1, yy * h - h * 0.2); c.lineTo(-L / 2 - L * 0.1, yy * h + h * 0.2); c.lineTo(-L / 2 - L * 0.05, yy * h + h * 0.14); c.fill(); }
  c.fillStyle = 'rgba(255,214,150,0.85)'; c.beginPath(); c.moveTo(L * 0.39, -h * 0.5); c.lineTo(L * 0.455, -h * 0.25); c.lineTo(L * 0.385, -h * 0.25); c.fill();
  c.fillStyle = 'rgba(46,50,58,0.75)'; c.font = `700 ${Math.max(4, h * 0.32)}px 'Barlow Condensed',sans-serif`; c.textBaseline = 'middle'; c.fillText('SKD-07', -L * 0.32, h * 0.42);
  c.restore();
}
function shuttle(c, x, y, L) {
  const h = L * 0.22; c.save(); c.translate(x, y);
  const g = c.createLinearGradient(0, -h, 0, h); g.addColorStop(0, '#efebe2'); g.addColorStop(1, '#8d8a84'); c.fillStyle = g;
  c.beginPath(); c.moveTo(-L / 2, -h * 0.6); c.lineTo(L * 0.2, -h * 0.7); c.quadraticCurveTo(L * 0.5, -h * 0.4, L * 0.5, 0); c.lineTo(L * 0.3, h * 0.6); c.lineTo(-L / 2, h * 0.6); c.fill();
  c.fillStyle = '#2b4a66'; c.fillRect(L * 0.22, -h * 0.4, L * 0.14, h * 0.3); c.fillStyle = '#f06a2c'; c.fillRect(-L * 0.2, -h * 0.6, Math.max(1, L * 0.02), h * 1.2);
  c.fillStyle = '#4a4f57'; c.fillRect(-L / 2 - L * 0.06, -h * 0.3, L * 0.06, h * 0.6); c.strokeStyle = '#9a9ea6'; c.lineWidth = Math.max(0.5, L * 0.02);
  c.beginPath(); c.moveTo(-L * 0.25, h * 0.6); c.lineTo(-L * 0.3, h * 1.05); c.moveTo(L * 0.15, h * 0.6); c.lineTo(L * 0.2, h * 1.05); c.stroke(); c.restore();
}
function cradle(c, x, y, w, h) { c.strokeStyle = '#bfc2c8'; c.lineWidth = Math.max(1, w * 0.07); c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x - w / 2 + w * 0.2, y - h); c.moveTo(x + w / 2, y); c.lineTo(x + w / 2 - w * 0.2, y - h); c.stroke(); c.fillStyle = '#8f939a'; c.fillRect(x - w / 2 - w * 0.12, y - w * 0.06, w * 1.24, w * 0.1); }
function hangar(c, R, stage, night) {
  // the dark of the hall, lit from the dome
  const g = c.createRadialGradient(0, -R * 0.3, R * 0.1, 0, 0, R); g.addColorStop(0, '#33465a'); g.addColorStop(0.7, '#16212d'); g.addColorStop(1, '#0b1118');
  c.fillStyle = g; c.fillRect(-R, -R, 2 * R, R);
  // the ribbed bulkhead behind
  c.strokeStyle = 'rgba(120,140,160,0.25)'; c.lineWidth = Math.max(0.5, R * 0.004);
  c.beginPath(); for (let i = -6; i <= 6; i++) { c.moveTo(i * R * 0.14, -R * 0.03); c.lineTo(i * R * 0.11, -R * 0.9); } c.stroke();
  const y = -R * 0.03;
  // galleries: up to three tiers of rooms on both sides, as the station grows
  const tiers = stage < 0.3 ? 0 : stage < 0.55 ? 1 : stage < 0.8 ? 2 : 3;
  for (let k = 0; k < tiers; k++) {
    const yy = -R * 0.4 - k * R * 0.16, w = halfW(R, yy);
    c.save(); c.beginPath(); c.rect(-w, yy - R, w * 0.6, R + 8); c.rect(w * 0.4, yy - R, w * 0.6, R + 8); c.clip();
    deckRow(c, R, yy, R * 0.11, k * 31 + 7, night > 0.5); c.restore();
    for (const s of [-1, 1]) { const xe = s * w * 0.4; c.fillStyle = '#e9e4d9'; c.fillRect(Math.min(xe, xe + s * R * 0.03), yy - R * 0.01, R * 0.03, R * 0.02); }
  }
  // the walkway bridge across the top tier
  if (tiers >= 3) { const by = -R * 0.72, bw = halfW(R, by, 0.6); c.fillStyle = '#d9d4ca'; c.fillRect(-bw, by, 2 * bw, R * 0.014); c.strokeStyle = 'rgba(230,230,230,0.7)'; c.lineWidth = Math.max(0.4, R * 0.003); c.beginPath(); for (let x = -bw; x < bw; x += R * 0.025) { c.moveTo(x, by); c.lineTo(x, by - R * 0.02); } c.stroke(); }
  // the crane's rail along the top
  if (stage >= 0.2) { const gy = -R * 0.84, gw = halfW(R, gy, 0.85); c.fillStyle = '#c9ccd2'; c.fillRect(-gw, gy, 2 * gw, R * 0.018); c.fillStyle = '#8f939a'; for (let x = -gw; x < gw; x += R * 0.05) c.fillRect(x, gy + R * 0.018, Math.max(0.5, R * 0.004), R * 0.014); }
  // the floor: deck plates, yellow edge marks, floor lamps
  const fw = halfW(R, y, 0.97); c.fillStyle = '#57534d'; c.fillRect(-fw, y, 2 * fw, R * 0.04);
  c.fillStyle = '#d9a441'; for (let x = -fw + R * 0.05; x < fw - R * 0.05; x += R * 0.08) c.fillRect(x, y, R * 0.04, Math.max(0.8, R * 0.007));
  c.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = -fw + R * 0.1; x < fw; x += R * 0.12) c.fillRect(x, y, Math.max(0.5, R * 0.003), R * 0.04);
  // the lift tower at the back, between the galleries
  if (tiers) { const top = 0.4 + tiers * 0.16; const lg = c.createLinearGradient(-R * 0.035, 0, R * 0.035, 0); lg.addColorStop(0, '#77736b'); lg.addColorStop(0.4, '#f2efe8'); lg.addColorStop(1, '#6d6a63');
    c.save(); c.globalAlpha = 0.7; c.fillStyle = lg; c.fillRect(-R * 0.035, -R * top, R * 0.07, R * (top - 0.2)); c.restore(); for (let k = 0; k < tiers * 2; k++) { c.fillStyle = 'rgba(255,214,150,0.9)'; c.fillRect(-R * 0.01, -R * top + R * 0.03 + k * R * 0.08, R * 0.02, R * 0.015); } }
  // tanks and crates along the edges
  for (const s of [-1, 1]) { const x = s * R * 0.72;
    c.fillStyle = '#c9c4ba'; c.beginPath(); c.roundRect(x - R * 0.07, y - R * 0.09, R * 0.14, R * 0.09, R * 0.03); c.fill(); c.fillStyle = '#f06a2c'; c.fillRect(x - R * 0.07, y - R * 0.05, R * 0.14, Math.max(0.8, R * 0.008));
    for (let i = 0; i < 3; i++) { c.fillStyle = i % 2 ? '#6b7280' : '#8a7a5a'; c.fillRect(x - s * R * 0.17 - R * 0.04, y - R * 0.04 * (i + 1), R * 0.07, R * 0.04); } }
  // a tug parked by the left tanks
  if (stage >= 0.45) { c.fillStyle = '#e2ddd2'; c.beginPath(); c.roundRect(-R * 0.5, y - R * 0.05, R * 0.1, R * 0.05, R * 0.015); c.fill(); c.fillStyle = '#16202c'; c.fillRect(-R * 0.46, y - R * 0.042, R * 0.03, R * 0.015); c.fillStyle = '#f06a2c'; c.fillRect(-R * 0.5, y - R * 0.02, R * 0.1, Math.max(0.6, R * 0.005)); }
  // pools of light on the deck under the floods
  for (const x of [-0.45, 0, 0.45]) { const pg = c.createRadialGradient(x * R, y, 0, x * R, y, R * 0.22); pg.addColorStop(0, 'rgba(255,236,200,0.16)'); pg.addColorStop(1, 'rgba(255,236,200,0)'); c.fillStyle = pg; c.fillRect(x * R - R * 0.22, y - R * 0.1, R * 0.44, R * 0.14); }
  // a shuttle parked on the far side of the floor
  if (stage >= 0.65) shuttle(c, -R * 0.56, y - R * 0.065, R * 0.2);
  // the ship in its cradles, fuel lines snaking to it
  if (stage >= 0.35) {
    const L = R * 0.72, nc = a => `rgb(${a.map(v => Math.round(v)).join(',')})`;
    ship(c, 0, y - R * 0.17, L, nc); cradle(c, -L * 0.22, y, R * 0.13, R * 0.09); cradle(c, L * 0.18, y, R * 0.13, R * 0.09);
    c.strokeStyle = '#e0b45a'; c.lineWidth = Math.max(0.7, R * 0.006); c.beginPath();
    for (const x of [-0.3, -0.05]) { c.moveTo(x * L, y - R * 0.1); c.quadraticCurveTo(x * L - R * 0.05, y - R * 0.01, x * L - R * 0.13, y); } c.stroke();
  } else if (stage >= 0.15) { cradle(c, -R * 0.16, y, R * 0.13, R * 0.09); cradle(c, R * 0.13, y, R * 0.13, R * 0.09); }
  // a cool haze in the top of the dome
  const hz = c.createRadialGradient(0, -R * 0.5, R * 0.1, 0, -R * 0.3, R); hz.addColorStop(0, 'rgba(200,230,255,0.06)'); hz.addColorStop(1, 'rgba(200,230,255,0)'); c.fillStyle = hz; c.fillRect(-R, -R, 2 * R, R);
}

// ---- the shell: back faces, then (after the inside) front faces: armour and glass
function facePath(c, f, R) { c.beginPath(); for (let i = 0; i < 3; i++) { const [x, y] = f.p[i]; i ? c.lineTo(x * R, -y * R) : c.moveTo(x * R, -y * R); } c.closePath(); }
function shellBack(c, R, built, nc) {
  for (const f of ICO) { if (f.n[2] >= 0) continue; facePath(c, f, R);
    const arm = f.by < SHIELD; if (arm && f.h > built) { c.strokeStyle = 'rgba(190,200,210,0.35)'; c.lineWidth = Math.max(0.3, R * 0.002); c.stroke(); continue; }
    c.fillStyle = arm ? nc([107, 103, 96]) : 'rgba(40,70,90,0.3)'; c.fill(); c.strokeStyle = 'rgba(190,210,225,0.3)'; c.lineWidth = Math.max(0.3, R * 0.002); c.stroke(); }
}
function shellFront(c, R, built, glaze, nc, night) {
  for (const f of ICO) {
    if (f.n[2] < 0) continue;
    const d = Math.max(0, f.n[0] * LIGHT[0] + f.n[1] * LIGHT[1] + f.n[2] * LIGHT[2]); facePath(c, f, R);
    if (f.by < SHIELD) {
      if (f.h > built) { c.strokeStyle = 'rgba(200,205,212,0.6)'; c.lineWidth = Math.max(0.4, R * 0.003); c.stroke(); continue; }       // bare frame
      const k = (0.38 + 0.62 * d) * (f.h < 0.1 ? 0.8 : f.h > 0.95 ? 1.08 : 1);
      c.fillStyle = nc([214 * k, 209 * k, 199 * k]); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.32)'; c.lineWidth = Math.max(0.4, R * 0.003); c.stroke();
      continue;
    }
    if (f.h > glaze) { c.strokeStyle = 'rgba(210,215,222,0.7)'; c.lineWidth = Math.max(0.4, R * 0.003); c.stroke(); continue; }      // not glazed yet
    c.fillStyle = `rgba(${150 + 90 * d | 0},${200 + 50 * d | 0},${230 + 25 * d | 0},${(0.04 + 0.16 * d ** 3) * (1 - night * 0.6)})`; c.fill();
    if (d > 0.93 && night < 0.5) { c.fillStyle = `rgba(255,255,255,${(d - 0.93) * 5})`; c.fill(); }
    c.strokeStyle = `rgba(${215 + 30 * d | 0},${225 + 25 * d | 0},${235 + 20 * d | 0},${0.55 - night * 0.25})`; c.lineWidth = Math.max(0.35, R * 0.0026); c.stroke();
  }
}
// the collar where glass meets armour: a lit band round the equator, with the station's name stencilled on it
function armourDetail(c, R, nc, night) {
  // hatches and vent grilles set into the plating, a few service numbers
  for (const [x, y, w] of [[-0.42, 0.55, 0.07], [0.3, 0.62, 0.06], [-0.1, 0.8, 0.05], [0.55, 0.35, 0.05], [-0.62, 0.3, 0.05]]) {
    c.fillStyle = nc([150, 146, 138]); c.beginPath(); c.roundRect((x - w / 2) * R, (y - w * 0.35) * R, w * R, w * 0.7 * R, w * 0.2 * R); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = Math.max(0.4, R * 0.003); c.stroke(); c.fillStyle = nc([90, 92, 98]); c.fillRect((x - w * 0.3) * R, (y - w * 0.05) * R, w * 0.6 * R, Math.max(0.6, w * 0.08 * R));
  }
  c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = Math.max(0.4, R * 0.003);
  for (const [x, y] of [[0.05, 0.45], [-0.3, 0.72], [0.4, 0.78]]) { c.beginPath(); for (let k = 0; k < 5; k++) { c.moveTo((x - 0.04) * R, (y + k * 0.012) * R); c.lineTo((x + 0.04) * R, (y + k * 0.012) * R); } c.stroke(); }
  if (R > 50) { c.fillStyle = night > 0.5 ? 'rgba(40,44,50,0.6)' : 'rgba(60,64,72,0.55)'; c.font = `700 ${Math.round(R * 0.035)}px 'Barlow Condensed',sans-serif`; c.textAlign = 'center'; c.fillText('A-12', -0.42 * R, 0.66 * R); c.fillText('B-04', 0.3 * R, 0.72 * R); }
}
function flanges(c, R, nc) {      // the docking flanges where the spine and the solar boom meet the sphere
  for (const s of [-1, 1]) { const x = s * R * 0.985; c.fillStyle = nc([92, 96, 104]); c.fillRect(x - R * 0.02, -R * 0.09, R * 0.04, R * 0.18); c.fillStyle = nc([210, 206, 198]); c.fillRect(x - R * 0.008, -R * 0.075, R * 0.016, R * 0.15); c.fillStyle = '#f06a2c'; c.fillRect(x - R * 0.02, -R * 0.09, R * 0.04, Math.max(0.6, R * 0.01)); }
}
function crown(c, R, nc) {        // the glazing's crown ring at the very top, flush with the glass
  c.strokeStyle = nc([214, 216, 220]); c.lineWidth = Math.max(1, R * 0.012); c.beginPath(); c.ellipse(0, -R * 0.985, R * 0.12, R * 0.02, 0, 0, TAU); c.stroke();
}
function collar(c, R, nc, night) {
  const th = R * 0.075, g = c.createLinearGradient(0, -th, 0, th);
  g.addColorStop(0, nc([238, 234, 225])); g.addColorStop(0.5, nc([169, 164, 155])); g.addColorStop(1, nc([106, 102, 95]));
  c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, R * 1.03, th * 1.8, 0, 0, Math.PI); c.ellipse(0, -th, R * 1.03, th * 1.8, 0, Math.PI, 0, true); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = Math.max(0.5, R * 0.004); c.beginPath(); c.ellipse(0, -th * 0.15, R * 1.03, th * 1.8, 0, 0.05, Math.PI - 0.05); c.stroke();
  if (R > 60) { c.save(); c.font = `700 ${Math.round(th * 0.7)}px 'Barlow Condensed',sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = night > 0.5 ? 'rgba(60,64,72,0.7)' : 'rgba(46,50,58,0.75)';
    const txt = 'S K Y D O C K'; c.fillText(txt, 0, th * 1.15); c.restore(); }
}
// pods sunk into the armour just under the collar: up to seven, each on a short docking collar
function podSpots(n) { const out = []; for (let i = 0; i < n; i++) { const a = 0.32 + (n === 1 ? 0.5 : i / (n - 1)) * (Math.PI - 0.64); out.push({ a, x: Math.cos(a) * 0.9, y: 0.2 + Math.sin(a) * 0.08, s: 0.55 + 0.45 * Math.sin(a) }); } return out; }
function pods(c, R, n, nc, night) {
  for (const [i, p] of podSpots(n).entries()) {
    const x = p.x * R, y = p.y * R, s = p.s * R * 0.0045;
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(0, 10, 20, 4, 0, 0, TAU); c.fill();
    c.fillStyle = nc([109, 112, 120]); c.fillRect(-6, 4, 12, 8);
    cylH(c, -18, 0, 36, 10, [236, 233, 226], nc); c.fillStyle = '#f06a2c'; c.fillRect(i % 2 ? -8 : 7, -10, 1.6, 20);
    for (let k = 0; k < 3; k++) win(c, -11 + k * 8, -3.5, 5, 6, night > 0.4 && (k + i) % 3 ? 1 : 0);
    c.restore();
  }
}
function fins(c, R, nc) {
  for (const [a, l] of [[0.5, 0.42], [0.85, 0.5], [2.29, 0.5], [2.64, 0.42]]) {
    c.save(); c.translate(Math.cos(a) * R * 0.99, Math.sin(a) * R * 0.99); c.rotate(a);
    c.fillStyle = nc([143, 147, 154]); c.fillRect(0, -R * 0.01, R * 0.08, R * 0.02); ball(c, R * 0.08, 0, R * 0.016, nc);
    for (let k = 0; k < 3; k++) radiator(c, R * 0.1 + k * R * l / 3, -R * 0.035, R * l / 3 - R * 0.01, R * 0.07, nc);
    c.restore();
  }
}
function sidePods(c, R, nc, night) {
  for (const s of [-1, 1]) { c.save(); c.translate(s * R * 0.6, R * 0.74); c.rotate(s * 0.62);
    c.fillStyle = nc([109, 112, 120]); c.fillRect(-R * 0.03, -R * 0.08, R * 0.06, R * 0.04); cylH(c, -R * 0.11, 0, R * 0.22, R * 0.065, [236, 233, 226], nc);
    win(c, -R * 0.03, -R * 0.025, R * 0.05, R * 0.05, night > 0.4 ? 1 : 0); c.restore(); }
}

// ---- the cache of still parts
const CACHE = new Map();
function still(R, stage, night) {
  const rb = Math.max(8, Math.round(Math.pow(1.12, Math.round(Math.log(R) / Math.log(1.12))))), sb = Math.round(stage * 20) / 20, nb = Math.round(night * 4) / 4;
  const key = rb + '|' + sb + '|' + nb; let e = CACHE.get(key);
  if (e) { e.used = performance.now(); return e; }
  const dpr = Math.min(2, (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1)), S = Math.min(2400, Math.ceil(rb * 2.9 * dpr)), cv = document.createElement('canvas');
  cv.width = cv.height = S; const c = cv.getContext('2d'), sc = S / (rb * 2.9); c.setTransform(sc, 0, 0, sc, S / 2, S / 2);
  const NA = [20, 28, 46], nf = nb * 0.85, nc = (col, a = 1) => `rgba(${col.map((x, j) => Math.round(Math.max(0, Math.min(255, x)) + (NA[j] - Math.max(0, Math.min(255, x))) * nf)).join(',')},${a})`;
  const built = Math.min(1, 0.25 + sb * 1.6), glaze = Math.max(0, Math.min(1, (sb - 0.08) / 0.5)), R0 = rb;
  if (sb >= 0.5) fins(c, R0, nc);
  shellBack(c, R0, built, nc);
  if (sb >= 0.12) { c.save(); c.beginPath(); c.arc(0, 0, R0 * 0.99, Math.PI, TAU); c.closePath(); c.clip(); hangar(c, R0, sb, nb); c.restore(); }      // (a bare frame has nothing in it yet)
  shellFront(c, R0, built, glaze, nc, nb);
  if (built > 0.9) armourDetail(c, R0, nc, nb);
  if (glaze > 0.9) crown(c, R0, nc);
  if (sb >= 0.25) { collar(c, R0, nc, nb); flanges(c, R0, nc); }
  const nPods = Math.max(0, Math.min(7, Math.round((sb - 0.3) / 0.7 * 7)));
  if (nPods) pods(c, R0, nPods, nc, nb);
  if (sb >= 0.6) sidePods(c, R0, nc, nb);
  // the night side: the armour and pods go dark but the hangar glows out through the glass
  if (nb > 0.3) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 0, -R0 * 0.4, R0 * 1.05, `rgba(255,190,120,${0.06 * nb})`); c.restore(); }
  e = { cv, rb, S, sc: rb * 2.9 / S, used: performance.now(), nPods };
  CACHE.set(key, e);
  if (CACHE.size > 14) { let old = null; for (const [k, v] of CACHE) if (!old || v.used < old[1].used) old = [k, v]; CACHE.delete(old[0]); }
  return e;
}

// ---- the moving parts, drawn live (clipped to the glass where they are inside)
function live(c, R, stage, night, t) {
  const blink = (p, ph = 0) => ((t * p + ph) % 1) < 0.12;
  c.save(); c.beginPath(); c.arc(0, 0, R * 0.985, Math.PI, TAU); c.closePath(); c.clip();
  const y = -R * 0.03;
  // floodlights from the frame down onto the deck, breathing a little
  if (stage >= 0.3) for (const [x0, x1] of [[-0.55, -0.45], [0, 0], [0.55, 0.45]]) { const a = 0.07 + 0.02 * Math.sin(t * 0.5 + x0 * 3); const g = c.createLinearGradient(0, -R * 0.8, 0, y); g.addColorStop(0, `rgba(255,240,215,${a})`); g.addColorStop(1, 'rgba(255,240,215,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(x0 * R - R * 0.02, -R * 0.78); c.lineTo(x0 * R + R * 0.02, -R * 0.78); c.lineTo(x1 * R + R * 0.14, y); c.lineTo(x1 * R - R * 0.14, y); c.fill(); }
  // the gantry crane: its trolley runs along the rail, the hook rises and falls
  if (stage >= 0.2) { const gy = -R * 0.84, gw = halfW(R, gy, 0.85), gx = Math.sin(t * 0.21) * gw * 0.6, hk = R * (0.25 + 0.15 * Math.sin(t * 0.37));
    c.fillStyle = '#d4a24c'; c.fillRect(gx - R * 0.06, gy + R * 0.018, R * 0.12, R * 0.035);
    c.strokeStyle = '#d6d9de'; c.lineWidth = Math.max(0.5, R * 0.004); c.beginPath(); c.moveTo(gx - R * 0.015, gy + R * 0.05); c.lineTo(gx - R * 0.015, gy + hk); c.moveTo(gx + R * 0.015, gy + R * 0.05); c.lineTo(gx + R * 0.015, gy + hk); c.stroke();
    c.fillStyle = '#6b7280'; c.fillRect(gx - R * 0.04, gy + hk, R * 0.08, R * 0.04); if (blink(1.3)) lamp(c, gx, gy + R * 0.03, 'rgb(255,176,0)', R * 0.012); }
  // the cart on the top bridge
  if (stage >= 0.8) { const by = -R * 0.72, bw = halfW(R, by, 0.6), cx = -bw + (Math.sin(t * 0.3) * 0.5 + 0.5) * (2 * bw - R * 0.05); c.fillStyle = '#f06a2c'; c.fillRect(cx, by - R * 0.02, R * 0.05, R * 0.02); }
  // the robot arm on the floor, swinging to the ship's flank, welding
  if (stage >= 0.35) { const ax = R * 0.55, a1 = -1.9 + 0.35 * Math.sin(t * 0.25), a2 = 0.9 + 0.4 * Math.sin(t * 0.25 + 1);
    const j1 = [ax + Math.cos(a1) * R * 0.3, y + Math.sin(a1) * R * 0.3], j2 = [j1[0] + Math.cos(a1 + a2) * R * 0.24, j1[1] + Math.sin(a1 + a2) * R * 0.24];
    c.strokeStyle = '#efebe2'; c.lineWidth = Math.max(1.2, R * 0.02); c.lineCap = 'round'; c.beginPath(); c.moveTo(ax, y); c.lineTo(...j1); c.lineTo(...j2); c.stroke(); c.lineCap = 'butt';
    const nc = a => `rgb(${a.join(',')})`; ball(c, ax, y - R * 0.01, R * 0.025, nc); ball(c, j1[0], j1[1], R * 0.018, nc); c.fillStyle = '#f06a2c'; c.fillRect(j2[0] - R * 0.01, j2[1] - R * 0.01, R * 0.02, R * 0.02);
    if (((t * 2.7) % 1) < 0.25) { glow(c, j2[0], j2[1], R * 0.07, 'rgba(140,220,255,0.6)'); c.strokeStyle = 'rgba(255,230,160,0.9)'; c.lineWidth = Math.max(0.4, R * 0.003); c.beginPath();
      for (let i = 0; i < 6; i++) { const a = H(Math.floor(t * 9) + i) * TAU, l = R * (0.015 + H(i + Math.floor(t * 9) * 3) * 0.03); c.moveTo(j2[0], j2[1]); c.lineTo(j2[0] + Math.cos(a) * l, j2[1] + Math.sin(a) * l); } c.stroke(); } }
  // drones drifting through the hall
  const nd = stage < 0.3 ? 0 : stage < 0.7 ? 2 : 3;
  for (let i = 0; i < nd; i++) { const ph = i / 3, dx = Math.sin((t * 0.11 + ph) * TAU) * R * 0.45, dy = -R * 0.3 - Math.cos((t * 0.11 + ph) * TAU) * R * 0.12 - i * R * 0.08;
    c.fillStyle = '#e9e4d9'; c.beginPath(); c.arc(dx, dy, Math.max(1, R * 0.014), 0, TAU); c.fill(); lamp(c, dx + R * 0.015, dy, blink(0.8, ph) ? 'rgb(255,75,58)' : 'rgb(159,220,255)', Math.max(0.8, R * 0.008)); }
  // warning beacons at the floor's edges
  if (stage >= 0.15) for (const s of [-1, 1]) if (blink(0.6, s > 0 ? 0.5 : 0)) lamp(c, s * R * 0.88, y - R * 0.02, 'rgb(255,176,0)', Math.max(1, R * 0.012));
  // a light sweeping across the glass
  if (night < 0.5) { const sx = -R * 1.6 + ((t * 0.02) % 1) * R * 3.2, g = c.createLinearGradient(sx - R * 0.2, 0, sx + R * 0.2, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.06)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-R, -R, 2 * R, R); }
  c.restore();
  // outside: the collar's lamps, the pods' beacons, the arm crawling over the armour
  if (stage >= 0.25) for (let i = 0; i < 16; i++) { const a = 0.1 + i / 16 * (Math.PI - 0.2); const on = night > 0.3 || i % 2 === 0; if (on) lamp(c, Math.cos(a) * R * 1.03, -R * 0.0375 + Math.sin(a) * R * 0.135, i % 2 ? 'rgb(255,213,154)' : 'rgb(255,255,255)', Math.max(0.8, R * 0.008)); }
  const nP = Math.max(0, Math.min(7, Math.round((stage - 0.3) / 0.7 * 7)));
  for (const [i, p] of podSpots(nP).entries()) if (blink(0.35, i / 7)) lamp(c, p.x * R + p.s * R * 0.07, p.y * R - p.s * R * 0.03, 'rgb(255,75,58)', Math.max(0.8, R * 0.008));
  if (stage >= 0.45) { const a = 0.75 + 1.6 * ((Math.sin(t * 0.07) + 1) / 2), bx = Math.cos(a) * R, by = Math.sin(a) * R, o = [Math.cos(a), Math.sin(a)], tn = [-o[1], o[0]], s1 = 0.6 + 0.3 * Math.sin(t * 0.19);
    const j = [bx + o[0] * R * 0.2 * s1 + tn[0] * R * 0.1, by + o[1] * R * 0.2 * s1 + tn[1] * R * 0.1], e = [j[0] + tn[0] * R * 0.14 + o[0] * R * 0.05, j[1] + tn[1] * R * 0.14 + o[1] * R * 0.05];
    const NA = [20, 28, 46], nc = col => `rgb(${col.map((x, k) => Math.round(x + (NA[k] - x) * night * 0.85)).join(',')})`;
    c.strokeStyle = nc([239, 235, 226]); c.lineWidth = Math.max(1, R * 0.022); c.lineCap = 'round'; c.beginPath(); c.moveTo(bx, by); c.lineTo(...j); c.lineTo(...e); c.stroke(); c.lineCap = 'butt';
    ball(c, bx, by, R * 0.03, nc); ball(c, j[0], j[1], R * 0.02, nc); if (blink(0.5)) lamp(c, e[0], e[1], 'rgb(255,255,255)', Math.max(0.8, R * 0.008)); }
}

// draw Skydock's sphere centred at (0,0), radius R px. stage: 0 (a bare frame) to 1 (complete); night: 0..1
export function draw(ctx, R, stage, night, t) {
  if (!(R > 2)) return;
  const e = still(R, stage, night), s = R / e.rb;
  ctx.save(); ctx.scale(s, s); ctx.drawImage(e.cv, -e.S * e.sc / 2, -e.S * e.sc / 2, e.S * e.sc, e.S * e.sc); ctx.restore();
  ctx.save(); ctx.scale(s, s); live(ctx, e.rb, Math.round(stage * 20) / 20, night, t); ctx.restore();
}
// how far out the parts on the shell reach (fins, side pods), as a share of R: for framing
export const REACH = 1.45;

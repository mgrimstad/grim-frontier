// Vesper's surface colonies drawn from the original Vesper art (Mike's pick, 27 Dec 2026): Fornax's foundry on the lava
// plain and Umbra's great dome in the blizzard come from ranks.js; Lantern gets a crater-rim colony of its own. Each scene
// is painted once without its sky (the game draws the sky and the parent world), cached, and laid onto the colony's site
// in the flight view, over the colony's modules, which keep their taps. It grows with the colony's rank.
import * as X from './core.js';
import { fornax, umbra, setBare, world as rankWorld } from './ranks.js';
const { gdome, IN, mast, lin, rad, box, H, TAU, fbm, yard, pole, veh } = X;
const SW = 1080, SH = 620;                                  // the scene's own size (its units)
const GND = { ignis: 0.77, rubra: 0.735, selene: 0.74 };    // where its ground line is, as a share of SH
export const hasScene = w => w in GND;
export const rankOf = pop => pop >= 120 ? 4 : pop >= 40 ? 3 : pop >= 10 ? 2 : 1;

// Lantern, the moon: domes half-buried under regolith berms for shielding, tunnels between them, a mast and a pad
// Lantern's domes for a rank v: [x, radius, kind] in scene units (radius 0: not built yet)
function lanternDomes(v) {
  const pick = a => a[v - 1], all = [[300, pick([70, 80, 90, 96]), 'reactor', 1], [470, pick([96, 116, 134, 146]), 'homes', 1], [650, pick([0, 74, 88, 96]), 'grow', 2], [800, pick([0, 0, 58, 66]), 'hall', 3], [160, pick([0, 0, 0, 56]), 'park', 4]];
  return { all, shown: all.filter(d => d[1] > 0) };
}
function lantern(c, w, h, g, v) {
  const k = w / SW, z = n => n * k, pick = a => a[v - 1];
  c.fillStyle = lin(c, 0, g - 4, 0, h, [[0, '#8e8a84'], [1, '#4a4744']]); c.fillRect(0, g - 4, w, h - g + 4);
  for (let i = 0; i < 70; i++) { const x = H(i * 7) * w, y = g + 4 + H(i * 3) * (h - g - 8), r = z(3 + H(i) * 14); c.strokeStyle = 'rgba(40,38,36,.35)'; c.lineWidth = 1; c.beginPath(); c.ellipse(x, y, r, r * 0.25, 0, 0, TAU); c.stroke(); }
  const D = lanternDomes(v).all;
  const ins = (kk, vv) => kk === 'homes' ? IN.homes(vv + 1, 0.3, 2) : kk === 'grow' ? IN.grow(0.3, 2, vv + 1) : kk === 'reactor' ? IN.reactor(0.3) : kk === 'park' ? IN.park(0.3, 4) : IN.hall(0.3);
  const shown = D.filter(d => d[1] > 0);
  // tunnels first (the berms cover their ends)
  for (let i = 0; i < shown.length - 1; i++) { const a = shown[i], b = shown[i + 1]; if (Math.abs(a[0] - b[0]) > 260) continue; const x0 = z(Math.min(a[0], b[0])), x1 = z(Math.max(a[0], b[0])); box(c, x0, g - z(16), x1 - x0, z(14), lin(c, 0, g - z(16), 0, g, [[0, '#a29d96'], [1, '#6e6a64']])); for (let x = x0 + z(8); x < x1; x += z(18)) box(c, x, g - z(10), z(6), z(4), H(x) > 0.5 ? '#ffd69a' : '#3a3f45'); }
  for (const [x, R, kk] of shown) {
    gdome(c, z(x), g, z(R), { N: 0.3, f: R > 100 ? 7 : 5, seed: x, inside: ins(kk, v), annex: 0, mast: 0, solar: 0 });
    c.fillStyle = lin(c, 0, g - z(R * 0.5), 0, g, [[0, '#a09b94'], [1, '#6a6660']]);
    c.beginPath(); c.moveTo(z(x - R * 1.4), g + 2); c.quadraticCurveTo(z(x - R * 1.08), g - z(R * 0.52), z(x - R * 0.74), g - z(R * 0.47)); c.lineTo(z(x + R * 0.74), g - z(R * 0.47)); c.quadraticCurveTo(z(x + R * 1.08), g - z(R * 0.52), z(x + R * 1.4), g + 2); c.fill();
    for (let q = 0; q < 6; q++) { c.fillStyle = 'rgba(60,56,52,.35)'; c.beginPath(); c.ellipse(z(x - R + H(q + x) * R * 2), g - z(R * (0.12 + H(q * 3 + x) * 0.3)), z(4 + H(q) * 6), z(1.6), 0, 0, TAU); c.fill(); }
    box(c, z(x - 14), g - z(R * 0.47) - z(2), z(28), z(3), '#c9c5bd');
  }
  mast(c, z(90), g, z(pick([70, 90, 110, 130])), 0.3);
  if (v > 1) yard(c, z(560), g, 1, 0.3, k); yard(c, z(40), g, 0, 0.3, k * 1.1);
  for (const x of [230, 400, 560, 740].slice(0, v)) pole(c, z(x), g + 3, z(48), 0.6);
  veh(c, z(380), g + 7, 6 * k + 0.6, 'truck', 1, 1, 0.3); if (v > 2) veh(c, z(720), g + 7, 6 * k + 0.6, 'dump', -1, 1, 0.3);
}
const PAINT = { ignis: fornax, rubra: umbra, selene: lantern };

// the cached scenes, one per world: repainted when the rank or the drawing scale changes
const cache = {};
function sprite(world, v, q) {
  const key = v + '|' + q.toFixed(3); let e = cache[world];
  if (e && e.key === key) return e;
  const g = Math.round(SH * GND[world]), top = g - 330, bot = Math.min(SH, g + 70), W = Math.ceil(SW * q), Hh = Math.ceil((bot - top) * q);
  if (!e) e = cache[world] = { cv: document.createElement('canvas') };
  e.cv.width = W; e.cv.height = Hh;
  const c = e.cv.getContext('2d'); c.setTransform(q, 0, 0, q, 0, -top * q);
  try { setBare(true); PAINT[world](c, SW, SH, g, v); } catch (err) { console.warn('colony scene', world, err); } finally { setBare(false); }
  // feather the scene into the game's own ground: fade out at both ends and below
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-in';
  const gx = c.createLinearGradient(0, 0, W, 0); gx.addColorStop(0, 'rgba(0,0,0,0)'); gx.addColorStop(0.07, '#000'); gx.addColorStop(0.93, '#000'); gx.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gx; c.fillRect(0, 0, W, Hh);
  const y0 = (g - top + 20) * q, gb = c.createLinearGradient(0, 0, 0, Hh); gb.addColorStop(0, '#000'); gb.addColorStop(Math.min(0.99, y0 / Hh), '#000'); gb.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gb; c.fillRect(0, 0, W, Hh);   // (one full-size fill: destination-in clears whatever it doesn't cover)
  c.globalCompositeOperation = 'source-over';
  Object.assign(e, { key, q, g, top, W, Hh });
  return e;
}
// the scene at night: everything darkened toward the night blue except its lit windows and lamps (warm, bright pixels),
// and Fornax's lava; one copy per quarter step of darkness
function nightOf(e, world, N) {
  const n = Math.round(Math.min(1, N) * 4) / 4; if (n <= 0) return e.cv;
  e.night = e.night || {}; const key = e.key + '|' + n; if (e.night[n] && e.night[n].key === key) return e.night[n].cv;
  const cv = (e.night[n] && e.night[n].cv) || document.createElement('canvas'); cv.width = e.W; cv.height = e.Hh;
  const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(e.cv, 0, 0);
  const im = c.getImageData(0, 0, e.W, e.Hh), d = im.data, f = 1 - n * 0.82;
  for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const R = d[i], G = d[i + 1], B = d[i + 2];
    if (R > 190 && G > 120 && R - B > 70) continue;                 // a lit window, a lamp, lava: keep it
    d[i] = R * f + 14 * (1 - f); d[i + 1] = G * f + 18 * (1 - f); d[i + 2] = B * f + 30 * (1 - f); }
  c.putImageData(im, 0, 0);
  // (report r1798579818555, Mike: "the inside of the domes should be illuminated at night") Lantern's domes light up
  // from inside after dark: a warm glow under the glass above the berms, and a faint halo on the night around them
  if (world === 'selene') { const v = parseInt(e.key, 10) || 1, g = e.g;
    c.setTransform(e.q, 0, 0, e.q, 0, -e.top * e.q);
    for (const [x, R, kind] of lanternDomes(v).shown) {
      const warm = kind === 'grow' ? '255,236,190' : kind === 'reactor' ? '255,214,160' : '255,206,140', cy = g - R * 0.55;
      c.save(); c.beginPath(); c.arc(x, g, R * 0.98, Math.PI, 0); c.closePath(); c.clip(); c.beginPath(); c.rect(x - R, g - R, 2 * R, R * 0.53); c.clip();             // (above the berms only)
      const g1 = c.createRadialGradient(x, cy, 0, x, cy, R); g1.addColorStop(0, `rgba(${warm},${0.6 * n})`); g1.addColorStop(0.55, `rgba(${warm},${0.38 * n})`); g1.addColorStop(1, `rgba(${warm},${0.18 * n})`);
      c.globalCompositeOperation = 'source-atop'; c.fillStyle = g1; c.fillRect(x - R, g - R, 2 * R, R); c.restore();
      c.save(); c.globalCompositeOperation = 'destination-over'; const g2 = c.createRadialGradient(x, g - R * 0.5, R * 0.7, x, g - R * 0.5, R * 1.7);
      g2.addColorStop(0, `rgba(255,190,120,${0.16 * n})`); g2.addColorStop(1, 'rgba(255,190,120,0)'); c.fillStyle = g2; c.fillRect(x - R * 1.7, g - R * 2.2, R * 3.4, R * 2.2); c.restore();
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
  e.night[n] = { cv, key }; return cv;
}
// lay the scene onto the colony: called in the colony's frame (x along the ground in metres times k, ground at y = 0)
export function draw(ctx, world, pop, L, k, N) {
  if (!hasScene(world)) return false;
  const v = rankOf(pop), span = Math.max(150, L.right - L.left + 40), s = span / SW;      // metres per scene unit
  const m = ctx.getTransform(), dev = Math.hypot(m.a, m.b) * k * s;                         // device px per scene unit
  if (dev * SW < 4) return true;
  const q = Math.min(2.4, Math.max(0.15, Math.pow(1.4, Math.round(Math.log(dev) / Math.log(1.4)))));
  const e = sprite(world, v, q), r = k * s / e.q, img = nightOf(e, world, N);
  ctx.save();
  ctx.drawImage(img, (L.left - 20) * k, -(e.g - e.top) * k * s, e.W * r, e.Hh * r);
  ctx.restore();
  return true;
}

// ---- the city below an orbital colony (Mike's pick): Nerea's Float City at the foot of the skyhook's tether, Halcyon's
// Drift City hung under gas cells at the cloud tops. The orbital station stays in the view; the city shows in a card.
const BELOW = { aurelia: ['nerea', 'FLOAT CITY', 'on the sea, at the foot of the tether'], jovus: ['halcyon', 'DRIFT CITY', 'hung under gas cells at the cloud tops'] };
export const hasBelow = w => w in BELOW;
const cards = {};
export function card(ctx, body, pop, W, H, dpr) {
  const b = BELOW[body]; if (!b) return null;
  const v = rankOf(pop), cw = Math.round(Math.min(W * 0.6, 260)), ch = Math.round(cw * 0.56), x = 12, y = H - ch - 14, q = dpr * cw / SW;
  let e = cards[body]; const key = v + '|' + q.toFixed(3);
  if (!e || e.key !== key) {
    e = cards[body] = e || { cv: document.createElement('canvas') };
    e.cv.width = Math.ceil(SW * q); e.cv.height = Math.ceil(SW * 0.56 * q);
    const c = e.cv.getContext('2d'), dy = b[0] === 'nerea' ? 110 : 0; c.setTransform(q, 0, 0, q, 0, dy * q);
    if (dy) { c.fillStyle = '#3a4955'; c.fillRect(0, -dy, SW, dy); }
    try { rankWorld(c, b[0], SW, SW * 0.56 * (b[0] === 'nerea' ? 1.25 : 1), v); } catch (err) { console.warn('city below', err); }
    e.key = key;
  }
  ctx.save();
  ctx.fillStyle = 'rgba(8,10,14,0.85)'; ctx.beginPath(); ctx.roundRect(x - 3, y - 22, cw + 6, ch + 25, 7); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 5); ctx.clip(); ctx.drawImage(e.cv, 0, 0, e.cv.width, e.cv.height, x, y, cw, ch); ctx.restore();
  ctx.strokeStyle = 'rgba(236,231,220,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 5); ctx.stroke();
  ctx.font = "600 10px 'GF Display', sans-serif"; if ('letterSpacing' in ctx) ctx.letterSpacing = '1.4px'; ctx.fillStyle = '#f06a2c'; ctx.textAlign = 'left'; ctx.fillText(b[1], x + 4, y - 8);
  const tw = ctx.measureText(b[1]).width; ctx.font = "400 10px system-ui"; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.fillStyle = 'rgba(236,231,220,0.7)'; ctx.fillText(b[2], x + 12 + tw, y - 8);
  ctx.restore();
  return { x, y, w: cw, h: ch };
}

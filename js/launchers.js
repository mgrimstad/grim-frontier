// Grim Frontier: launcher art. Each rocket is drawn as a designed vehicle, the way real modern launchers look:
// one constant diameter from engines to fairing, clusters of engines under a heat shield, a carbon interstage that hides
// the upper-stage engines, grid fins and landing legs on reusable boosters, and a fairing the same width as the body.
// The simulation still flies the part stacks; this only decides what you see.
// Units are simulation metres (the renderer multiplies by its visual scale).
import { SYS } from './data.js';
const TAU = Math.PI * 2;
const VES = SYS === 'vesper';       // (Vesper's rockets: pearl and dusk liveries, ring fins, a skirt in place of legs, a glass band)
const mixC = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const LW = (k, v) => Math.max(0.35, v * k);

const LIVERY = {
  white:  { body: [234, 232, 226], band: [40, 42, 46], text: [40, 42, 46] },
  carbon: { body: [44, 46, 50], band: [226, 224, 218], text: [226, 224, 218] },
  steel:  { body: [176, 180, 184], band: [52, 54, 58], text: [52, 54, 58], steel: true },
  pearl:  { body: [242, 238, 228], band: [196, 156, 76], text: [70, 60, 40] },
  dusk:   { body: [78, 92, 110], band: [230, 222, 204], text: [230, 222, 204] },
};
const VES_LIVERY = { sounding: 'pearl', pathfinder: 'dusk', workhorse: 'pearl', voyager: 'pearl', colossus: 'dusk' };
// stages bottom to top. eng: the simulated engine that marks this stage; n: engines in the cluster
export const MODELS = {
  sounding:   { w: 0.6, stages: [{ eng: 'eng_hammer', h: 6.6, n: 3, kind: 'booster', fins: 'aero' }], nose: 1.6, livery: 'white' },
  pathfinder: { w: 0.7, livery: 'carbon',
                stages: [{ eng: 'eng_hammer', h: 7.6, n: 9, kind: 'booster', inter: 1.0 }, { eng: 'eng_ember', h: 1.9, n: 1, kind: 'upper' }], fairing: { h: 2.6, w: 0.78 } },
  workhorse:  { w: 1.85, livery: 'white',
                stages: [{ eng: 'eng_titan', h: 21, n: 9, kind: 'booster', inter: 3.2, reuse: true }, { eng: 'eng_wisp', h: 6.2, n: 2, kind: 'upper' }], fairing: { h: 6.8, w: 2.6 } },
  voyager:    { w: 3.2, livery: 'white',
                stages: [{ eng: 'eng_titan', h: 25, n: 7, kind: 'booster', inter: 3.6, reuse: true }, { eng: 'eng_atom', h: 9.5, n: 2, kind: 'nuclear' }], fairing: { h: 8.5, w: 3.2 } },
  colossus:   { w: 4.4, livery: 'steel',
                stages: [{ eng: 'eng_titan', h: 29, n: 13, kind: 'booster', inter: 2.4, reuse: true }, { eng: 'eng_comet', h: 9.5, n: 3, kind: 'upper', inter: 2.4 }, { eng: 'eng_atom', h: 8, n: 2, kind: 'nuclear' }], fairing: { h: 9.5, w: 4.4 } },
};
// which design a stack of parts belongs to (works for whole rockets, spent boosters and lone upper stages)
export function modelFor(ids, hint) {
  const has = id => ids.includes(id);
  let key = hint && MODELS[hint] ? hint : null;
  if (key) { /* the launch told us */ }
  else if (has('tank_xl') || has('eng_comet')) key = 'colossus';
  else if (has('eng_titan') && has('eng_atom')) key = 'voyager';
  else if (has('eng_titan') || has('eng_wisp')) key = 'workhorse';
  else if (has('eng_atom')) key = 'voyager';
  else if (has('eng_ember') || ids.filter(i => i === 'tank_s').length > 2) key = 'pathfinder';
  else if (has('eng_hammer')) key = 'sounding';
  if (!key) return null;
  const M = MODELS[key];
  // the lowest engine left says which stage is at the bottom now
  let bottom = 0;
  for (let i = ids.length - 1; i >= 0; i--) { const s = M.stages.findIndex(st => st.eng === ids[i]); if (s >= 0) { bottom = s; break; } }
  // a spent booster has no engines above its own
  let top = M.stages.length - 1;
  if (ids.some(id => id === 'dec_s' || id === 'dec_l' || id === 'adapter') && !ids.some(id => id === 'probe')) {
    for (let s = bottom + 1; s < M.stages.length; s++) if (!ids.includes(M.stages[s].eng)) { top = s - 1; break; }
  }
  if (!ids.includes('probe')) top = Math.min(top, bottom);
  return { key, M, bottom, top };
}
export function modelHeight(info, fairing, payloadH) {
  const { M, bottom, top } = info;
  let h = 0;
  for (let s = bottom; s <= top; s++) h += M.stages[s].h + (s < top && M.stages[s].inter ? M.stages[s].inter : 0);
  if (top === bottom && M.stages[bottom].inter && top < M.stages.length - 1) h += M.stages[bottom].inter;      // spent booster keeps its interstage
  if (top === M.stages.length - 1) h += fairing && M.fairing ? M.fairing.h : M.nose ? M.nose : (payloadH || 0) + 0.6;
  return h;
}

// ---------------------------------------------------------------- drawing helpers
function body(ctx, w, y0, h, L, k) {
  // lit from the left: highlight, the body colour, a long core shadow; a cool rim on the far side
  const c = L.body, x = -w / 2;
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  if (L.steel) { g.addColorStop(0, '#5f6368'); g.addColorStop(0.16, '#e6e8ea'); g.addColorStop(0.3, '#9ea3a8'); g.addColorStop(0.5, '#c9cdd1'); g.addColorStop(0.82, '#6e7378'); g.addColorStop(1, '#4a4f55'); }
  else { g.addColorStop(0, rgba(mixC(c, [0, 0, 0], 0.35))); g.addColorStop(0.14, rgba(mixC(c, [255, 255, 255], 0.35))); g.addColorStop(0.36, rgba(c)); g.addColorStop(0.8, rgba(mixC(c, [0, 0, 0], 0.38))); g.addColorStop(0.95, rgba(mixC(c, [0, 0, 0], 0.55))); g.addColorStop(1, rgba(mixC(mixC(c, [0, 0, 0], 0.4), [120, 150, 200], 0.15))); }
  ctx.fillStyle = g; ctx.fillRect(x, y0 - h, w, h);
}
function rings(ctx, w, y0, h, k, every, a = 0.1) {
  ctx.fillStyle = `rgba(0,0,0,${a})`;
  for (let y = y0 - every * k; y > y0 - h + 0.5; y -= every * k) ctx.fillRect(-w / 2, y, w, LW(k, 0.04));
}
function raceway(ctx, w, y0, h, k) {
  ctx.fillStyle = 'rgba(0,0,0,0.13)'; ctx.fillRect(w * 0.22, y0 - h * 0.97, LW(k, 0.12), h * 0.94);
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(w * 0.22 - LW(k, 0.04), y0 - h * 0.97, LW(k, 0.04), h * 0.94);
}
function interstage(ctx, w, y0, h, k, steel) {
  const x = -w / 2, g = ctx.createLinearGradient(x, 0, x + w, 0);
  if (steel) { g.addColorStop(0, '#3e4246'); g.addColorStop(0.2, '#8e9398'); g.addColorStop(0.8, '#45494e'); g.addColorStop(1, '#303337'); }
  else { g.addColorStop(0, '#141518'); g.addColorStop(0.18, '#3f4247'); g.addColorStop(0.45, '#26282c'); g.addColorStop(1, '#111214'); }
  ctx.fillStyle = g; ctx.fillRect(x, y0 - h, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 1; i < 10; i++) ctx.fillRect(x + w * i / 10, y0 - h, LW(k, 0.02), h);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x, y0 - h, w, LW(k, 0.08));
}
// one engine bell: regen-cooled (sea level) or a long thin vacuum extension
function bell(ctx, x, yt, wt, wb, len, vac, fire, k) {
  const yb = yt + len;
  const g = ctx.createLinearGradient(x - wb / 2, 0, x + wb / 2, 0);
  if (vac) { g.addColorStop(0, '#1b1c1f'); g.addColorStop(0.3, '#6a6662'); g.addColorStop(0.5, '#9a958e'); g.addColorStop(0.7, '#57534f'); g.addColorStop(1, '#151618'); }
  else { g.addColorStop(0, '#111214'); g.addColorStop(0.35, '#45484d'); g.addColorStop(0.52, '#6c7076'); g.addColorStop(0.72, '#36383c'); g.addColorStop(1, '#0d0e10'); }
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - wt / 2, yt); ctx.lineTo(x + wt / 2, yt);
  ctx.bezierCurveTo(x + wt * 0.62, yt + len * 0.45, x + wb * 0.47, yb - len * 0.15, x + wb / 2, yb); ctx.lineTo(x - wb / 2, yb);
  ctx.bezierCurveTo(x - wb * 0.47, yb - len * 0.15, x - wt * 0.62, yt + len * 0.45, x - wt / 2, yt); ctx.closePath(); ctx.fill();
  if (!vac) { ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = Math.max(0.3, wb * 0.02); ctx.beginPath(); for (let q = -3; q <= 3; q++) { const f = q / 3.5; ctx.moveTo(x + f * wt / 2, yt); ctx.quadraticCurveTo(x + f * wt * 0.7, yt + len * 0.5, x + f * wb / 2, yb); } ctx.stroke(); }
  else { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x - wb * 0.4, yt + len * 0.45, wb * 0.8, Math.max(0.4, len * 0.025)); }
  if (fire) { ctx.fillStyle = 'rgba(255,170,90,0.35)'; ctx.fill(); }
  ctx.fillStyle = 'rgba(190,190,194,0.5)'; ctx.fillRect(x - wb / 2, yb - Math.max(0.4, len * 0.03), wb, Math.max(0.4, len * 0.03));
}
// one sea-level engine seen from the side: gimbal block and actuators, a bronze throat collar, a bell that flares toward
// the exit (cooling tubes running down it), a bright lip; charcoal on white/carbon boosters, polished steel on steel ones
function seaBell(ctx, x, yt, wt, wb, len, fire, steel, k, back) {
  const yb = yt + len;
  // gimbal block and two actuator rods above the throat
  ctx.fillStyle = back ? '#16171a' : '#2a2c30'; ctx.fillRect(x - wt * 0.55, yt - len * 0.16, wt * 1.1, len * 0.16);
  if (!back) { ctx.strokeStyle = '#5c6066'; ctx.lineWidth = LW(k, 0.04); ctx.beginPath(); ctx.moveTo(x - wt * 0.5, yt - len * 0.14); ctx.lineTo(x - wt * 0.9, yt + len * 0.12); ctx.moveTo(x + wt * 0.5, yt - len * 0.14); ctx.lineTo(x + wt * 0.9, yt + len * 0.12); ctx.stroke(); }
  // the bell: a quick flare from the throat, then near-straight to the exit
  const path = () => {
    ctx.beginPath(); ctx.moveTo(x - wt / 2, yt); ctx.lineTo(x + wt / 2, yt);
    ctx.bezierCurveTo(x + wt * 0.55, yt + len * 0.28, x + wb * 0.42, yt + len * 0.55, x + wb / 2, yb);
    ctx.lineTo(x - wb / 2, yb);
    ctx.bezierCurveTo(x - wb * 0.42, yt + len * 0.55, x - wt * 0.55, yt + len * 0.28, x - wt / 2, yt); ctx.closePath();
  };
  const g = ctx.createLinearGradient(x - wb / 2, 0, x + wb / 2, 0);
  if (steel) { g.addColorStop(0, '#3c4045'); g.addColorStop(0.22, '#d9dde1'); g.addColorStop(0.4, '#9da2a8'); g.addColorStop(0.7, '#5d6268'); g.addColorStop(1, '#2b2e32'); }
  else { g.addColorStop(0, '#0e0f11'); g.addColorStop(0.25, '#4a4d52'); g.addColorStop(0.42, '#6e7277'); g.addColorStop(0.7, '#2f3135'); g.addColorStop(1, '#0c0d0f'); }
  path(); ctx.fillStyle = g; ctx.fill();
  ctx.save(); path(); ctx.clip();
  if (back) { ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.fillRect(x - wb, yt, wb * 2, len); }
  // bronze throat collar and the regeneratively cooled tubes
  const cg = ctx.createLinearGradient(0, yt, 0, yt + len * 0.3); cg.addColorStop(0, steel ? 'rgba(150,120,90,0.55)' : 'rgba(120,82,52,0.75)'); cg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = cg; ctx.fillRect(x - wb / 2, yt, wb, len * 0.3);
  ctx.strokeStyle = steel ? 'rgba(0,0,0,0.12)' : 'rgba(0,0,0,0.3)'; ctx.lineWidth = Math.max(0.25, wb * 0.012); ctx.beginPath();
  for (let q = -6; q <= 6; q++) { const f = q / 6.5; ctx.moveTo(x + f * wt / 2, yt); ctx.bezierCurveTo(x + f * wt * 0.55, yt + len * 0.3, x + f * wb * 0.42, yt + len * 0.6, x + f * wb / 2, yb); }
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x - wb / 2, yt + len * 0.62, wb, Math.max(0.4, len * 0.03));      // stiffening ring
  if (fire) { const fg = ctx.createLinearGradient(0, yt, 0, yb); fg.addColorStop(0, 'rgba(255,150,70,0.05)'); fg.addColorStop(1, 'rgba(255,170,90,0.4)'); ctx.fillStyle = fg; ctx.fillRect(x - wb / 2, yt, wb, len); }
  ctx.restore();
  // the lip at the exit
  ctx.fillStyle = steel ? 'rgba(235,238,240,0.8)' : 'rgba(176,178,182,0.7)'; ctx.fillRect(x - wb / 2, yb - Math.max(0.5, len * 0.035), wb, Math.max(0.5, len * 0.035));
}
// a booster's engine section: three bells across the front with the rest of the ring peeking between them, set into a
// quilted heat shield under a flared thrust skirt
function boosterEngines(ctx, w, y0, n, k, fire, steel) {
  const W = w * k, nf = n >= 7 ? 3 : n >= 3 ? 2 : 1, nb = n >= 7 ? 2 : n >= 3 ? 1 : 0;
  const bw = W * (nf === 3 ? 0.31 : nf === 2 ? 0.4 : 0.55), len = W * 0.38, wt = bw * 0.4;
  const top = y0 - len, pitch = nf > 1 ? (W * 0.92 - bw) / (nf - 1) : 0;
  // back row, set higher and in shadow, between the front bells
  for (let i = 0; i < nb; i++) { const x = nb === 1 ? 0 : (i - 0.5) * pitch; seaBell(ctx, x, top - len * 0.08, wt * 0.95, bw * 0.92, len * 0.95, fire, steel, k, true); }
  for (let i = 0; i < nf; i++) { const x = nf === 1 ? 0 : (i - (nf - 1) / 2) * pitch; seaBell(ctx, x, top, wt, bw, len, fire, steel, k, false); }
  // heat shield: a dark quilted blanket band the bells come through
  const hs = Math.max(0.8, W * 0.07);
  ctx.fillStyle = '#121315'; ctx.fillRect(-W * 0.52, top - len * 0.16 - hs, W * 1.04, hs);
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; for (let x = -W * 0.5; x < W * 0.5; x += Math.max(2, W * 0.06)) ctx.fillRect(x, top - len * 0.16 - hs, LW(k, 0.02), hs);
  // the thrust skirt: flared, with a bolt line
  const sk = Math.max(0.8, W * 0.14), yS = top - len * 0.16 - hs;
  const g = ctx.createLinearGradient(-W / 2, 0, W / 2, 0);
  if (steel) { g.addColorStop(0, '#45494e'); g.addColorStop(0.2, '#b9bec3'); g.addColorStop(0.5, '#8b9096'); g.addColorStop(1, '#3a3d41'); }
  else { g.addColorStop(0, '#141518'); g.addColorStop(0.22, '#4d5055'); g.addColorStop(0.5, '#2e3034'); g.addColorStop(1, '#101113'); }
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-W / 2, yS - sk); ctx.lineTo(W / 2, yS - sk); ctx.lineTo(W * 0.53, yS); ctx.lineTo(-W * 0.53, yS); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(200,200,205,0.35)'; for (let x = -W * 0.46; x <= W * 0.46; x += Math.max(1.5, W * 0.08)) ctx.fillRect(x, yS - sk * 0.55, LW(k, 0.04), LW(k, 0.04));
  return yS - sk;
}
// bell length and exit width of an upper stage's engines (kept in one place: the drawing, the plume and how far the
// engines hang below the stage all use it)
// (a cluster stays within the stage's own width: three bells at the two-engine size stuck out 40% past the body)
const UPPER = { len: { nuclear: 0.6, upper: 0.72 }, bw: n => n > 1 ? Math.min(0.44, 0.94 / ((n - 1) * 1.08 + 1)) : 0.66 };
export function upperBells(w, n, nuclear) {
  const bw = UPPER.bw(n) * w, len = (nuclear ? UPPER.len.nuclear : UPPER.len.upper) * w;
  const xs = []; for (let i = 0; i < n; i++) xs.push(n > 1 ? (i - (n - 1) / 2) * bw * 1.08 : 0);
  return { bw, len, xs };
}
function upperEngines(ctx, w, y0, n, k, fire, nuclear) {
  const B = upperBells(w, n, nuclear), len = B.len * k, bw = B.bw * k;
  if (nuclear) {
    // reactor section with fold-out radiator panels
    const rh = w * 0.5 * k;
    ctx.fillStyle = '#3c3f44'; ctx.fillRect(-w * k * 0.38, y0 - rh, w * k * 0.76, rh);
    ctx.fillStyle = '#9fc7b5'; ctx.fillRect(-w * k * 0.38, y0 - rh * 0.6, w * k * 0.76, LW(k, 0.1));
  }
  // a thrust frame across the top, then each engine: gimbal block, throat, and a bell of believable proportions
  ctx.fillStyle = '#2a2c30'; ctx.fillRect(-w * k * 0.42, y0 - LW(k, 0.25), w * k * 0.84, LW(k, 0.25));
  for (const x0 of B.xs) {
    const x = x0 * k;
    ctx.fillStyle = '#3a3d42'; ctx.fillRect(x - bw * 0.2, y0 - LW(k, 0.02), bw * 0.4, len * 0.12);
    bell(ctx, x, y0 + len * 0.1, bw * 0.34, bw, len * 0.9, true, fire, k);
  }
}
function gridFins(ctx, w, y, k, out) {
  const fw = w * 0.38 * k, fh = w * 0.3 * k;
  for (const sd of [-1, 1]) {
    ctx.save(); ctx.translate(sd * w * k / 2, y); ctx.rotate(out ? 0 : sd * 1.35);
    ctx.fillStyle = '#3a3d42'; ctx.fillRect(sd < 0 ? -fw : 0, -fh / 2, fw, fh);
    ctx.strokeStyle = 'rgba(12,13,15,0.85)'; ctx.lineWidth = LW(k, 0.04); ctx.beginPath();
    for (let j = 1; j < 5; j++) { const x = (sd < 0 ? -fw : 0) + fw * j / 5; ctx.moveTo(x, -fh / 2); ctx.lineTo(x, fh / 2); ctx.moveTo(sd < 0 ? -fw : 0, -fh / 2 + fh * j / 5); ctx.lineTo(sd < 0 ? 0 : fw, -fh / 2 + fh * j / 5); }
    ctx.stroke(); ctx.restore();
  }
}
// carbon landing legs: folded flat along the base, or swung down to about 30 degrees with a telescoping strut and a foot
function legs(ctx, w, y0, k, f, L) {
  const lw = Math.max(1.2, w * 0.13 * k), psi = f * (Math.PI - 0.55), Lp = L * k;
  const front = Lp * Math.cos(Math.PI - psi);
  if (f > 0.05) { ctx.fillStyle = '#1d1f23'; ctx.fillRect(-lw * 0.45, y0 - Math.max(0, -front), lw * 0.9, Math.abs(front)); }
  for (const sd of [-1, 1]) {
    const hx = sd * (w * k / 2 + lw * 0.2), dx = sd * Math.sin(psi), dy = -Math.cos(psi), fx = hx + dx * Lp, fy = y0 + dy * Lp;
    if (f > 0.03) { ctx.strokeStyle = '#7a7e84'; ctx.lineWidth = Math.max(0.6, w * 0.04 * k); ctx.beginPath(); ctx.moveTo(sd * w * k * 0.5, y0 - Lp * 0.34); ctx.lineTo(hx + dx * Lp * 0.45, y0 + dy * Lp * 0.45); ctx.stroke(); }
    const nx = -dy, ny = dx;
    ctx.fillStyle = '#1d1f23'; ctx.beginPath();
    ctx.moveTo(hx + nx * lw * 0.6, y0 + ny * lw * 0.6); ctx.lineTo(fx + nx * lw * 0.3, fy + ny * lw * 0.3); ctx.lineTo(fx - nx * lw * 0.3, fy - ny * lw * 0.3); ctx.lineTo(hx - nx * lw * 0.6, y0 - ny * lw * 0.6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = Math.max(0.3, lw * 0.15); ctx.beginPath(); ctx.moveTo(hx - sd * lw * 0.3, y0); ctx.lineTo(fx - sd * lw * 0.15, fy); ctx.stroke();
    if (f > 0.85) { ctx.fillStyle = '#2b2d31'; ctx.beginPath(); ctx.ellipse(fx, fy, lw, lw * 0.3, 0, 0, TAU); ctx.fill(); }
  }
}
// (base: the width of the stage it sits on; a fairing wider than that flares out from it over a short cone, a
// boat-tail, instead of standing out from it in a step)
function fairingShape(ctx, w, h, y0, k, L, base = w) {
  const top = y0 - h, cylH = h * 0.5, x = -w / 2, bt = base < w * 0.97 ? Math.min(h * 0.22, (w - base) * 1.3) : 0, bx = -base / 2;
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  if (L.steel) { g.addColorStop(0, '#5f6368'); g.addColorStop(0.18, '#e6e8ea'); g.addColorStop(0.5, '#c4c8cc'); g.addColorStop(1, '#4a4f55'); }
  else { const c = L === LIVERY.carbon ? [226, 224, 218] : L.body; g.addColorStop(0, rgba(mixC(c, [0, 0, 0], 0.35))); g.addColorStop(0.16, rgba(mixC(c, [255, 255, 255], 0.35))); g.addColorStop(0.4, rgba(c)); g.addColorStop(0.85, rgba(mixC(c, [0, 0, 0], 0.4))); g.addColorStop(1, rgba(mixC(c, [0, 0, 0], 0.55))); }
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(bx, y0);
  if (bt) ctx.bezierCurveTo(bx, y0 - bt * 0.45, x, y0 - bt * 0.55, x, y0 - bt);
  ctx.lineTo(x, y0 - cylH);
  ctx.bezierCurveTo(x, top + h * 0.18, -w * 0.12, top, 0, top); ctx.bezierCurveTo(w * 0.12, top, w / 2, top + h * 0.18, w / 2, y0 - cylH);
  ctx.lineTo(w / 2, y0 - bt); if (bt) ctx.bezierCurveTo(w / 2, y0 - bt * 0.55, -bx, y0 - bt * 0.45, -bx, y0);
  ctx.closePath(); ctx.fill();
  if (bt) {      // a faint line where the flare meets the straight wall
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(x, y0 - bt - LW(k, 0.03), w, LW(k, 0.06));
  }
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(-LW(k, 0.03), top + h * 0.04, LW(k, 0.06), h * 0.96);       // the separation seam
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(bx, y0 - LW(k, 0.1), base, LW(k, 0.1));
}

// draw a launcher (or what is left of one) upward from y = 0; returns the height in px
// an optional skin drawn over each stage body (the program's markings), set by the renderer
let SKIN = null;
export function setSkin(fn) { SKIN = fn; }
// a ring fin round the base of a Vesper booster, on four short struts (seen edge-on: a gold ellipse round the tank)
function ringFin(ctx, wk, y, k) {
  ctx.strokeStyle = '#8f7440'; ctx.lineWidth = Math.max(0.5, wk * 0.05);
  for (const f of [-0.5, -0.17, 0.17, 0.5]) { ctx.beginPath(); ctx.moveTo(f * wk, y); ctx.lineTo(f * wk * 2.1, y + wk * 0.05); ctx.stroke(); }
  ctx.strokeStyle = '#c9a24e'; ctx.lineWidth = Math.max(0.8, wk * 0.11); ctx.beginPath(); ctx.ellipse(0, y, wk * 1.05, wk * 0.2, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,200,0.5)'; ctx.lineWidth = Math.max(0.3, wk * 0.03); ctx.beginPath(); ctx.ellipse(0, y - wk * 0.03, wk * 1.05, wk * 0.2, 0, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
}
// a Vesper lander's skirt: a flared shell round the engines that it sets down on (f: how far it has slid down)
function skirt(ctx, wk, y0, ground, k, f) {
  const yb = y0 + (ground - y0) * f, top = y0 - wk * 0.35;
  const g = ctx.createLinearGradient(-wk, 0, wk, 0); g.addColorStop(0, '#6c6a64'); g.addColorStop(0.3, '#e8e4da'); g.addColorStop(1, '#5e5c57');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-wk / 2, top); ctx.lineTo(wk / 2, top); ctx.lineTo(wk * (0.5 + 0.35 * f), yb); ctx.lineTo(-wk * (0.5 + 0.35 * f), yb); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c9a24e'; ctx.fillRect(-wk * (0.5 + 0.35 * f), yb - Math.max(0.6, wk * 0.08), wk * (1 + 0.7 * f), Math.max(0.6, wk * 0.08));
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; for (const q of [-0.25, 0, 0.25]) ctx.fillRect(q * wk - Math.max(0.3, wk * 0.02), top + (yb - top) * 0.25, Math.max(0.6, wk * 0.04), (yb - top) * 0.5);
}
export function drawLauncher(ctx, info, k, opts, drawPayload) {
  const { M, bottom, top } = info, L = LIVERY[VES ? (VES_LIVERY[info.key] || (M.livery === 'carbon' || M.livery === 'steel' ? 'dusk' : 'pearl')) : M.livery], W = M.w, wk = W * k;
  const fire = opts.throttle > 0, hang = engineHang(info, k);
  let y = -hang;                                    // a lone upper stage stands on its engine bells
  ctx.save(); legLift = 0; anchors = { stTop: null, bodyBot: null, lift: 0 };
  // standing on deployed legs: lift the whole vehicle so the feet, not the engines, touch the ground
  if (opts.legs != null) {
    const S0 = M.stages[bottom], engH = S0.kind === 'booster' ? W * k * (0.38 * 1.16) + Math.max(0.8, W * k * 0.07) + Math.max(0.8, W * k * 0.14) : hang;
    const Lp = (S0.kind === 'booster' ? W * 2.6 : W * 2.4) * k, psi = opts.legs * (Math.PI - 0.55);
    const footBelow = -engH - Math.cos(psi) * Lp + (S0.kind === 'booster' ? 0 : 0);
    if (footBelow > 0) { ctx.translate(0, -footBelow); legLift = footBelow; anchors.lift = footBelow; }
  }
  for (let s = bottom; s <= top; s++) {
    const S = M.stages[s], h = S.h * k, isBottom = s === bottom;
    let bodyBottom = y;
    if (isBottom) {
      if (S.kind === 'booster') bodyBottom = boosterEngines(ctx, W, y, S.n, k, fire, M.livery === 'steel');
      else { upperEngines(ctx, W, y, S.n, k, fire, S.kind === 'nuclear'); if (S.kind === 'nuclear') bodyBottom = y - W * 0.5 * k; }
    }
    const bh = h - (y - bodyBottom);
    if (isBottom) anchors.bodyBot = bodyBottom;
    body(ctx, wk, bodyBottom, bh, L, k);
    const t0 = bodyBottom - bh;
    rings(ctx, wk, bodyBottom, bh, k, S.kind === 'booster' ? 2.6 : 2.2, M.livery === 'steel' ? 0.16 : 0.08);
    raceway(ctx, wk, bodyBottom, bh, k);
    if (SKIN) { try { SKIN(ctx, { kind: S.kind, wk, bottom: bodyBottom, h: bh, k, livery: M.livery, opts }); } catch (e) { SKIN = null; } }
    if (S.kind === 'booster') {
      // livery: a dark band near the top of the booster and the program stripe
      if (M.livery !== 'carbon') { ctx.fillStyle = rgba(L.band, 0.9); ctx.fillRect(-wk / 2, t0 + h * 0.06, wk, Math.max(1, h * 0.012)); }
      ctx.fillStyle = '#f06a2c'; ctx.fillRect(-wk / 2, t0 + h * 0.09, wk, Math.max(0.8, h * 0.006));
      if (VES) ringFin(ctx, wk, bodyBottom - h * 0.06, k);
      if (S.reuse && VES) { if (opts.legs != null) skirt(ctx, wk, bodyBottom, legLift, k, opts.legs); }
      else if (S.reuse) {
        // landing legs: stowed flat along the base, or deployed
        if (opts.legs != null) legs(ctx, W, bodyBottom, k, opts.legs, W * 2.6);
        else {
          // stowed: the leg's outer face lies flush along the base, slightly darker than the tank, with its hinge at the bottom
          ctx.fillStyle = 'rgba(24,25,28,0.55)'; ctx.fillRect(-wk * 0.12, bodyBottom - W * 2.4 * k, wk * 0.24, W * 2.4 * k);
          ctx.fillStyle = 'rgba(24,25,28,0.7)'; for (const sd of [-1, 1]) ctx.fillRect(sd > 0 ? wk / 2 - LW(k, 0.1) : -wk / 2, bodyBottom - W * 2.4 * k, LW(k, 0.1), W * 2.4 * k);
        }
      }
      if (S.fins === 'aero') { ctx.fillStyle = '#2a2c30'; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sd * wk / 2, bodyBottom - h * 0.02); ctx.lineTo(sd * wk * 1.15, bodyBottom + h * 0.02); ctx.lineTo(sd * wk / 2, bodyBottom - h * 0.2); ctx.fill(); } }
    } else if (opts.legs != null && isBottom) { if (VES) skirt(ctx, wk, bodyBottom, legLift, k, opts.legs); else legs(ctx, W, bodyBottom, k, opts.legs, W * 2.4); }
    y = t0;
    // interstage above this stage (hides the next stage's engines); a spent booster keeps it, open at the top
    if (S.inter && (s < top || (s === top && top < M.stages.length - 1))) {
      interstage(ctx, wk, y, S.inter * k, k, M.livery === 'steel');
      if (S.reuse && !VES) gridFins(ctx, W, y - S.inter * k * 0.6, k, !!opts.fins);
      y -= S.inter * k;
    }
  }
  anchors.stTop = y;
  if (top === M.stages.length - 1) {
    if (opts.fairing && M.fairing) { fairingShape(ctx, M.fairing.w * k, M.fairing.h * k, y, k, L, wk);
      if (VES) { const fw = M.fairing.w * k, fy = y - M.fairing.h * k * 0.42; ctx.fillStyle = 'rgba(150,196,216,0.9)'; ctx.fillRect(-fw / 2, fy, fw, Math.max(1, M.fairing.h * k * 0.08)); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(-fw / 2 + fw * 0.15, fy, fw * 0.1, Math.max(1, M.fairing.h * k * 0.08)); }
      y -= M.fairing.h * k; }
    else if (M.nose) {
      const h = M.nose * k, g = ctx.createLinearGradient(-wk / 2, 0, wk / 2, 0); g.addColorStop(0, '#77746e'); g.addColorStop(0.3, '#f2f0ea'); g.addColorStop(1, '#5f5d58');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-wk / 2, y); ctx.bezierCurveTo(-wk / 2, y - h * 0.4, -wk * 0.12, y - h, 0, y - h); ctx.bezierCurveTo(wk * 0.12, y - h, wk / 2, y - h * 0.4, wk / 2, y); ctx.closePath(); ctx.fill();
      y -= h;
    } else {
      // payload uncovered: a payload adapter cone, then the payload itself
      ctx.fillStyle = '#2a2c30'; ctx.beginPath(); ctx.moveTo(-wk / 2, y); ctx.lineTo(wk / 2, y); ctx.lineTo(wk * 0.3, y - 0.6 * k); ctx.lineTo(-wk * 0.3, y - 0.6 * k); ctx.closePath(); ctx.fill();
      y -= 0.6 * k;
      ctx.save(); ctx.translate(0, y); const ph = drawPayload ? drawPayload(ctx) : 0; ctx.restore(); y -= ph;
    }
  }
  ctx.restore();
  return -y;
}
// how far the last drawn vehicle was lifted to stand on its legs (its engines, and so its flames, sit that much higher)
let legLift = 0;
export const lastLegLift = () => legLift;
// where the last drawn vehicle's structure is (px, upward negative, before the leg lift): the top of the highest stage
// (just under the fairing or payload adapter) and the bottom of the lowest stage's tank body (just above its engines)
let anchors = { stTop: null, bodyBot: null, lift: 0 };
export const lastAnchors = () => anchors;
// one half of a launcher's fairing, as drawn on the rocket (same size, shape and livery), standing on y = 0
export function fairingHalf(ctx, livery, w, h, k, side, base = w) {
  ctx.save(); ctx.beginPath(); ctx.rect(side < 0 ? -w / 2 - 1 : 0, -h - 2, w / 2 + 1, h + 4); ctx.clip();
  fairingShape(ctx, w, h, 0, k, LIVERY[livery] || LIVERY.carbon, base); ctx.restore();
}
// how far below y = 0 the engines of an upper stage hang when it is the bottom stage (so it can stand on them / legs)
export function engineHang(info, k) {
  const S = info.M.stages[info.bottom];
  return S.kind === 'booster' ? 0 : (S.kind === 'nuclear' ? UPPER.len.nuclear : UPPER.len.upper) * info.M.w * k;
}

// ---------------------------------------------------------------- the Cargo Freighter
// A squat, reusable cargo lander: three vacuum engines under a heat shield, an off-white propellant section with the
// program stripe, a carbon cargo bay with hinged doors, an avionics cap with a docking ring, RCS quads on the
// shoulders, and four wide-stance carbon legs (two in view). Drawn upward from y = 0 (the feet, or the bells).
export const FREIGHTER = { w: 2.1, prop: 1.9, bay: 1.9, cap: 0.75, eng: 0.62, legL: 2.3 };
export function freighterHeight() { const F = FREIGHTER; return F.eng + F.prop + F.bay + F.cap + 0.3; }
// Vesper's freighter: the same size and stance, built as a glass tank of star fuel in a frame, a pearl cargo bay with a
// gold band, a glass dome on top and a skirt it lands on instead of legs
function vesFreighter(ctx, k, opts) {
  const F = FREIGHTER, W = F.w * k, fire = opts.throttle > 0, lf = opts.legs == null ? 0 : opts.legs;
  ctx.save();
  const engH = F.eng * k, Lp = F.legL * k, psi = lf * (Math.PI - 0.62), footBelow = -engH - Math.cos(psi) * Lp;
  if (footBelow > 0) ctx.translate(0, -footBelow);
  let y = 0;
  const bw = W * 0.3;
  for (const x of [-0.31, 0.31]) bell(ctx, x * W, y - engH, bw * 0.42, bw * 0.95, engH * 0.95, true, fire, k);
  bell(ctx, 0, y - engH, bw * 0.44, bw, engH, true, fire, k);
  y -= engH;
  // the glass tank: a frame of white ribs round blue glass, the fuel level showing inside
  const ph = F.prop * k, x0 = -W / 2;
  ctx.fillStyle = 'rgba(120,176,204,0.85)'; ctx.fillRect(x0, y - ph, W, ph);
  const lev = 0.35 + 0.5 * (opts.full == null ? 0.7 : opts.full);
  ctx.fillStyle = 'rgba(230,190,110,0.85)'; ctx.fillRect(x0 + W * 0.06, y - ph * lev, W * 0.88, ph * lev - W * 0.04);
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x0 + W * 0.12, y - ph * 0.95, W * 0.1, ph * 0.9);
  ctx.fillStyle = '#e8e4da'; for (const f of [0, 0.33, 0.66, 1]) ctx.fillRect(x0, y - ph * f - LW(k, 0.08), W, LW(k, 0.16));
  for (const sd of [-1, 1]) ctx.fillRect(sd > 0 ? W / 2 - LW(k, 0.12) : x0, y - ph, LW(k, 0.12), ph);
  skirt(ctx, W, y, footBelow > 0 ? footBelow : 0, k, lf);
  y -= ph;
  // the cargo bay: pearl, two door outlines, a gold band and the orange stripe, a lit hatch
  const bh = F.bay * k, g1 = ctx.createLinearGradient(x0, 0, x0 + W, 0); g1.addColorStop(0, '#8a8780'); g1.addColorStop(0.25, '#f2eee4'); g1.addColorStop(1, '#77746d');
  ctx.fillStyle = g1; ctx.fillRect(x0, y - bh, W, bh);
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = LW(k, 0.04); ctx.strokeRect(x0 + W * 0.1, y - bh * 0.9, W * 0.38, bh * 0.8); ctx.strokeRect(x0 + W * 0.52, y - bh * 0.9, W * 0.38, bh * 0.8);
  ctx.fillStyle = '#c9a24e'; ctx.fillRect(x0, y - bh * 0.12, W, Math.max(1, bh * 0.08)); ctx.fillStyle = '#f06a2c'; ctx.fillRect(x0, y - bh * 0.2, W, Math.max(0.8, bh * 0.04));
  ctx.fillStyle = opts.night ? 'rgba(242,194,122,0.9)' : 'rgba(120,150,176,0.7)'; ctx.fillRect(x0 + W * 0.18, y - bh * 0.6, W * 0.08, bh * 0.1);
  y -= bh;
  // the glass dome on top, a white collar under it and a beacon
  const ch = F.cap * k;
  ctx.fillStyle = '#e8e4da'; ctx.fillRect(-W / 2, y - LW(k, 0.18), W, LW(k, 0.18)); y -= LW(k, 0.18);
  ctx.fillStyle = 'rgba(150,196,216,0.95)'; ctx.beginPath(); ctx.ellipse(0, y, W / 2, ch, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = LW(k, 0.04); for (const f of [0.35, 0.7]) { ctx.beginPath(); ctx.ellipse(0, y, W / 2 * f, ch, 0, Math.PI, 0); ctx.stroke(); }
  ctx.fillStyle = opts.night ? 'rgba(255,214,150,0.6)' : 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.ellipse(-W * 0.15, y - ch * 0.5, W * 0.1, ch * 0.2, 0, 0, TAU); ctx.fill();
  y -= ch;
  const t = (opts.time || 0); ctx.fillStyle = Math.sin(t * 2.6) > 0.55 ? '#ff5a3c' : '#40160e'; ctx.fillRect(-LW(k, 0.06), y - LW(k, 0.14), LW(k, 0.12), LW(k, 0.12));
  ctx.restore();
  return -y;
}
export function drawFreighter(ctx, k, opts = {}) {
  if (VES) return vesFreighter(ctx, k, opts);
  const F = FREIGHTER, W = F.w * k, L = LIVERY.white, fire = opts.throttle > 0;
  const lf = opts.legs == null ? 0 : opts.legs;
  ctx.save();
  // stand on the feet when the legs are down
  const engH = F.eng * k, Lp = F.legL * k, psi = lf * (Math.PI - 0.62), footBelow = -engH - Math.cos(psi) * Lp;
  if (footBelow > 0) ctx.translate(0, -footBelow);
  let y = 0;
  // engines: three short vacuum bells, the middle one forward
  const bw = W * 0.3;
  for (const x of [-0.31, 0.31]) { bell(ctx, x * W, y - engH, bw * 0.42, bw * 0.95, engH * 0.95, true, fire, k); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x * W - bw / 2, y - engH, bw, engH * 0.95); }
  bell(ctx, 0, y - engH, bw * 0.44, bw, engH, true, fire, k);
  y -= engH;
  // heat shield / thrust skirt
  const sk = Math.max(0.6, 0.22 * k);
  const g0 = ctx.createLinearGradient(-W / 2, 0, W / 2, 0); g0.addColorStop(0, '#16171a'); g0.addColorStop(0.25, '#45484d'); g0.addColorStop(1, '#121315');
  ctx.fillStyle = g0; ctx.beginPath(); ctx.moveTo(-W * 0.55, y); ctx.lineTo(W * 0.55, y); ctx.lineTo(W / 2, y - sk); ctx.lineTo(-W / 2, y - sk); ctx.closePath(); ctx.fill();
  y -= sk;
  // propellant section: off-white, panel rings, the dark band and the program stripe
  const ph = F.prop * k - sk;
  body(ctx, W, y, ph, L, k);
  rings(ctx, W, y, ph, k, 0.7, 0.07);
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(-W * 0.06, y - ph, LW(k, 0.06), ph);                     // weld seam
  ctx.fillStyle = rgba(L.band, 0.9); ctx.fillRect(-W / 2, y - ph * 0.86, W, Math.max(1, ph * 0.07));
  ctx.fillStyle = '#f06a2c'; ctx.fillRect(-W / 2, y - ph * 0.74, W, Math.max(0.8, ph * 0.035));
  // legs hang from the propellant section
  legsWide(ctx, F.w, y + sk * 0.5, k, lf, F.legL);
  y -= ph;
  // cargo bay: carbon, two hinged doors with seams and latches, a hatch
  const bh = F.bay * k, x0 = -W / 2;
  const g1 = ctx.createLinearGradient(x0, 0, x0 + W, 0); g1.addColorStop(0, '#141518'); g1.addColorStop(0.2, '#44474c'); g1.addColorStop(0.5, '#2b2d31'); g1.addColorStop(1, '#101113');
  ctx.fillStyle = g1; ctx.fillRect(x0, y - bh, W, bh);
  ctx.fillStyle = 'rgba(255,255,255,0.07)'; for (let i = 1; i < 8; i++) ctx.fillRect(x0 + W * i / 8, y - bh, LW(k, 0.02), bh);
  ctx.strokeStyle = 'rgba(200,200,205,0.28)'; ctx.lineWidth = LW(k, 0.04);
  ctx.strokeRect(x0 + W * 0.1, y - bh * 0.92, W * 0.38, bh * 0.84); ctx.strokeRect(x0 + W * 0.52, y - bh * 0.92, W * 0.38, bh * 0.84);
  ctx.fillStyle = 'rgba(210,210,214,0.5)'; for (const yy of [0.25, 0.5, 0.75]) { ctx.fillRect(x0 + W * 0.47, y - bh * yy, W * 0.06, LW(k, 0.06)); }
  // a lit hatch window
  ctx.fillStyle = opts.night ? 'rgba(242,194,122,0.9)' : 'rgba(120,140,170,0.6)'; ctx.fillRect(x0 + W * 0.18, y - bh * 0.62, W * 0.08, bh * 0.1);
  y -= bh;
  // shoulder ring with RCS quads
  ctx.fillStyle = '#3a3d42'; ctx.fillRect(-W / 2, y - LW(k, 0.12), W, LW(k, 0.12));
  for (const sd of [-1, 1]) { ctx.fillStyle = '#5c6066'; ctx.fillRect(sd * W / 2 - (sd > 0 ? 0 : W * 0.06), y - LW(k, 0.36), W * 0.06, LW(k, 0.28)); ctx.fillStyle = '#26282c'; ctx.fillRect(sd * W / 2 + (sd > 0 ? W * 0.06 : -W * 0.1), y - LW(k, 0.3), W * 0.04, LW(k, 0.14)); }
  y -= LW(k, 0.12);
  // avionics cap: a short off-white frustum, radiator strip, docking ring and a beacon
  const ch = F.cap * k, wt = W * 0.62;
  const g2 = ctx.createLinearGradient(-W / 2, 0, W / 2, 0); g2.addColorStop(0, '#77746e'); g2.addColorStop(0.25, '#f2f0ea'); g2.addColorStop(0.55, '#d6d3cc'); g2.addColorStop(1, '#5f5d58');
  ctx.fillStyle = g2; ctx.beginPath(); ctx.moveTo(-W / 2, y); ctx.lineTo(W / 2, y); ctx.lineTo(wt / 2, y - ch); ctx.lineTo(-wt / 2, y - ch); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(230,232,236,0.85)'; ctx.fillRect(-W * 0.2, y - ch * 0.62, W * 0.16, ch * 0.4);       // radiator
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-W * 0.2, y - ch * 0.42, W * 0.16, LW(k, 0.03));
  y -= ch;
  ctx.fillStyle = '#8d9198'; ctx.fillRect(-wt * 0.42, y - LW(k, 0.22), wt * 0.84, LW(k, 0.22));
  ctx.fillStyle = '#5a5e64'; ctx.fillRect(-wt * 0.42, y - LW(k, 0.22), wt * 0.84, LW(k, 0.05));
  y -= LW(k, 0.22);
  const t = (opts.time || 0);
  ctx.fillStyle = Math.sin(t * 2.6) > 0.55 ? '#ff5a3c' : '#40160e'; ctx.fillRect(wt * 0.3, y - LW(k, 0.12), LW(k, 0.12), LW(k, 0.12));
  ctx.restore();
  return -y;
}
// four-leg stance: the two outer legs reach well beyond the body; the two inner ones sit behind, darker
function legsWide(ctx, w, y0, k, f, L) {
  const lw = Math.max(1.1, w * 0.1 * k), psi = f * (Math.PI - 0.62), Lp = L * k;
  for (const pass of [0, 1]) for (const sd of [-1, 1]) {
    const inner = pass === 0, hx = sd * (w * k / 2) * (inner ? 0.45 : 1.02);
    const dx = sd * Math.sin(psi) * (inner ? 0.55 : 1), dy = -Math.cos(psi), fx = hx + dx * Lp, fy = y0 + dy * Lp;
    const col = inner ? '#121315' : '#1d1f23';
    if (f > 0.03) { ctx.strokeStyle = inner ? '#4a4d52' : '#7a7e84'; ctx.lineWidth = Math.max(0.5, w * 0.035 * k); ctx.beginPath(); ctx.moveTo(sd * w * k * (inner ? 0.2 : 0.42), y0 - Lp * 0.42); ctx.lineTo(hx + dx * Lp * 0.5, y0 + dy * Lp * 0.5); ctx.stroke(); }
    const nx = -dy, ny = dx;
    ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(hx + nx * lw * 0.55, y0 + ny * lw * 0.55); ctx.lineTo(fx + nx * lw * 0.28, fy + ny * lw * 0.28); ctx.lineTo(fx - nx * lw * 0.28, fy - ny * lw * 0.28); ctx.lineTo(hx - nx * lw * 0.55, y0 - ny * lw * 0.55); ctx.closePath(); ctx.fill();
    if (!inner) { ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = Math.max(0.3, lw * 0.15); ctx.beginPath(); ctx.moveTo(hx - sd * lw * 0.25, y0); ctx.lineTo(fx - sd * lw * 0.12, fy); ctx.stroke(); }
    if (f > 0.85) { ctx.fillStyle = inner ? '#1a1b1e' : '#2b2d31'; ctx.beginPath(); ctx.ellipse(fx, fy, lw * 0.95, lw * 0.3, 0, 0, TAU); ctx.fill(); }
  }
}

// where the flames come out of the bottom stage: one per bell for an upper stage, one wide flame for a booster cluster
export function plumeSources(info, k) {
  const S = info.M.stages[info.bottom], W = info.M.w;
  if (S.kind === 'booster') return [{ x: 0, w: W * k * 0.9 }];
  const B = upperBells(W, S.n, S.kind === 'nuclear');
  return B.xs.map(x => ({ x: x * k, w: B.bw * k }));
}

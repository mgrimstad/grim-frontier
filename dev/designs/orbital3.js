// v3: the two orbital colonies, rebuilt on the station's own language so they read as space stations first and as a
// refinery / skyhook second. Same modules, same truss, the classic solar arrays; each adds its own signature pieces.
import { ringSpokesNear, C, rgba, mix, shade, lw, detail, cylH, cylV, sphere, block, truss, radiator, solarArray, dish, port, rcs, navLight, windows, stencil, stripe, ring, pipe, cable, hash, foil, mark, style, time, tug, vapor, dockRun, pod, navLight as nl9 } from '../kit.js';
import { drawModule2, MOD2 } from './craft.js';
import { drawOrbLevel, ORB_W, orbDrop, columnVents, hubExtras, skimmerCraft, collar as collarL, HALF } from './orbitlvl.js';
// a kind's section grows a level for each module of that kind sent, up to 5; the hub grows with the population
export const ORB_POP = [0, 10, 25, 40, 120];
export const orbHubLevel = pop => ORB_POP.reduce((l, n, i) => pop >= n ? i + 1 : l, 1);
const kindOf = m => m === 'habx' ? 'hab' : m;
// group a colony's modules by kind, in the order each kind first arrived: [{ m, lvl, idxs }]
export function orbGroups(mods) { const g = []; mods.forEach((m, i) => { if (i === 0 && m === 'hub') return; const kd = kindOf(m); let e = g.find(x => x.m === kd); if (!e) g.push(e = { m: kd, idxs: [] }); e.idxs.push(i); }); g.forEach(e => { e.lvl = Math.min(5, e.idxs.length); }); return g; }

// ---------------------------------------------------------------- shared structure, as on the main station
// a box truss seen from the side: two chords top and bottom, a nearer face of lacing and a farther, darker one, node
// plates at the bays, lit on top and in shade underneath
function boxTruss(ctx, x0, x1, y, k) {
  const h = 1.5, bay = 1.6, top = y - h / 2, bot = y + h / 2;
  ctx.fillStyle = 'rgba(20,22,26,0.35)'; ctx.fillRect(x0 * k, top * k, (x1 - x0) * k, h * k);                     // depth behind
  ctx.strokeStyle = rgba(shade(C.steel, 0.62)); ctx.lineWidth = lw(k, 0.07); ctx.beginPath();                         // far face
  for (let x = x0; x < x1 - 0.01; x += bay) { const x2 = Math.min(x1, x + bay); ctx.moveTo((x + 0.25) * k, bot * k); ctx.lineTo((x2 + 0.25) * k, top * k); }
  ctx.stroke();
  ctx.strokeStyle = rgba(C.steel); ctx.lineWidth = lw(k, 0.09); ctx.beginPath();                                       // near face
  let up = true;
  for (let x = x0; x < x1 - 0.01; x += bay) { const x2 = Math.min(x1, x + bay);
    ctx.moveTo(x * k, (up ? bot : top) * k); ctx.lineTo(x2 * k, (up ? top : bot) * k); ctx.moveTo(x2 * k, top * k); ctx.lineTo(x2 * k, bot * k); up = !up; }
  ctx.stroke();
  ctx.fillStyle = rgba(shade(C.steel, 1.15)); ctx.fillRect(x0 * k, (top - 0.12) * k, (x1 - x0) * k, lw(k, 0.24));    // lit top chord
  ctx.fillStyle = rgba(shade(C.steel, 0.55)); ctx.fillRect(x0 * k, (bot - 0.12) * k, (x1 - x0) * k, lw(k, 0.24));    // shaded bottom chord
  if (detail(k) > 0.3) { ctx.fillStyle = rgba(C.steelD); for (let x = x0; x <= x1 + 0.01; x += bay) { ctx.fillRect((x - 0.12) * k, (top - 0.14) * k, 0.24 * k, 0.28 * k); ctx.fillRect((x - 0.12) * k, (bot - 0.14) * k, 0.24 * k, 0.28 * k); } }
  // a cable tray and a utility line along the bottom chord
  ctx.strokeStyle = 'rgba(60,62,66,0.8)'; ctx.lineWidth = lw(k, 0.1); ctx.beginPath(); ctx.moveTo(x0 * k, (bot + 0.25) * k); ctx.lineTo(x1 * k, (bot + 0.25) * k); ctx.stroke();
}
// a pylon from the truss down to a module: two legs braced, a clamp ring on the module
function pylon(ctx, x, yTop, yBot, k) {
  ctx.strokeStyle = rgba(shade(C.steel, 0.9)); ctx.lineWidth = lw(k, 0.16); ctx.beginPath();
  for (const s2 of [-0.55, 0.55]) { ctx.moveTo((x + s2) * k, yTop * k); ctx.lineTo((x + s2 * 0.6) * k, yBot * k); }
  for (let y = yTop + 0.8; y < yBot - 0.3; y += 1.1) { ctx.moveTo((x - 0.5) * k, y * k); ctx.lineTo((x + 0.5) * k, (y + 0.55) * k); }
  ctx.stroke(); ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 0.7) * k, (yBot - 0.3) * k, 1.4 * k, 0.4 * k);
}
// a pressurised tunnel joining two modules (or a module to a node): a short ribbed cylinder with berthing rings
function collar(ctx, x0, x1, d, k) {
  if (x1 - x0 < 0.05) return;
  const g = ctx.createLinearGradient(0, -d / 2 * k, 0, d / 2 * k); g.addColorStop(0, rgba(shade(C.steel, 1.15))); g.addColorStop(0.5, rgba(C.steel)); g.addColorStop(1, rgba(shade(C.steel, 0.5)));
  ctx.fillStyle = g; ctx.fillRect(x0 * k, -d / 2 * k, (x1 - x0) * k, d * k);
  ctx.fillStyle = rgba(C.graphite); for (const x of [x0, x1 - 0.18]) ctx.fillRect(x * k, (-d / 2 - 0.15) * k, 0.18 * k, (d + 0.3) * k);
}
// a crew member out on the truss now and then, tethered, working along it
function trussWalker(ctx, x0, x1, y, k, seed) {
  const T = time(), P = 140, ph = ((T + seed * 37) % P + P) % P; if (ph > 80 || detail(k) < 0.2) return;
  const u = ph / 80, x = x0 + (x1 - x0) * (0.5 - 0.5 * Math.cos(u * Math.PI * 2)) , s = 0.3;
  ctx.strokeStyle = 'rgba(230,230,224,0.7)'; ctx.lineWidth = Math.max(0.5, 0.04 * k); ctx.beginPath(); ctx.moveTo(x0 * k, y * k); ctx.quadraticCurveTo(((x0 + x) / 2) * k, (y - 1.4) * k, x * k, (y - 0.9) * k); ctx.stroke();
  ctx.save(); ctx.translate(x * k, (y - 0.9) * k); ctx.rotate(Math.sin(T * 0.6) * 0.2);
  ctx.fillStyle = '#ecebe6'; ctx.fillRect(-s * 0.55 * k, -s * 1.9 * k, s * 1.1 * k, s * 1.5 * k); ctx.beginPath(); ctx.arc(0, -s * 2.25 * k, s * 0.48 * k, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(214,164,60,0.95)'; ctx.beginPath(); ctx.arc(s * 0.12 * k, -s * 2.25 * k, s * 0.3 * k, -1.2, 1.2); ctx.fill();
  ctx.strokeStyle = '#ecebe6'; ctx.lineWidth = Math.max(0.6, s * 0.3 * k); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-s * 0.2 * k, -s * 0.45 * k); ctx.lineTo(-s * 0.35 * k, s * 0.3 * k); ctx.moveTo(s * 0.2 * k, -s * 0.45 * k); ctx.lineTo(s * 0.4 * k, s * 0.25 * k); ctx.stroke(); ctx.lineCap = 'butt';
  ctx.restore();
}
// a hot radiator: the panel glows dull red from the root while the plant runs, pulsing with load
function hotRadiator(ctx, x, y, w, h, k, heat) {
  radiator(ctx, x, y, w, h, k, { root: 'bottom' });
  const g = ctx.createLinearGradient(0, (y + h) * k, 0, y * k); g.addColorStop(0, `rgba(255,96,40,${0.42 * heat})`); g.addColorStop(0.45, `rgba(255,120,60,${0.14 * heat})`); g.addColorStop(1, 'rgba(255,120,60,0)');
  ctx.fillStyle = g; ctx.fillRect(x * k, y * k, w * k, h * k);
}

// ---------------------------------------------------------------- Jovus refinery

// ---------------------------------------------------------------- the station's spine: the girder truss, or one of the
// non-girder layouts (A: a module train with booms at the ends; B: a pressurised backbone corridor; C: a central mast)
let SPINE = 'train';         // (Mike's pick: the sections berth end to end; booms carry the wings off the ends)
export const setSpine = v => { SPINE = v || 'train'; };
export const getSpine = () => SPINE;
// a slim solid boom (not a lattice): a pole with a sleeve every so often and a cap at the end
function boom(ctx, x0, x1, y, k, d = 0.8) {
  cylH(ctx, Math.min(x0, x1), y, Math.abs(x1 - x0), d, mix(C.steel, C.bone, 0.3), k, {});
  ctx.fillStyle = rgba(C.graphite); for (let x = Math.min(x0, x1) + 2; x < Math.max(x0, x1) - 0.5; x += 3) ctx.fillRect((x - 0.15) * k, (y - d / 2 - 0.1) * k, 0.3 * k, (d + 0.2) * k);
}
function boomV(ctx, x, y0, y1, k, d = 0.9) {
  cylV(ctx, x, Math.max(y0, y1), d, Math.abs(y1 - y0), mix(C.steel, C.bone, 0.3), k, {});
  ctx.fillStyle = rgba(C.graphite); for (let y = Math.min(y0, y1) + 2; y < Math.max(y0, y1) - 0.5; y += 3) ctx.fillRect((x - d / 2 - 0.1) * k, (y - 0.15) * k, (d + 0.2) * k, 0.3 * k);
}
// a pressurised backbone: a long crewed corridor, ribbed, with a window strip, a program stripe and berthing rings
function backbone(ctx, x0, x1, y, k) {
  const d = 2.4;
  cylH(ctx, x0, y, x1 - x0, d, mix(C.bone, C.steel, 0.25), k, { seg: 2, end: 'both' });
  ctx.fillStyle = rgba(C.orange); ctx.fillRect(x0 * k, (y + 0.55) * k, (x1 - x0) * k, Math.max(1, 0.16 * k));
  for (let x = x0 + 1.2; x < x1 - 0.8; x += 1.6) { ctx.fillStyle = hash(Math.round(x * 3)) < 0.7 ? 'rgba(255,214,150,0.85)' : rgba(C.glass); ctx.fillRect(x * k, (y - 0.4) * k, 0.55 * k, 0.32 * k); }
  ctx.fillStyle = rgba(C.graphite); for (let x = x0 + 8; x < x1 - 2; x += 8) ctx.fillRect((x - 0.2) * k, (y - d / 2 - 0.12) * k, 0.4 * k, (d + 0.24) * k);
}
// a short vertical crew tunnel from the backbone down to a module
function tunnelV(ctx, x, y0, y1, k) { cylV(ctx, x, y1, 1.3, y1 - y0, mix(C.bone, C.steel, 0.4), k, { seg: 0.6 }); ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 0.8) * k, (y1 - 0.2) * k, 1.6 * k, 0.25 * k); ctx.fillRect((x - 0.8) * k, (y0 - 0.05) * k, 1.6 * k, 0.25 * k); }
// a pair of solar wings on a boom end (up and down), with the rotary joint
function wings(ctx, x, y, k, len = 10, w = 1.6) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 0.6) * k, (y - 0.7) * k, 1.2 * k, 1.4 * k); solarArray(ctx, x, y - 0.7, len, w, k, -1); solarArray(ctx, x, y + 0.7, len, w, k, 1); }
// crossed wings on a vertical mast: left and right
function wingsH(ctx, x, y, k, len = 12, w = 1.8) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 0.7) * k, (y - 0.6) * k, 1.4 * k, 1.2 * k); solarArray(ctx, x + 0.7, y, len, w, k, 1, true); solarArray(ctx, x - 0.7, y, len, w, k, -1, true); }
// radiators standing on top of the sections themselves (when there is no truss to carry them)
function bodyRadiators(ctx, mods, k, heat, hot) {
  // each on the section's own hull, near its outer end, on a short mounting post down to the hull top
  const TOP = { hab: -2.1, lab: -1.4, depot: -2.4, skimmer: -1.2 };
  for (const p of mods) { if (!(p.m in TOP)) continue;
    const half = (HALF[p.m] || [])[p.lvl - 1] ?? p.w / 2, cx = p.x + p.side * (half - 1.4), top = TOP[p.m], h = hot ? 5.2 : 4.6, w = hot ? 2 : 1.8, y0 = top - 0.7;
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect((cx - 0.18) * k, y0 * k, 0.36 * k, (top - y0 + 0.1) * k); ctx.fillRect((cx - 0.5) * k, (top - 0.12) * k, 1 * k, 0.22 * k);
    if (hot) hotRadiator(ctx, cx - w / 2, y0 - h, w, h, k, heat); else radiator(ctx, cx - w / 2, y0 - h, w, h, k, { root: 'bottom' }); }
}

// a working station: a shielded crew hub (magnetic shield torus), habitat and lab modules, an He-3 tank-cage module, a
// fractionation module with its columns, skimmer craft docked under the spine; a truss with solar arrays and big
// radiators (refining is hot); hazard bands and a darker, weathered hull
const JW = { hub: 7.5, hab: 6.2, lab: 6.6, depot: 6, skimmer: 6.4, column: 6.4 };
export function jovusLayout3(mods, pop = 0) {
  // hub in the middle; the processing module first (it is what makes it a refinery, and grows with the skimmers), then
  // each kind's section alternating out to both ends along the spine
  const groups = orbGroups(mods), sk = groups.find(g => g.m === 'skimmer');
  const list = [{ m: 'column', lvl: sk ? sk.lvl : 1, idxs: [] }, ...groups];
  const out = [{ m: 'hub', x: 0, w: JW.hub, lvl: orbHubLevel(pop), idxs: [0], side: 0 }]; let right = JW.hub / 2, left = -JW.hub / 2;
  list.forEach((g, j) => { const w = (ORB_W[g.m] || [6, 6, 6, 6, 6])[g.lvl - 1], gap = 0.6;
    if (j % 2 === 0) { out.push({ ...g, w, x: right + gap + w / 2, inner: right, side: 1 }); right += gap + w; }
    else { out.push({ ...g, w, x: left - gap - w / 2, inner: left, side: -1 }); left -= gap + w; } });
  return { mods: out, left, right };
}
export function jovusExtent3(mods, pop = 0) { const L = jovusLayout3(mods, pop); return { left: L.left - 16, right: L.right + 22, top: SPINE === 'mast' ? -32 : -32, bottom: Math.max(33, ...L.mods.map(p => p.m === 'hub' ? 0 : orbDrop(p.m, p.lvl) + 4)) }; }
// the spin ring: its own spun hub drum on the end of the spine, past the last module (never on a module), and a ring
// big and thick enough to live in, seen nearly edge-on. The same ring as Station Alpha's (its size, its shading as a
// solid tube, its girder spokes, joints and lit windows): see the station's ring in render.js
const J_DRUM = 7, J_RY = 30, J_RX = 3.4, J_TUBE = 3.2;
function alphaRing(ctx, x, rx, ry, tube, k, spin, front) {
  const a0 = front ? 0 : Math.PI, aS = a0 - Math.PI / 2, aE = a0 + Math.PI / 2;
  const arc = (dy, w, col) => { ctx.strokeStyle = col; ctx.lineWidth = lw(k, w); ctx.beginPath(); ctx.ellipse(x * k, 0, rx * k, Math.max(0.1, ry + dy) * k, 0, aS, aE); ctx.stroke(); };
  // spokes first, so the tube always covers their ends; their shade blends with the angle (nothing flips edge-on)
  for (let sp = 0; sp < 4; sp++) { const a = spin + sp * Math.PI / 2, c = Math.cos(a); if ((c >= 0) !== front) continue;
    const f = Math.min(1, Math.max(0, (c + 0.35) / 0.7)), sm = f * f * (3 - 2 * f), col = mix([90, 95, 102], [163, 169, 178], sm);
    truss(ctx, x + c * 0.9, Math.sin(a) * 1.4, x + c * rx * 0.97, Math.sin(a) * (ry - tube * 0.5), 1.1, k, col); }
  arc(0, tube, rgba(front ? [212, 207, 194] : [95, 92, 85]));
  arc(-tube * 0.3, tube * 0.4, front ? 'rgba(60,58,54,0.42)' : 'rgba(20,20,22,0.45)');
  arc(-tube * 0.44, tube * 0.12, 'rgba(10,10,12,0.35)');
  arc(tube * 0.24, tube * 0.26, rgba(front ? [246, 243, 234] : [150, 146, 136], front ? 0.75 : 0.35));
  if (front) for (let sg = 0; sg < 24; sg++) { const a = spin + sg * Math.PI * 2 / 24, c = Math.cos(a); if (c < 0.1) continue;
    const px = (x + c * rx) * k, py = Math.sin(a) * ry * k;
    ctx.fillStyle = 'rgba(40,42,46,0.6)'; ctx.fillRect(px - lw(k, 0.38), py - lw(k, 0.05), lw(k, 0.76), lw(k, 0.1));
    if (sg % 2) { ctx.fillStyle = 'rgba(242,194,122,0.85)'; ctx.fillRect(px - lw(k, 0.12), py + lw(k, 0.12), lw(k, 0.24), lw(k, 0.18)); } }
}
function drawJovus3_(ctx, mods, k, t, pop = 0) {
  const L = jovusLayout3(mods, pop), ty = -6.5, ringX = L.left - 0.6 - J_DRUM / 2, tl = ringX + J_RX + J_TUBE / 2 + 1.2, tr = L.right + 14;
  const T0 = time(), spin = T0 * 0.12;
  alphaRing(ctx, ringX, J_RX, J_RY, J_TUBE, k, spin, false);    // the far half and far spokes, behind everything
  // the truss above the modules, solar arrays at both ends, radiators along it
  const T = time(), heat = 0.75 + 0.25 * Math.sin(T * 0.4);
  const nr = Math.min(4, 1 + Math.floor(L.mods.reduce((n, p) => n + (p.m === 'hub' ? 0 : p.lvl), 0) / 3));
  const pyX = p => p.m === 'hub' || p.m === 'skimmer' ? p.x : p.m === 'column' ? p.x - p.side * (p.w / 2 - 0.8) : p.x - p.side * (p.w / 2 - 1.1);
  if (SPINE === 'truss' || SPINE === 'backbone') {
    for (let q = 0; q < nr; q++) for (const s of [-1, 1]) hotRadiator(ctx, s * (5 + q * 3.2) - 1.2, ty - 8.2, 2.4, 6.8, k, heat);
    if (SPINE === 'truss') { boxTruss(ctx, tl, tr, ty, k); for (const p of L.mods) pylon(ctx, pyX(p), ty + 0.75, p.m === 'hab' ? -2.1 : -1.3, k); }
    else { for (const p of L.mods) tunnelV(ctx, pyX(p), ty + 1, p.m === 'hab' ? -2.1 : -1.3, k); backbone(ctx, tl, tr, ty, k); }
    for (const x of [tr - 8, tr - 2]) wings(ctx, x, ty, k);
  } else {
    // no spine: the sections berth end to end; radiators stand on the sections; power on a boom off the far end (A)
    // or on a mast rising from the hub with crossed wings (C)
    bodyRadiators(ctx, L.mods, k, heat, true);
    if (SPINE === 'train') { boom(ctx, L.right, L.right + 13, 0, k); for (const x of [L.right + 6, L.right + 12]) wings(ctx, x, 0, k, 11, 1.7); }
    else { boomV(ctx, 0, -1.9, -27, k, 1); for (const y of [-14, -21, -26]) wingsH(ctx, 0, y, k, y === -26 ? 9 : 13, 1.7); }
  }
  // modules
  const weather = c => mix(c, [150, 140, 126], 0.18);
  for (const p of L.mods) {
    ctx.save(); ctx.translate(p.x * k, 0);
    if (p.m === 'hub') {
      { const u = 6 / MOD2.core.L; ctx.save(); ctx.scale(u, u); drawModule2(ctx, 'core', k, t, 4); ctx.restore(); }   // the refinery's hub keeps its own (station-core art at the hub's size)
      ctx.fillStyle = 'rgba(80,72,60,0.18)'; ctx.fillRect(-3 * k, -1.5 * k, 6 * k, 3 * k);
      // the radiation shield: a faint aurora around the crew hub where the planet's belts brush its magnetic field
      const ag = ctx.createRadialGradient(0, 0, 2.5 * k, 0, 0, 6 * k); ag.addColorStop(0, 'rgba(120,200,255,0)'); ag.addColorStop(0.6, `rgba(130,210,255,${0.07 + 0.04 * Math.sin(T * 0.7)})`); ag.addColorStop(1, 'rgba(120,200,255,0)');
      ctx.fillStyle = ag; ctx.beginPath(); ctx.ellipse(0, 0, 4.5 * k, 6 * k, 0, 0, Math.PI * 2); ctx.fill();
      hubExtras(ctx, p.lvl, k, t, 3.8);
      collarL(ctx, -JW.hub / 2, -3, 1.7, k); collarL(ctx, 3, JW.hub / 2, 1.7, k);       // the hub's own berthing tunnels out to its slot's ends
    } else if (!drawOrbLevel(ctx, p.m, p.lvl, k, t)) drawModule2(ctx, 'lab', k, t, 3);
    ctx.restore();
  }
  // berthing collars between modules along the spine
  for (let i = 1; i < L.mods.length; i++) { const p = L.mods[i], x = p.side > 0 ? p.inner : p.inner - 0.6; collar(ctx, x, x + 0.6, 1.6, k); }
  // the processing column vents a little now and then; lit windows along the crew modules
  for (const p of L.mods) if (p.m === 'column') for (const v of columnVents(p.lvl)) vapor(ctx, p.x + v.x, -9.4, k, 0.6, 7, 0.5, 4);
  if (SPINE === 'truss') trussWalker(ctx, tl + 1, tl + 12, ty - 0.75, k, 4);
  // the hub drum (it turns with the ring, on bearings at both ends) and a short tunnel to the last module, then the
  // near half of the ring with its spokes, windows sliding round as it spins
  collar(ctx, L.left - 0.6, L.left, 1.6, k);
  cylH(ctx, ringX - J_DRUM / 2, 0, J_DRUM, 3.4, mix(C.bone, C.steel, 0.35), k, { seg: 1.2, end: 'both' });
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 5; i++) { const ph = ((spin * 3 + i / 5) % 1); ctx.fillRect((ringX - J_DRUM / 2 + 0.4 + ph * (J_DRUM - 0.8)) * k, -1.7 * k, lw(k, 0.12), 3.4 * k); }
  for (const x of [ringX - J_DRUM / 2, ringX + J_DRUM / 2 - 0.35]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect(x * k, -2 * k, 0.35 * k, 4 * k); }
  // the docking boom: out through the ring's middle to a collar clear of it, where the tug and its pod berth (they
  // used to berth inside the ring, overlapping it)
  cylH(ctx, ringX - J_DRUM / 2 - 4.2, 0, 4.2, 1.5, C.steel, k, { seg: 1.4 }); cylH(ctx, ringX - J_DRUM / 2 - 5, 0, 0.8, 2.4, C.graphite, k);
  alphaRing(ctx, ringX, J_RX, J_RY, J_TUBE, k, spin, true);
  stencil(ctx, 'HAB RING', ringX, J_RY + 2.6, k, 0.7, [190, 190, 186], 0.6, 'center');
  if (SPINE === 'truss' || SPINE === 'backbone') { navLight(ctx, tl - 0.4, ty, k, 'red', t, 0); navLight(ctx, tr + 0.4, ty, k, 'green', t, 1); } else navLight(ctx, SPINE === 'train' ? L.right + 13.4 : 0, SPINE === 'train' ? 0 : -27.4, k, 'green', t, 1); navLight(ctx, 0, ty - 0.8, k, 'strobe', t, 0.5);
  mark(ctx, (L.left + L.right) / 2 - 6.2, -3.6, 0.9, k); stencil(ctx, 'JOVUS REFINERY · GF-04', (L.left + L.right) / 2, -3.6, k, 0.65, [200, 196, 186], 0.8, 'center');
}

// ---------------------------------------------------------------- Aurelia skyhook
// a small station hung on a tether: the hub is a tether-reel node with modules on its sides, a truss and solar arrays
// like any station; below, the tether drops into the cloud tops to a scoop; above, a ballast cage balances it
// the skyhook's sections: the reel node in the middle, habitats, labs and tanks either side (the skimmer is the scoop
// on the tether, which grows from one hull to three)
const SKY_NODE = 3.4;
export function skyLayout(mods, pop = 0) {
  const groups = orbGroups(mods).filter(g => g.m !== 'skimmer'), out = [{ m: 'hub', x: 0, w: SKY_NODE * 2, lvl: orbHubLevel(pop), idxs: [0], side: 0 }];
  let right = SKY_NODE, left = -SKY_NODE;
  groups.forEach((g, j) => { const w = (ORB_W[g.m] || [6, 6, 6, 6, 6])[g.lvl - 1], gap = 0.8;
    if (j % 2 === 0) { out.push({ ...g, w, x: right + gap + w / 2, inner: right, side: 1 }); right += gap + w; }
    else { out.push({ ...g, w, x: left - gap - w / 2, inner: left, side: -1 }); left -= gap + w; } });
  const sk = orbGroups(mods).find(g => g.m === 'skimmer');
  return { mods: out, left, right, scoop: sk ? sk.lvl : 1, scoopIdxs: sk ? sk.idxs : [] };
}
export const scoopXs = L => L >= 5 ? [-14, 0, 14] : L >= 3 ? [-7.5, 7.5] : [0];
export function skyhookExtent3(mods, tip = 60, pop = 0) { const L = skyLayout(mods, pop), sw = scoopXs(L.scoop); return { left: Math.min(-26, L.left - 24, sw[0] - 10), right: Math.max(26, L.right + 24, sw[sw.length - 1] + 10), top: -34, bottom: tip + 10 }; }
export function drawSkyhook3(ctx, mods, k, t, o = {}) {
  const tip = o.tether ?? 60, SC = skyLayout(mods, o.pop || 0).scoop, SX = scoopXs(SC);
  const sway = Math.sin(t * 0.2) * 1.2;
  // the tether: a flat braided band, down to the scoop and up to the ballast
  // the tether: a braided band, a darker edge and a lit edge, with marker sleeves every so often
  const band = (y0, y1, x1) => { const path = () => { ctx.beginPath(); ctx.moveTo(0, y0 * k); ctx.quadraticCurveTo(x1 * 0.4 * k, (y0 + y1) / 2 * k, x1 * k, y1 * k); };
    ctx.strokeStyle = rgba([120, 116, 108]); ctx.lineWidth = Math.max(1.2, 0.42 * k); path(); ctx.stroke();
    ctx.strokeStyle = rgba([206, 200, 186]); ctx.lineWidth = Math.max(0.6, 0.16 * k); ctx.save(); ctx.translate(-0.1 * k, 0); path(); ctx.stroke(); ctx.restore();
    if (detail(k) > 0.2) { ctx.setLineDash([lw(k, 0.3), lw(k, 0.5)]); ctx.strokeStyle = 'rgba(60,58,54,0.5)'; ctx.lineWidth = Math.max(0.5, 0.3 * k); path(); ctx.stroke(); ctx.setLineDash([]); }
    for (let f = 0.2; f < 1; f += 0.25) { const yy = y0 + (y1 - y0) * f, xx = x1 * f * f; ctx.fillStyle = rgba(C.orange); ctx.fillRect((xx - 0.35) * k, (yy - 0.25) * k, 0.7 * k, 0.5 * k); } };
  band(4, tip - 3.6, sway); band(-3.6, -28, 0);
  // the climber: it rides down to the scoop, waits there while its tank fills, climbs back up with it full, and waits
  // at the hub while it is emptied (it used to ride down and then reappear at the top). Eased at both ends of the run.
  { const C0 = 72, dw = 7, run = C0 / 2 - dw, e = ((t % C0) + C0) % C0;
    const ease = u => u * u * (3 - 2 * u), yT = 8, yB = tip - 7;
    const f = e < dw ? 0 : e < dw + run ? ease((e - dw) / run) : e < 2 * dw + run ? 1 : 1 - ease((e - 2 * dw - run) / run);
    const up = e >= 2 * dw + run, full = up || (e >= dw + run && e < 2 * dw + run && (e - dw - run) > dw * 0.5);
    const y = yT + f * (yB - yT), x = sway * Math.pow(y / tip, 2), moving = (e >= dw && e < dw + run) || up;
    ctx.save(); ctx.translate(x * k, y * k);
    // grip wheels clamped on the tether, above and below the cabin (turning while it moves)
    const spinW = moving ? t * (up ? -6 : 6) : 0;
    for (const wy of [-2.3, 2.3]) for (const sd of [-1, 1]) { ctx.fillStyle = rgba(C.graphite); ctx.beginPath(); ctx.arc(sd * 0.45 * k, wy * k, 0.42 * k, 0, Math.PI * 2); ctx.fill();
      if (detail(k) > 0.3) { ctx.strokeStyle = 'rgba(200,200,196,0.6)'; ctx.lineWidth = lw(k, 0.06); ctx.beginPath(); const a = spinW * sd; ctx.moveTo(sd * 0.45 * k, wy * k); ctx.lineTo((sd * 0.45 + Math.cos(a) * 0.38) * k, (wy + Math.sin(a) * 0.38) * k); ctx.stroke(); } }
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-0.9 * k, -2.5 * k, 1.8 * k, 0.4 * k); ctx.fillRect(-0.9 * k, 2.1 * k, 1.8 * k, 0.4 * k);       // the wheel yokes
    // the cabin: a framed box with a lit window band, the program stripe and a little antenna
    block(ctx, -1.25, -1.6, 2.5, 3.2, C.bone, k);
    ctx.fillStyle = rgba(C.steelD, 0.55); ctx.fillRect(-1.25 * k, -1.6 * k, 0.18 * k, 3.2 * k); ctx.fillRect(1.07 * k, -1.6 * k, 0.18 * k, 3.2 * k);
    ctx.fillStyle = 'rgba(242,194,122,0.85)'; for (let i = 0; i < 3; i++) ctx.fillRect((-0.85 + i * 0.62) * k, -1.05 * k, 0.4 * k, 0.5 * k);
    ctx.fillStyle = rgba(C.orange); ctx.fillRect(-1.25 * k, 0.05 * k, 2.5 * k, Math.max(1, 0.18 * k));
    ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.08); ctx.beginPath(); ctx.moveTo(0.8 * k, -1.6 * k); ctx.lineTo(1.1 * k, -2.6 * k); ctx.stroke();
    // its tank slung below: frosted and full climbing up with the He-3, plain and empty going down
    { const ty0 = 0.5, tg = ctx.createLinearGradient(-0.9 * k, 0, 0.9 * k, 0); const c = full ? [214, 226, 232] : [150, 154, 160];
      tg.addColorStop(0, rgba(mix(c, [0, 0, 0], 0.3))); tg.addColorStop(0.45, rgba(c)); tg.addColorStop(1, rgba(mix(c, [0, 0, 0], 0.45)));
      ctx.fillStyle = tg; ctx.beginPath(); ctx.ellipse(0, (ty0 + 0.6) * k, 0.85 * k, 0.55 * k, 0, 0, Math.PI * 2); ctx.fill(); }
    navLight(ctx, -1.25, -1.6, k, 'strobe', t, 2);
    ctx.restore(); }
  // ballast cage at the top
  { const y = -30; ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.2); ctx.strokeRect(-3.4 * k, (y - 3) * k, 6.8 * k, 6 * k);
    for (const [dx, dy] of [[-1.6, -1.4], [1.6, -1.4], [-1.6, 1.5], [1.6, 1.5]]) sphere(ctx, dx, y + dy, 1.35, mix(C.steel, C.bone, 0.25), k);
    navLight(ctx, 0, y - 3.8, k, 'strobe', t, 0); }
  // the lower end: the tether runs to a swivel and a spreader bar; two bridles carry the scoop, a lifting body skimming
  // the cloud tops nose-first (to the right, its direction of travel). Intake lip at the nose, compressor housing, the
  // tanks it fills, a heat-shield belly glowing where it bites the air, fins for trim, and its wake trailing behind.
  { const x = sway, y = tip;
    // the cloud deck it skims: soft banded tops with a little drift
    if (o.deck !== false) {
    const cg = ctx.createLinearGradient(0, (y + 2.2) * k, 0, (y + 9) * k); cg.addColorStop(0, 'rgba(226,206,170,0)'); cg.addColorStop(0.35, 'rgba(226,206,170,0.35)'); cg.addColorStop(1, 'rgba(190,160,120,0.55)');
    const DW = Math.max(30, SX[SX.length - 1] + 16); ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo((x - DW) * k, (y + 3.6) * k);
    for (let xx = -DW; xx <= DW; xx += 2) ctx.lineTo((x + xx) * k, (y + 3.4 + Math.sin(xx * 0.35 + t * 0.6) * 0.5 + Math.sin(xx * 0.9 - t) * 0.25) * k);
    for (let xx = DW; xx >= -DW; xx -= 2) ctx.lineTo((x + xx) * k, (y + 3.6 + 5.4 * Math.sqrt(Math.max(0, 1 - (xx / DW) ** 2))) * k); ctx.closePath(); ctx.fill();
    }
    ctx.save(); ctx.translate(x * k, y * k);
    // swivel and spreader bar
    // (one hull at first; a second at level 3 and a third at 5, the spreader widening to carry them)
    const sp0 = SX[0] - 4.6, sp1 = SX[SX.length - 1] + 4.6;
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect(-0.5 * k, -3.6 * k, 1 * k, 1.2 * k); ctx.fillRect(sp0 * k, -2.5 * k, (sp1 - sp0) * k, 0.45 * k);
    if (SX.length > 1) { ctx.fillStyle = rgba(C.orange); for (const hx of SX) ctx.fillRect((hx - 0.3) * k, -2.6 * k, 0.6 * k, 0.65 * k); }
    ctx.strokeStyle = rgba([172, 166, 152]); ctx.lineWidth = Math.max(1, 0.16 * k); ctx.beginPath();
    SX.forEach((hx, hi) => { const hy = hi % 2 ? 1.8 : 0; for (const s2 of [-1, 1]) { ctx.moveTo((hx + s2 * 4.4) * k, -2.1 * k); ctx.lineTo((hx + s2 * 3.4) * k, (hy - 0.6) * k); } }); ctx.stroke();
    SX.forEach((hx, hi) => { ctx.save(); ctx.translate(hx * k, (hi % 2 ? 1.8 : 0) * k);
    // wake: heated streaks trailing behind (to the left)
    for (let i = 0; i < 6; i++) { const ph = ((t * 0.8 + i / 6) % 1), wy = 0.6 + (i % 3) * 0.35; const wg = ctx.createLinearGradient(-6 * k, 0, (-6 - 10 * (0.5 + ph)) * k, 0);
      wg.addColorStop(0, `rgba(255,170,110,${0.35 * (1 - ph)})`); wg.addColorStop(1, 'rgba(255,170,110,0)'); ctx.fillStyle = wg; ctx.fillRect((-6 - 10 * (0.5 + ph)) * k, wy * k, 10 * (0.5 + ph) * k, Math.max(1, 0.18 * k)); }
    // the lifting body: flat underside, rounded nose at the right, a tapered tail at the left
    const bg = ctx.createLinearGradient(0, -1.2 * k, 0, 1.4 * k); bg.addColorStop(0, rgba(shade(C.bone, 1.03))); bg.addColorStop(0.6, rgba(shade(C.bone, 0.85))); bg.addColorStop(1, rgba(shade(C.bone, 0.6)));
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(-6.2 * k, -0.3 * k); ctx.lineTo(-4 * k, -1.2 * k); ctx.lineTo(4.2 * k, -1.2 * k); ctx.quadraticCurveTo(6.6 * k, -1.1 * k, 6.6 * k, 0.2 * k); ctx.lineTo(6.2 * k, 1 * k); ctx.lineTo(-5.6 * k, 1 * k); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(C.carbon); ctx.beginPath(); ctx.moveTo(-5.6 * k, 0.8 * k); ctx.lineTo(6.2 * k, 0.8 * k); ctx.lineTo(5.8 * k, 1.4 * k); ctx.lineTo(-5 * k, 1.4 * k); ctx.closePath(); ctx.fill();           // heat-shield belly
    const hg = ctx.createLinearGradient(0, 1.1 * k, 0, 2.4 * k); hg.addColorStop(0, 'rgba(255,150,80,0.6)'); hg.addColorStop(1, 'rgba(255,150,80,0)'); ctx.fillStyle = hg; ctx.fillRect(-3 * k, 1.1 * k, 9 * k, 1.3 * k);
    ctx.fillStyle = 'rgba(255,190,120,0.9)'; ctx.fillRect(2 * k, 1.3 * k, 4 * k, Math.max(1, 0.1 * k));
    ctx.fillStyle = '#0a0a0b'; ctx.beginPath(); ctx.moveTo(6.6 * k, -0.2 * k); ctx.lineTo(5.2 * k, -0.1 * k); ctx.lineTo(5.2 * k, 0.5 * k); ctx.lineTo(6.4 * k, 0.6 * k); ctx.closePath(); ctx.fill();   // intake mouth
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect(4.9 * k, -0.4 * k, 0.3 * k, 1.1 * k);
    if (detail(k) > 0.3) { ctx.fillStyle = 'rgba(0,0,0,0.14)'; for (const xx of [-3, -0.5, 2]) ctx.fillRect(xx * k, -1.2 * k, lw(k, 0.06), 2 * k); }
    // on top: the compressor housing, two He-3 dewars, a radiator fin
    block(ctx, 0.6, -2.4, 3, 1.2, mix(C.graphite, C.steel, 0.4), k);
    for (const dx of [-2.6, -1]) { ctx.fillStyle = rgba(mix(C.silver, C.bone, 0.3)); ctx.beginPath(); ctx.ellipse(dx * k, -1.8 * k, 0.7 * k, 0.6 * k, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = rgba(C.he3, 0.9); ctx.fillRect((dx - 0.7) * k, -1.85 * k, 1.4 * k, Math.max(1, 0.12 * k)); }
    radiator(ctx, -5.2, -3, 1.4, 1.8, k, { root: 'bottom' });
    // trim fins at the tail, nav lights
    ctx.fillStyle = rgba(shade(C.bone, 0.8)); ctx.beginPath(); ctx.moveTo(-5.4 * k, -0.6 * k); ctx.lineTo(-6.8 * k, -2.2 * k); ctx.lineTo(-5.9 * k, -2.2 * k); ctx.lineTo(-4.4 * k, -0.9 * k); ctx.closePath(); ctx.fill();
    navLight(ctx, -6.4, -2.3, k, 'strobe', t, 0.4); navLight(ctx, 6.2, -1, k, 'green', t, 0);
    if (SC === 2 || SC >= 4) for (const dx of [2.2, 3.6]) { ctx.fillStyle = rgba(mix(C.silver, C.bone, 0.3)); ctx.beginPath(); ctx.ellipse(dx * k, -2.9 * k, 0.6 * k, 0.5 * k, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = rgba(C.he3, 0.9); ctx.fillRect((dx - 0.6) * k, -2.95 * k, 1.2 * k, Math.max(1, 0.1 * k)); }   // extra dewars
    stencil(ctx, `SCOOP ${hi + 1}`, -2.2, 0.2, k, 0.45, [80, 80, 80], 0.8, 'center');
    ctx.restore(); });
    ctx.restore(); }
  // the station: truss with classic arrays, the reel node at the centre, each kind's section either side
  const ty = -6, SL = skyLayout(mods, o.pop || 0);
  const te = Math.max(18, SL.right + 5), tw = Math.max(18, -SL.left + 5);
  const pyX = p => p.x - p.side * (p.w / 2 - 1.1);
  for (const p of SL.mods) if (p.m !== 'hub') collarL(ctx, p.side > 0 ? p.inner : p.inner - 0.8, p.side > 0 ? p.inner + 0.8 : p.inner, 1.5, k);
  if (SPINE === 'truss' || SPINE === 'backbone') {
    radiator(ctx, -6, ty - 6.8, 2, 5.4, k, { root: 'bottom' }); radiator(ctx, 4, ty - 6.8, 2, 5.4, k, { root: 'bottom' });
    if (SPINE === 'truss') { boxTruss(ctx, -tw, te, ty, k); pylon(ctx, 0, ty + 0.75, -3.4, k); for (const p of SL.mods) if (p.m !== 'hub') pylon(ctx, pyX(p), ty + 0.75, p.m === 'hab' ? -2.1 : -1.3, k); }
    else { tunnelV(ctx, 1.6, ty + 1, -3.4, k); for (const p of SL.mods) if (p.m !== 'hub') tunnelV(ctx, pyX(p), ty + 1, p.m === 'hab' ? -2.1 : -1.3, k); backbone(ctx, -tw, te, ty, k); }
    for (const x of [-tw + 2, te - 2]) wings(ctx, x, ty, k, 9, 1.5);
    if (SPINE === 'truss') trussWalker(ctx, 6, te - 4, ty - 0.75, k, 9);
  } else {
    bodyRadiators(ctx, SL.mods, k, 0, false);
    if (SPINE === 'train') { for (const sd of [-1, 1]) { const e = sd > 0 ? SL.right : SL.left; boom(ctx, e, e + sd * 9, 0, k); wings(ctx, e + sd * 8.4, 0, k, 9.5, 1.6); navLight(ctx, e + sd * 9.4, 0, k, sd > 0 ? 'green' : 'red', t, sd > 0 ? 1 : 0); } }
    else { boomV(ctx, 1.5, -3.6, -24, k, 1); for (const y of [-12, -19]) wingsH(ctx, 1.5, y, k, 12, 1.6); radiator(ctx, 2.2, -9, 1.6, 2.6, k, { root: 'bottom' }); }
  }
  for (const p of SL.mods) if (p.m !== 'hub') { ctx.save(); ctx.translate(p.x * k, 0); drawOrbLevel(ctx, p.m, p.lvl, k, t); ctx.restore(); }
  { ctx.save(); hubExtras(ctx, SL.mods[0].lvl, k, t, 3.6); ctx.restore(); }
  // the reel node: a squat drum with the tether spools top and bottom
  cylV(ctx, 0, 3.4, 6.8, 6.8, C.bone, k, { seg: 1.7 });
  for (const y of [-3.9, 3.4]) { ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-3.6 * k, y * k, 7.2 * k, 0.6 * k);
    // the spool turning as the climber's tether pays out: moving stripes across the drum's flange
    ctx.fillStyle = 'rgba(200,196,186,0.5)'; for (let i = 0; i < 6; i++) { const ph = ((t * 0.12 + i / 6) % 1); ctx.fillRect((-3.4 + ph * 6.8) * k, y * k, lw(k, 0.15), 0.6 * k); } }
  stripe(ctx, -3.4, 1.8, 6.8, 0.18, k); windows(ctx, -2.4, -1.4, 4, 1.3, k, 0.5, 0.4, 5);
  mark(ctx, 0, -2.6, 0.9, k); stencil(ctx, 'AURELIA SKYHOOK', 0, 0.6, k, 0.55, [70, 66, 60], 0.8, 'center');
  if (SPINE === 'truss' || SPINE === 'backbone') { navLight(ctx, -tw - 0.4, ty, k, 'red', t, 0); navLight(ctx, te + 0.4, ty, k, 'green', t, 1); }
}

// v8: traffic and moving parts around it
export function drawJovus3(ctx, mods, k, t, pop = 0) {
  drawJovus3_(ctx, mods, k, t, pop);
  if (style() >= 9) { const T = time(); 
    const Lj = jovusLayout3(mods, pop), dx = Lj.left - 0.6 - J_DRUM - 5.2, r = dockRun(T, { from: [Lj.left - 60, 26], near: [dx - 10, 0], dock: [dx - 2.4, 0], away: [Lj.left - 70, -30], hold: 12 });
    const fill = r.phase === 'hold' ? r.u : r.phase === 'back' || r.phase === 'out' ? 1 : 0;
    ctx.save(); ctx.globalAlpha *= r.fade; pod(ctx, r.x + 2.4, r.y, k, 0, 1);
    ctx.fillStyle = 'rgba(216,164,74,0.9)'; ctx.fillRect((r.x + 1.1) * k, (r.y - 0.12) * k, 2.6 * fill * k, Math.max(1, 0.24 * k));
    tug(ctx, r.x, r.y, k, 0, 1); ctx.restore();
    if (r.phase === 'hold') vapor(ctx, dx - 0.2, -0.6, k, 0.4, 3, 0.3, 3); }
  else if (style() >= 8) { const T = time(); const a = T * 0.06; tug(ctx, Math.cos(a) * 30, -16 + Math.sin(a) * 5, k, 0.15 * Math.sin(a), 1); const u = (T * 0.04) % 1; tug(ctx, -40 + u * 80, 14, k, 0, 0.8); }
}

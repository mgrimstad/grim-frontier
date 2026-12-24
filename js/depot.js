// Grim Frontier: the geodesic depot. A sphere of hexagonal panels seen in true perspective, each lit by the sun with
// its seams, rivets and fittings; what it holds fills recessed bays (a Construction Dock is an open, floodlit hangar
// bay); a structural belt round its middle; raised port bosses fore and aft with pressurised necks, berthing latches
// and docking collars. The station's storage yard is one (its stores are the bays), and the Ark carries one on its bow
// for the stockpile it leaves with.
//
// Everything is sized in depot units (the station's metres: R = 18), scaled by u = pixels per unit, so the same
// sphere draws at any size. Coordinates: x along the spine, y up (drawn at -y).

export const DEPOT_R = 18, DEPOT_NECK = 3.4, CORE_D = 5.75;
const deg = Math.PI / 180;
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// the panel cells: rows of latitude, cells spaced to keep their size, alternate rows offset (hex packing); and the
// bays among them: front cells away from the belt, nearest the middle first (filled in that order)
let CELLS = null;
function cells() {
  if (CELLS) return CELLS;
  const out = [], step = 21 * deg;
  for (let row = -4; row <= 4; row++) {
    const lat = row * step * 0.87; if (Math.abs(lat) > 82 * deg) continue;
    const n = Math.max(1, Math.round(2 * Math.PI * Math.cos(lat) / step)), off = (row & 1) * 0.5;
    for (let j = 0; j < n; j++) {
      const lon = ((j + off) / n) * 2 * Math.PI - Math.PI, z = Math.cos(lat) * Math.cos(lon);
      if (z < -0.05) continue;
      out.push({ lat, lon, z, id: row * 100 + j, sz: step * 0.66, x: Math.cos(lat) * Math.sin(lon), y: Math.sin(lat) });
    }
  }
  out.sort((a, b) => a.z - b.z);
  const bays = out.filter(c => c.z > 0.42 && Math.abs(c.lat) > 9 * deg).sort((a, b) => (1 - a.z) + Math.abs(a.lat) * 0.15 - ((1 - b.z) + Math.abs(b.lat) * 0.15));
  return (CELLS = { all: out, bays });
}
// where bay j sits, on a unit sphere (x along the spine, y up), and how many bays there are
export const bayAt = j => { const b = cells().bays[Math.min(j, cells().bays.length - 1)]; return { x: b.x, y: b.y }; };
export const BAYS = () => cells().bays.length;

const KIND = {
  silo: { door: [196, 186, 166], stripe: [214, 112, 58], lamp: [255, 170, 90] },
  he3t: { door: [222, 228, 232], stripe: [96, 176, 206], lamp: [120, 220, 255] },
  vault: { door: [92, 97, 106], stripe: [214, 172, 56], lamp: [255, 196, 80] },
  fuel: { door: [190, 184, 172], stripe: [176, 64, 48], lamp: [255, 120, 90] },
  cryo: { door: [214, 222, 226], stripe: [110, 186, 140], lamp: [150, 255, 190] } };
const BASE = [206, 202, 192];
const LT = (() => { const v = [-0.55, 0.62, 0.56], l = Math.hypot(...v); return v.map(c => c / l); })();       // the sun: upper left, toward us
const cylG = (ctx, x, y, w, h, c, nc) => {       // a horizontal cylinder in the station's hull shading
  const g = ctx.createLinearGradient(0, y, 0, y + h), m = (c, f) => c.map(v => Math.round(v * f));
  g.addColorStop(0, nc(m(c, 1.12).map(v => Math.min(255, v)))); g.addColorStop(0.3, nc(c)); g.addColorStop(0.72, nc(m(c, 0.7))); g.addColorStop(1, nc(m(c, 0.42)));
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
};

// draw the sphere centred at (X, 0) px, radius R px. o: { t, nc (colour → css, for the night), bays: [kind | null
// (empty) | 'dock' | undefined (plain panel)], ports: [-1, 1] (which sides have a port), neck (units), reveal (0..1, how
// much is built, aft to fore), sel (a bay index to outline), neckAft (the aft neck's length, if not the usual) }. Returns the lights, to put down after any night darkening
// with depotLights().
export function drawGeoSphere(ctx, X, R, o) {
  const u = R / DEPOT_R, t = o.t || 0, nc = o.nc || ((c, a = 1) => `rgba(${c},${a})`), lw = v => Math.max(0.4, v * u);
  const { all, bays } = cells(), bayOf = new Map();
  (o.bays || []).forEach((m, j) => { if (j < bays.length) bayOf.set(bays[j].id, m); });
  const lamps = [], lampAt = (x, y, r, c, a) => { const m = ctx.getTransform(), p = m.transformPoint(new DOMPoint(x, y)); lamps.push([p.x, p.y, r * Math.hypot(m.a, m.b), c, a]); };
  const shade = (rgb, b) => nc(rgb.map(v => Math.max(0, Math.min(255, Math.round(v * b)))));
  const lit = c => { const sl = Math.sin(c.lat), cl = Math.cos(c.lat), N = [cl * Math.sin(c.lon), sl, cl * Math.cos(c.lon)]; return Math.max(0, N[0] * LT[0] + N[1] * LT[1] + N[2] * LT[2]); };
  const inCell = (c, fn) => {
    const sl = Math.sin(c.lat), cl = Math.cos(c.lat), so = Math.sin(c.lon), co = Math.cos(c.lon);
    ctx.save(); ctx.transform(co, 0, -sl * so, -cl, X + R * cl * so, -R * sl); ctx.scale(1, -1); fn(c, R * c.sz); ctx.restore();
  };
  const hexPath = (r, f = 1) => { ctx.beginPath(); for (let a = 0; a < 6; a++) ctx.lineTo(Math.cos(a * Math.PI / 3) * r * f, Math.sin(a * Math.PI / 3) * r * f); ctx.closePath(); };
  ctx.save();
  if (o.reveal != null && o.reveal < 1) { ctx.beginPath(); ctx.rect(X - R * 1.6, -R * 1.6, R * 3.2 * Math.max(0, o.reveal), R * 3.2); ctx.clip(); }

  // soft shadow the sphere throws behind it
  const sg = ctx.createRadialGradient(X + R * 0.12, R * 0.1, R * 0.9, X + R * 0.12, R * 0.1, R * 1.18); sg.addColorStop(0, 'rgba(0,0,0,0.35)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg; ctx.fillRect(X - R * 1.3, -R * 1.3, R * 2.6, R * 2.6);
  // the shell's base, shaded from the sun, so the gaps between panels read as depth
  const bg = ctx.createRadialGradient(X - R * 0.45, -R * 0.5, R * 0.05, X, 0, R);
  bg.addColorStop(0, nc([150, 146, 138])); bg.addColorStop(0.7, nc([96, 94, 90])); bg.addColorStop(1, nc([44, 45, 47]));
  ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(X, 0, R, 0, 7); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(X, 0, R, 0, 7); ctx.clip();
  for (const c of all) {
    const b = 0.5 + 0.62 * lit(c), m = bayOf.has(c.id) ? bayOf.get(c.id) : undefined, h = hash(c.id), j = bays.indexOf(c);
    inCell(c, (c, r) => {
      hexPath(r, 0.99); ctx.fillStyle = shade(BASE, b * (0.94 + h * 0.1)); ctx.fill();
      ctx.strokeStyle = shade([60, 60, 58], b); ctx.globalAlpha = 0.5; ctx.lineWidth = r * 0.035; ctx.stroke(); ctx.globalAlpha = 1;          // the seam
      ctx.strokeStyle = shade([255, 252, 244], Math.min(1.1, b * 1.05)); ctx.globalAlpha = 0.35; ctx.lineWidth = r * 0.06;                     // the bevel catching the light
      ctx.beginPath(); for (let a = 1; a <= 3; a++) ctx.lineTo(Math.cos(a * Math.PI / 3) * r * 0.9, Math.sin(a * Math.PI / 3) * r * 0.9); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = shade([80, 80, 78], b); for (let a = 0; a < 6; a++) { ctx.beginPath(); ctx.arc(Math.cos(a * Math.PI / 3 + Math.PI / 6) * r * 0.78, Math.sin(a * Math.PI / 3 + Math.PI / 6) * r * 0.78, r * 0.035, 0, 7); ctx.fill(); }
      if (m === undefined) {       // a plain panel: some carry a grille, an access hatch, a vent, or blanket stitching
        if (h < 0.18) { ctx.fillStyle = shade([150, 148, 140], b); ctx.fillRect(-r * 0.34, -r * 0.2, r * 0.68, r * 0.4); ctx.fillStyle = shade([60, 62, 64], b); for (let i = 0; i < 5; i++) ctx.fillRect(-r * 0.3, -r * 0.16 + i * r * 0.08, r * 0.6, r * 0.03); }
        else if (h < 0.3) { ctx.strokeStyle = shade([120, 118, 112], b); ctx.lineWidth = r * 0.04; ctx.strokeRect(-r * 0.28, -r * 0.28, r * 0.56, r * 0.56); ctx.fillStyle = shade([90, 90, 88], b); ctx.fillRect(r * 0.14, -r * 0.05, r * 0.1, r * 0.1); }
        else if (h < 0.38) { ctx.fillStyle = shade([70, 72, 76], b); ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, 7); ctx.fill(); ctx.fillStyle = shade([150, 150, 146], b); ctx.beginPath(); ctx.arc(-r * 0.04, r * 0.04, r * 0.07, 0, 7); ctx.fill(); }
        else if (h < 0.6) { ctx.fillStyle = 'rgba(0,0,0,0.07)'; ctx.fillRect(-r * 0.5, -r * 0.03, r, r * 0.06); ctx.fillRect(-r * 0.03, -r * 0.5, r * 0.06, r); }
        return;
      }
      // a bay: recessed frame, then the door, or an open floodlit hangar for a Construction Dock
      hexPath(r, 0.84); ctx.fillStyle = shade([58, 60, 64], b * 0.9); ctx.fill();
      hexPath(r, 0.78); ctx.fillStyle = shade([34, 36, 40], 1); ctx.fill();
      if (m === null) {            // empty: a closed shutter, two leaves
        hexPath(r, 0.72); ctx.fillStyle = shade([96, 98, 102], b); ctx.fill();
        ctx.fillStyle = shade([40, 42, 46], 1); ctx.fillRect(-r * 0.72, -r * 0.02, r * 1.44, r * 0.04);
        for (const y of [-0.36, 0.36]) ctx.fillRect(-r * 0.4, y * r - r * 0.015, r * 0.8, r * 0.03);
      } else if (m === 'dock') {   // open hangar: interior frames, warm floodlight, a hull section inside
        hexPath(r, 0.72); const ig = ctx.createRadialGradient(0, -r * 0.2, 0, 0, 0, r * 0.8); ig.addColorStop(0, 'rgba(255,214,150,0.55)'); ig.addColorStop(1, nc([26, 28, 32])); ctx.fillStyle = ig; ctx.fill();
        ctx.strokeStyle = shade([150, 150, 146], 0.9); ctx.lineWidth = r * 0.04; for (const y of [-0.4, 0, 0.4]) { ctx.beginPath(); ctx.moveTo(-r * 0.6, y * r); ctx.lineTo(r * 0.6, y * r); ctx.stroke(); }
        ctx.fillStyle = 'rgba(190,196,204,0.8)'; ctx.beginPath(); ctx.moveTo(-r * 0.42, -r * 0.14); ctx.lineTo(r * 0.3, -r * 0.14); ctx.lineTo(r * 0.46, 0); ctx.lineTo(r * 0.3, r * 0.14); ctx.lineTo(-r * 0.42, r * 0.14); ctx.fill();
        for (const x of [-0.5, 0.5]) lampAt(x * r, r * 0.55, r * 0.05, [255, 220, 160], 0.6 + 0.4 * Math.sin(t * 3 + x * 5 + c.id));
        lampAt(0, -r * 0.2, r * 0.5, [255, 214, 150], 0.18);
      } else bayDoor(ctx, m, r, b, shade, t, c.id, lampAt);
      if (o.sel === j) { hexPath(r, 0.9); ctx.strokeStyle = '#f06a2c'; ctx.lineWidth = r * 0.09; ctx.stroke(); }
    });
  }
  // limb darkening, and a thin sunlit rim
  const lg = ctx.createRadialGradient(X, 0, R * 0.6, X, 0, R); lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,0,0.42)'); ctx.fillStyle = lg; ctx.fillRect(X - R, -R, 2 * R, 2 * R);
  ctx.restore();
  ctx.strokeStyle = nc([255, 246, 228], 0.35); ctx.lineWidth = lw(0.22); ctx.beginPath(); ctx.arc(X, 0, R - lw(0.1), 3.3, 4.9); ctx.stroke();
  // the structural belt round the equator (seen nearly edge on), with its running lights
  const beltG = ctx.createLinearGradient(0, -R * 0.06, 0, R * 0.06); beltG.addColorStop(0, nc([170, 172, 176])); beltG.addColorStop(0.5, nc([112, 116, 122])); beltG.addColorStop(1, nc([54, 56, 60]));
  ctx.fillStyle = beltG; ctx.beginPath(); ctx.ellipse(X, 0, R * 0.998, R * 0.09, 0, 0, Math.PI); ctx.ellipse(X, 0, R * 0.998, R * 0.03, 0, Math.PI, 0, true); ctx.fill();
  for (let i = 0; i < 16; i++) { const a = 0.34 + i * (Math.PI - 0.68) / 15; lampAt(X + Math.cos(a) * R * 0.99, Math.sin(a) * R * 0.07, 0.17 * u, [255, 214, 160], 0.5 + 0.4 * Math.sin(t * 1.1 + i * 0.7)); }
  // the ports fore and aft. Each rises out of the shell as a raised boss (a flared base welded to the sphere, lit by
  // the same sun, with ring seams and bolts, the shell in its shadow round the foot), then a pressurised neck in the
  // modules' hull with seams and rivet rows, a ring of berthing latches, and a docking collar with its orange ring
  for (const sx of o.ports || [-1, 1]) {
    const ND = CORE_D * 0.7 * u, NL = (sx < 0 && o.neckAft != null ? o.neckAft : o.neck ?? DEPOT_NECK) * u, hb = ND * 0.98, ho = ND * 0.6, bo = 1.1 * u;
    const sxAt = y => X + sx * Math.sqrt(Math.max(0, R * R - y * y)), outer = X + sx * (R + bo), y0 = Math.asin(Math.min(1, hb / R));
    ctx.save(); ctx.beginPath(); ctx.arc(X, 0, R, 0, 7); ctx.clip();
    const ao = ctx.createRadialGradient(X + sx * R, 0, hb * 0.6, X + sx * R, 0, hb * 1.9); ao.addColorStop(0, 'rgba(0,0,0,0.38)'); ao.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ao; ctx.fillRect(X + sx * R - hb * 2, -hb * 2, hb * 4, hb * 4); ctx.restore();
    ctx.beginPath(); ctx.moveTo(sxAt(-hb), -hb);
    ctx.quadraticCurveTo(X + sx * (R + bo * 0.15), -ho * 1.05, outer, -ho); ctx.lineTo(outer, ho);
    ctx.quadraticCurveTo(X + sx * (R + bo * 0.15), ho * 1.05, sxAt(hb), hb);
    if (sx > 0) ctx.arc(X, 0, R, y0, -y0, true); else ctx.arc(X, 0, R, Math.PI - y0, Math.PI + y0);
    ctx.closePath();
    const bg2 = ctx.createLinearGradient(0, -hb, 0, hb); bg2.addColorStop(0, nc([240, 236, 226])); bg2.addColorStop(0.3, nc([214, 209, 198])); bg2.addColorStop(0.75, nc([150, 145, 134])); bg2.addColorStop(1, nc([92, 89, 82]));
    ctx.fillStyle = bg2; ctx.fill();
    for (const f of [0.3, 0.65]) {
      const xx = sxAt(hb) + (outer - sxAt(hb)) * f, hh = hb + (ho - hb) * Math.sqrt(f);
      ctx.strokeStyle = nc([60, 58, 54], 0.55); ctx.lineWidth = lw(0.09); ctx.beginPath(); ctx.moveTo(xx, -hh * 0.98); ctx.quadraticCurveTo(xx + sx * 0.12 * u, 0, xx, hh * 0.98); ctx.stroke();
      ctx.fillStyle = nc([70, 68, 64]); for (let q = -3; q <= 3; q++) { ctx.beginPath(); ctx.arc(xx + sx * 0.05 * u, q * hh * 0.28, lw(0.07), 0, 7); ctx.fill(); }
    }
    ctx.strokeStyle = nc([40, 40, 40], 0.6); ctx.lineWidth = lw(0.12); ctx.beginPath();
    if (sx > 0) ctx.arc(X, 0, R - lw(0.05), y0, -y0, true); else ctx.arc(X, 0, R - lw(0.05), Math.PI - y0, Math.PI + y0); ctx.stroke();
    ctx.strokeStyle = nc([255, 250, 238], 0.5); ctx.lineWidth = lw(0.1); ctx.beginPath(); ctx.moveTo(sxAt(-hb), -hb); ctx.quadraticCurveTo(X + sx * (R + bo * 0.15), -ho * 1.05, outer, -ho); ctx.stroke();
    const tip = X + sx * (R + NL), nx0 = Math.min(outer, tip), w = Math.abs(tip - outer);
    if (w > 0.5) {
      cylG(ctx, nx0, -ND / 2, w, ND, [204, 200, 190], nc);
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; for (const f of [0.34, 0.68]) ctx.fillRect(nx0 + w * f - lw(0.05), -ND / 2, lw(0.1), ND);
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; for (const f of [0.17, 0.51, 0.85]) for (const yy of [-0.34, 0.34]) { ctx.beginPath(); ctx.arc(nx0 + w * f, yy * ND, lw(0.06), 0, 7); ctx.fill(); }
      ctx.fillStyle = nc([236, 210, 90], 0.8); ctx.fillRect(nx0 + w * 0.15, -ND * 0.37, w * 0.5, lw(0.12)); for (const f of [0.15, 0.65]) ctx.fillRect(nx0 + w * f, -ND * 0.37, lw(0.12), ND * 0.06);
      ctx.fillStyle = nc([66, 70, 76]); ctx.fillRect(nx0 + w * (sx > 0 ? 0.38 : 0.5), ND * 0.1, w * 0.13, ND * 0.22);
      ctx.fillStyle = nc([140, 144, 150]); ctx.fillRect(nx0 + w * (sx > 0 ? 0.38 : 0.5), ND * 0.1, w * 0.13, lw(0.08));
      const lx = sx < 0 ? nx0 + 0.9 * u : nx0 + w - 1.3 * u;                  // the berthing latches
      ctx.fillStyle = nc([96, 100, 108]); ctx.fillRect(lx, -ND / 2 - 0.25 * u, 0.4 * u, ND + 0.5 * u);
      ctx.fillStyle = nc([58, 62, 68]); for (const yy of [-0.42, -0.14, 0.14, 0.42]) ctx.fillRect(lx - 0.05 * u, yy * ND - 0.18 * u, 0.5 * u, 0.36 * u);
      const cxl = sx < 0 ? tip : tip - 0.8 * u, CD = CORE_D * u;              // the docking collar, its orange ring
      const cg = ctx.createLinearGradient(cxl, 0, cxl + 0.8 * u, 0); cg.addColorStop(0, nc([50, 54, 60])); cg.addColorStop(0.45, nc([128, 134, 142])); cg.addColorStop(1, nc([60, 64, 70]));
      ctx.fillStyle = cg; ctx.fillRect(cxl, -CD / 2, 0.8 * u, CD);
      ctx.fillStyle = '#f06a2c'; ctx.fillRect(cxl + 0.3 * u, -CD / 2, lw(0.15), CD);
    }
  }
  // handrails across the upper shell, thruster blocks at four points on the limb
  ctx.strokeStyle = nc([236, 210, 90], 0.75); ctx.lineWidth = lw(0.12);
  for (const [a0, a1, rr] of [[3.5, 4.3, 0.93], [5.0, 5.7, 0.9]]) { ctx.beginPath(); ctx.arc(X, 0, R * rr, a0, a1); ctx.stroke(); }
  for (const a of [225, 315, 135, 45].map(d => d * deg)) {
    ctx.save(); ctx.translate(X + Math.cos(a) * R, Math.sin(a) * R); ctx.rotate(a);
    ctx.fillStyle = nc([96, 100, 106]); ctx.fillRect(-0.2 * u, -0.9 * u, 1.1 * u, 1.8 * u);
    ctx.fillStyle = nc([50, 52, 56]); for (const q of [-0.6, 0.6]) { ctx.beginPath(); ctx.moveTo(0.9 * u, q * u - 0.25 * u); ctx.lineTo(1.5 * u, q * u - 0.4 * u); ctx.lineTo(1.5 * u, q * u + 0.4 * u); ctx.lineTo(0.9 * u, q * u + 0.25 * u); ctx.fill(); }
    ctx.restore();
  }
  // on top (unless o.mast is false): a sensor mast with a whip antenna and a small dish; a beacon
  if (o.mast !== false) {
  const tx = X - R * 0.18, ty = -R * 0.985;
  ctx.fillStyle = nc([150, 152, 156]); ctx.fillRect(tx - 0.25 * u, ty - 3.2 * u, 0.5 * u, 3.4 * u);
  ctx.strokeStyle = nc([200, 202, 206]); ctx.lineWidth = lw(0.08); ctx.beginPath(); ctx.moveTo(tx, ty - 3.2 * u); ctx.lineTo(tx - 0.6 * u, ty - 6.2 * u); ctx.stroke();
  ctx.save(); ctx.translate(tx + 0.25 * u, ty - 2.6 * u); ctx.rotate(-0.5);
  ctx.fillStyle = nc([222, 222, 218]); ctx.beginPath(); ctx.ellipse(1.1 * u, 0, 0.45 * u, 1.5 * u, 0, 0, 7); ctx.fill();
  ctx.fillStyle = nc([150, 150, 146]); ctx.beginPath(); ctx.ellipse(1.25 * u, 0, 0.25 * u, 1.2 * u, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = nc([180, 180, 176]); ctx.lineWidth = lw(0.07); ctx.beginPath(); ctx.moveTo(1.1 * u, 0); ctx.lineTo(2.3 * u, 0); ctx.stroke(); ctx.restore();
  const bx = X + R * 0.3, bY = -R * 0.955; ctx.fillStyle = nc([120, 124, 130]); ctx.fillRect(bx - 0.4 * u, bY - 1.4 * u, 0.8 * u, 1.5 * u);
  if (Math.sin(t * 2.6) > 0.6) lampAt(bx, bY - 1.6 * u, 0.3 * u, [255, 90, 60], 1); else { ctx.fillStyle = '#4a1810'; ctx.beginPath(); ctx.arc(bx, bY - 1.6 * u, 0.3 * u, 0, 7); ctx.fill(); }
  }
  ctx.restore();
  return lamps;
}

// a bay's door: two leaves meeting in the middle, a painted stripe band in the kind's colour (hazard chevrons on the
// vault), stencils, a little grime, a blinking status lamp, and He-3's cold
function bayDoor(ctx, m, r, b, shade, t, id, lampAt) {
  const K = KIND[m] || KIND.silo, hexPath = (f) => { ctx.beginPath(); for (let a = 0; a < 6; a++) ctx.lineTo(Math.cos(a * Math.PI / 3) * r * f, Math.sin(a * Math.PI / 3) * r * f); ctx.closePath(); };
  hexPath(0.72); const dg = ctx.createLinearGradient(-r, r, r, -r); dg.addColorStop(0, shade(K.door, b * 0.82)); dg.addColorStop(1, shade(K.door, b * 1.04)); ctx.fillStyle = dg; ctx.fill();
  ctx.save(); hexPath(0.72); ctx.clip();
  ctx.fillStyle = shade(K.stripe, Math.max(0.5, b)); ctx.fillRect(-r, r * 0.3, r * 2, r * 0.16);
  if (m === 'vault') { ctx.fillStyle = shade([24, 24, 24], 1); for (let x = -r; x < r; x += r * 0.16) { ctx.beginPath(); ctx.moveTo(x, r * 0.3); ctx.lineTo(x + r * 0.08, r * 0.3); ctx.lineTo(x + r * 0.16, r * 0.46); ctx.lineTo(x + r * 0.08, r * 0.46); ctx.fill(); } }
  ctx.fillStyle = shade([30, 30, 32], 1); ctx.globalAlpha = 0.55;
  for (let i = 0; i < 4; i++) ctx.fillRect(-r * 0.46 + i * r * 0.12, -r * 0.44, r * 0.08, r * 0.1);
  ctx.fillRect(-r * 0.46, -r * 0.28, r * 0.3, r * 0.05); ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-r * 0.015, -r, r * 0.03, r * 2);
  ctx.fillStyle = `rgba(255,255,255,${0.12 * b})`; ctx.fillRect(-r * 0.7, -r * 0.6, r * 0.6, r * 0.06);
  const gg = ctx.createLinearGradient(0, -r * 0.7, 0, r * 0.7); gg.addColorStop(0, 'rgba(40,34,26,0.18)'); gg.addColorStop(0.5, 'rgba(40,34,26,0)'); ctx.fillStyle = gg; ctx.fillRect(-r, -r, 2 * r, 2 * r);
  ctx.restore();
  if (lampAt) lampAt(r * 0.44, -r * 0.4, r * 0.055, K.lamp, 0.65 + 0.35 * Math.sin(t * 2 + id));
  if (m === 'he3t') { const cg = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 0.9); cg.addColorStop(0, 'rgba(150,220,245,0.18)'); cg.addColorStop(1, 'rgba(150,220,245,0)'); ctx.fillStyle = cg; hexPath(0.9); ctx.fill(); }
}

// a store on its way in: its bay cassette, a short hexagonal prism (seen side on, at r px across), doors facing out
export function bayCassette(ctx, m, r, t) {
  const K = KIND[m] || KIND.silo, shade = (rgb, b) => `rgb(${rgb.map(v => Math.max(0, Math.min(255, Math.round(v * b))))})`, d = r * 0.55;
  if (m === 'dock') {        // a Construction Dock arrives as its frame, folded
    ctx.fillStyle = shade([150, 154, 160], 1); ctx.fillRect(-d, -r * 0.86, d * 2, r * 1.72);
    ctx.strokeStyle = shade([70, 74, 80], 1); ctx.lineWidth = r * 0.06; ctx.beginPath(); ctx.moveTo(-d, -r * 0.86); ctx.lineTo(d, r * 0.86); ctx.moveTo(d, -r * 0.86); ctx.lineTo(-d, r * 0.86); ctx.stroke();
    return;
  }
  const g = ctx.createLinearGradient(0, -r * 0.86, 0, r * 0.86); g.addColorStop(0, shade(K.door, 1.08)); g.addColorStop(0.4, shade(K.door, 0.95)); g.addColorStop(1, shade(K.door, 0.55));
  ctx.fillStyle = g; ctx.fillRect(-d, -r * 0.86, d * 2, r * 1.72);                                   // the prism's side
  ctx.fillStyle = shade(K.door, 0.75); ctx.fillRect(-d, -r * 0.86, d * 0.25, r * 1.72);              // a facet edge
  ctx.fillStyle = shade(K.stripe, 1); ctx.fillRect(-d, r * 0.2, d * 2, r * 0.16);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(d - r * 0.08, -r * 0.86, r * 0.08, r * 1.72);      // the door face, edge on
  ctx.fillStyle = shade([70, 74, 80], 1); for (const y of [-0.6, 0.6]) ctx.fillRect(-d - r * 0.08, y * r - r * 0.08, r * 0.08, r * 0.16);   // latches
  ctx.fillStyle = `rgba(${K.lamp},${0.6 + 0.4 * Math.sin(t * 6)})`; ctx.fillRect(-d * 0.6, -r * 0.7, r * 0.12, r * 0.12);
}

// put the lights down (after any night darkening): a lit point with a soft halo
export function depotLights(ctx, lamps) {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const [x, y, r, c, a] of lamps) {
    const hr = r * 3.2, g = ctx.createRadialGradient(x, y, 0, x, y, hr); g.addColorStop(0, `rgba(${c},${(a * 0.45).toFixed(2)})`); g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g; ctx.fillRect(x - hr, y - hr, 2 * hr, 2 * hr);
    if (r < 20) { ctx.fillStyle = `rgba(${c},${a.toFixed(2)})`; ctx.beginPath(); ctx.arc(x, y, Math.max(0.8, r), 0, 7); ctx.fill(); }
  }
  ctx.restore();
}

// a cargo tender: the short-haul tug that carries one bay's cassette between the station depot and the Ark's depots.
// Drawn at the origin, nose to +x, sized by cr (the cassette's radius in pixels). kind: the cassette it carries (null:
// empty clamps), burn: 0..1 main engine, cas: 0..1 how much of the cassette is still on the clamps (it goes into the bay)
export function drawTender(ctx, cr, kind, t, o = {}) {
  const nc = o.nc || (c => `rgb(${c.map(v => Math.max(0, Math.min(255, Math.round(v))))})`), L = cr * 2.6, H = cr * 0.62;
  const x0 = -L - cr * 0.7, burn = o.burn || 0, cas = o.cas == null ? 1 : o.cas;
  // engine glow behind the bell
  if (burn > 0.02) { const g = ctx.createRadialGradient(x0 - cr * 0.5, 0, 0, x0 - cr * 0.5, 0, cr * (1.2 + burn)); g.addColorStop(0, `rgba(255,236,200,${0.9 * burn})`); g.addColorStop(0.4, `rgba(255,170,90,${0.45 * burn})`); g.addColorStop(1, 'rgba(255,140,60,0)'); ctx.fillStyle = g; ctx.fillRect(x0 - cr * 3, -cr * 2, cr * 3.4, cr * 4); }
  // the bell
  ctx.fillStyle = nc([70, 72, 78]); ctx.beginPath(); ctx.moveTo(x0 + cr * 0.35, -H * 0.38); ctx.lineTo(x0 - cr * 0.15, -H * 0.62); ctx.lineTo(x0 - cr * 0.15, H * 0.62); ctx.lineTo(x0 + cr * 0.35, H * 0.38); ctx.fill();
  // the hull: a short pressurised cylinder, then the propellant section, then a cab with windows
  cylG(ctx, x0 + cr * 0.3, -H, L * 0.5, H * 2, [196, 192, 182], nc);
  cylG(ctx, x0 + cr * 0.3 + L * 0.5, -H * 0.86, L * 0.38, H * 1.72, [222, 220, 212], nc);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 1; i < 4; i++) ctx.fillRect(x0 + cr * 0.3 + L * 0.125 * i, -H, Math.max(0.6, cr * 0.04), H * 2);
  ctx.fillStyle = nc([214, 112, 58]); ctx.fillRect(x0 + cr * 0.3, H * 0.28, L * 0.88, H * 0.16);                                   // the orange line
  const cx = x0 + cr * 0.3 + L * 0.88;                                                                                      // the cab
  const g = ctx.createLinearGradient(0, -H, 0, H); g.addColorStop(0, nc([238, 236, 230])); g.addColorStop(0.6, nc([200, 198, 190])); g.addColorStop(1, nc([120, 118, 112]));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx, -H * 0.9); ctx.lineTo(cx + cr * 0.55, -H * 0.7); ctx.lineTo(cx + cr * 0.75, -H * 0.2); ctx.lineTo(cx + cr * 0.75, H * 0.5); ctx.lineTo(cx, H * 0.9); ctx.fill();
  ctx.fillStyle = 'rgba(30,36,44,0.95)'; ctx.beginPath(); ctx.moveTo(cx + cr * 0.12, -H * 0.62); ctx.lineTo(cx + cr * 0.5, -H * 0.5); ctx.lineTo(cx + cr * 0.64, -H * 0.12); ctx.lineTo(cx + cr * 0.12, -H * 0.12); ctx.fill();
  ctx.fillStyle = 'rgba(160,210,255,0.35)'; ctx.fillRect(cx + cr * 0.16, -H * 0.55, cr * 0.1, H * 0.35);
  // RCS quads and a nav light
  ctx.fillStyle = nc([92, 96, 104]); for (const x of [x0 + cr * 0.5, cx - cr * 0.2]) for (const s of [-1, 1]) ctx.fillRect(x - cr * 0.1, s * H - (s < 0 ? cr * 0.14 : 0), cr * 0.2, cr * 0.14);
  if ((t * 1.3) % 1 < 0.12) { ctx.fillStyle = 'rgba(255,90,70,1)'; ctx.beginPath(); ctx.arc(x0 + cr * 0.4, -H * 1.1, Math.max(0.8, cr * 0.06), 0, 7); ctx.fill(); }
  // the clamps ahead of the cab, and the cassette in them
  ctx.fillStyle = nc([80, 84, 92]); for (const s of [-1, 1]) ctx.fillRect(cx + cr * 0.75, s * cr * 0.6 - cr * 0.06, cr * 0.5, cr * 0.12);
  ctx.fillRect(cx + cr * 0.72, -cr * 0.7, cr * 0.1, cr * 1.4);
  if (kind && cas > 0.01) { ctx.save(); ctx.translate(cx + cr * 0.75 + cr * 0.62, 0); ctx.globalAlpha *= Math.min(1, cas * 1.5); const s = 0.55 + 0.45 * cas; ctx.scale(s, s); bayCassette(ctx, kind, cr, t); ctx.restore(); }
}
// where the cassette sits relative to the tender's origin (to line it up over a bay), in units of cr
export const TENDER_CAS = 0.658;

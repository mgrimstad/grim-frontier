// v9 power: two alternatives to the solar farm, both drawn in metres, standing on y = 0, k px/m.
//  A. Solar tower (concentrated solar power, like Crescent Dunes / Noor III / Ivanpah): a field of heliostat mirrors
//     that track the sun so each one bounces light onto a receiver at the top of a concrete tower. The receiver glows;
//     molten-salt tanks (hot and cold) store heat, a turbine hall turns it into power and its cooling vents steam.
//  B. Wind farm: three-blade turbines on tapered towers, nacelles with red aviation lights, a substation.
import { C, rgba, mix, shade, lw, detail, cylV, block, truss, windows, stencil, stripe, navLight, hash, night, time, vapor, mark, pipe, person, route } from '../kit.js';

function apron(ctx, x0, x1, k) {
  const g = ctx.createLinearGradient(0, 0, 0, 1.6 * k); g.addColorStop(0, rgba(mix(C.concrete, [255, 255, 255], 0.08))); g.addColorStop(1, rgba(shade(C.concrete, 0.55)));
  ctx.fillStyle = g; ctx.fillRect(x0 * k, 0, (x1 - x0) * k, 1.6 * k);
}
function substation(ctx, x, k, label) {
  block(ctx, x, -4.2, 7, 4.2, mix(C.graphite, C.bone, 0.5), k); stripe(ctx, x, -3.5, 7, 0.2, k); mark(ctx, x + 1.2, -2.2, 0.8, k);
  stencil(ctx, label, x + 2.2, -2.2, k, 0.55, [200, 196, 186], 0.85);
  ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.1); ctx.beginPath();
  for (const xx of [x + 8.5, x + 11]) { ctx.moveTo(xx * k, 0); ctx.lineTo(xx * k, -5 * k); ctx.moveTo((xx - 0.8) * k, -4.6 * k); ctx.lineTo((xx + 0.8) * k, -4.6 * k); } ctx.stroke();
  ctx.fillStyle = rgba(C.steel); for (const xx of [x + 8.5, x + 11]) for (const d of [-0.6, 0, 0.6]) ctx.fillRect((xx + d - 0.06) * k, -4.6 * k, Math.max(1, 0.12 * k), 0.5 * k);
}

// ---------------------------------------------------------------- A. Solar tower
export function drawSolarTower(ctx, L, k, t) {
  const T = time(), lv = Math.min(25, Math.max(0, L));
  apron(ctx, -32, 32, k);
  const tx = 20, th = 24 + lv * 1.2, rx = tx, ry = -th - 2.6;
  if (!L) { stencil(ctx, 'SOLAR TOWER · SITE', 0, -4, k, 1, [150, 150, 150], 0.6, 'center'); ctx.fillStyle = rgba(C.orange, 0.7); for (const x of [-20, -10, 0, 10, tx]) ctx.fillRect(x * k, -2.5 * k, 0.4 * k, 2.5 * k); return; }
  // the sun direction swings slowly across the day; every heliostat aims to bounce it onto the receiver
  const sunA = -2.2 + Math.sin(T * 0.04) * 0.35, sun = [Math.cos(sunA), Math.sin(sunA)];
  const n = 5 + Math.round(lv * 0.36), x0 = -29, x1 = tx - 6;
  const hel = (x, y, s) => {
    const py = y - 3.4 * s, d = [rx - x, ry - py], dl = Math.hypot(d[0], d[1]), nrm = [sun[0] + d[0] / dl, sun[1] + d[1] / dl], a = Math.atan2(nrm[1], nrm[0]) + Math.PI / 2;
    ctx.fillStyle = rgba(shade(C.concrete, 0.9)); ctx.fillRect((x - 0.5 * s) * k, -0.35 * k, 1 * s * k, 0.35 * k);                      // footing
    ctx.fillStyle = rgba(C.steelD); ctx.fillRect((x - 0.16 * s) * k, py * k, 0.32 * s * k, (y - py) * k); ctx.fillStyle = rgba(shade(C.graphite, 1.3)); ctx.fillRect((x - 0.45 * s) * k, (py - 0.1 * s) * k, 0.9 * s * k, 0.55 * s * k);   // post and drive box
    ctx.save(); ctx.translate(x * k, py * k); ctx.rotate(a);
    const g = ctx.createLinearGradient(-2.7 * s * k, 0, 2.7 * s * k, 0); g.addColorStop(0, night() > 0.3 ? '#2a3442' : '#b9cde0'); g.addColorStop(0.5, night() > 0.3 ? '#3a4656' : '#eef4fa'); g.addColorStop(1, night() > 0.3 ? '#222a34' : '#9fb4c8');
    // the mirror face seen a little from above: a foreshortened panel with the sky in it, a glint, a dark frame
    const fh = 1.15 * s; ctx.fillStyle = g; ctx.fillRect(-2.7 * s * k, -fh * k, 5.4 * s * k, fh * k);
    const sk = ctx.createLinearGradient(0, -fh * k, 0, 0); sk.addColorStop(0, 'rgba(255,255,255,0.35)'); sk.addColorStop(0.5, 'rgba(255,255,255,0)'); sk.addColorStop(1, 'rgba(20,30,45,0.25)'); ctx.fillStyle = sk; ctx.fillRect(-2.7 * s * k, -fh * k, 5.4 * s * k, fh * k);
    ctx.fillStyle = 'rgba(60,70,84,0.55)'; for (let q = 1; q < 4; q++) ctx.fillRect((-2.7 + q * 1.35) * s * k, -fh * k, lw(k, 0.05), fh * k); ctx.fillRect(-2.7 * s * k, -fh / 2 * k, 5.4 * s * k, lw(k, 0.04));
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect(-2.7 * s * k, 0, 5.4 * s * k, Math.max(1, 0.18 * s * k));
    ctx.restore();
    return [x, py];
  };
  // air-cooled condenser (dry cooling, as desert plants use): a deck on legs with fans turning on top, warm air rising
  if (lv >= 10) { const cx0 = tx - 24, cw = 10; ctx.save(); ctx.globalAlpha *= 0.75; for (let x = cx0 + 0.5; x <= cx0 + cw; x += 3.2) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect(x * k, -6 * k, 0.3 * k, 6 * k); }
    ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.08); ctx.beginPath(); for (let x = cx0 + 0.5; x < cx0 + cw - 2; x += 3.2) { ctx.moveTo(x * k, -0.5 * k); ctx.lineTo((x + 3.2) * k, -5.5 * k); } ctx.stroke();
    block(ctx, cx0, -9, cw, 3, shade(C.steel, 0.95), k); ctx.fillStyle = rgba(C.graphite); ctx.beginPath(); ctx.moveTo(cx0 * k, -6 * k); ctx.lineTo((cx0 + cw / 2) * k, -8.6 * k); ctx.lineTo((cx0 + cw) * k, -6 * k); ctx.fill();
    for (let i = 0; i < 3; i++) { const fx = cx0 + 1.7 + i * 3.3, a = T * 5 + i; ctx.fillStyle = rgba(C.steelD); ctx.fillRect((fx - 1.4) * k, -9.6 * k, 2.8 * k, 0.6 * k);
      ctx.strokeStyle = 'rgba(30,32,36,0.8)'; ctx.lineWidth = lw(k, 0.12); ctx.beginPath(); for (let b = 0; b < 3; b++) { const aa = a + b * 2.094; ctx.moveTo((fx - Math.cos(aa) * 1.3) * k, -9.7 * k); ctx.lineTo((fx + Math.cos(aa) * 1.3) * k, -9.9 * k); } ctx.stroke();
      vapor(ctx, fx, -10.2, k, 0.5, i + 7, 0.6, 3); }  ctx.restore(); }
  // the back row (smaller, a little higher: further away), then the front row, then faint beams
  const pts = [];
  for (let i = 0; i < n; i++) { const f = n > 1 ? i / (n - 1) : 0.5, back = i % 2 === 1, x = x0 + f * (x1 - x0); pts.push(hel(x, 0, back ? 0.8 : 1)); }
  if (night() < 0.3) { ctx.strokeStyle = 'rgba(255,244,214,0.07)'; ctx.lineWidth = lw(k, 0.25); ctx.beginPath(); for (const [x, y] of pts) { ctx.moveTo(x * k, y * k); ctx.lineTo(rx * k, ry * k); } ctx.stroke(); }
  // the tower: tapered concrete, a service lift track, platforms, the receiver ring at the top, a lightning mast
  ctx.fillStyle = rgba(mix(C.concrete, C.bone, 0.45)); ctx.beginPath(); ctx.moveTo((tx - 2.4) * k, 0); ctx.lineTo((tx - 1.5) * k, -th * k); ctx.lineTo((tx + 1.5) * k, -th * k); ctx.lineTo((tx + 2.4) * k, 0); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.14)'; ctx.beginPath(); ctx.moveTo(tx * k, 0); ctx.lineTo(tx * k, -th * k); ctx.lineTo((tx + 1.5) * k, -th * k); ctx.lineTo((tx + 2.4) * k, 0); ctx.fill();
  if (detail(k) > 0.2) { ctx.fillStyle = 'rgba(0,0,0,0.2)'; for (let y = 6; y < th; y += 6) ctx.fillRect((tx - 2.3 + y * 0.03) * k, -y * k, (4.6 - y * 0.06) * k, lw(k, 0.08)); ctx.fillRect((tx - 0.8) * k, -th * k, lw(k, 0.12), th * k); }
  for (const f of [0.35, 0.7]) { const y = th * f, hw2 = 2.4 - y * 0.0175 * 1.0 + 0.6; ctx.fillStyle = rgba(C.steelD); ctx.fillRect((tx - hw2) * k, -y * k, 2 * hw2 * k, lw(k, 0.25));
    ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.06); ctx.beginPath(); ctx.moveTo((tx - hw2) * k, (-y - 0.9) * k); ctx.lineTo((tx + hw2) * k, (-y - 0.9) * k); for (let xx = -hw2; xx <= hw2 + 0.01; xx += 0.8) { ctx.moveTo((tx + xx) * k, -y * k); ctx.lineTo((tx + xx) * k, (-y - 0.9) * k); } ctx.stroke(); }
  ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.12); ctx.beginPath(); ctx.moveTo((tx + 2.2) * k, (ry - 3) * k); ctx.lineTo((tx + 5.5) * k, (ry - 3.6) * k); ctx.lineTo((tx + 5.5) * k, (ry - 1.8) * k); ctx.stroke();   // davit crane at the top
  const lift = route(T, [{ x: 1, wait: 4 }, { x: th - 2, wait: 6 }], 2.2); ctx.fillStyle = rgba(C.hazard); ctx.fillRect((tx - 1.15) * k, (-lift.x - 1) * k, 0.7 * k, 1 * k);  // the maintenance lift
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((tx - 2.6) * k, (-th - 0.4) * k, 5.2 * k, 0.4 * k);
  const glow = night() > 0.3 ? 0.25 : 0.85 + Math.sin(T * 0.04) * 0.1;
  const rg = ctx.createLinearGradient((tx - 1.9) * k, 0, (tx + 1.9) * k, 0); rg.addColorStop(0, `rgba(255,${200 + 40 * glow | 0},150,1)`); rg.addColorStop(0.5, `rgba(255,${170 + 60 * glow | 0},90,1)`); rg.addColorStop(1, `rgba(220,${110 + 40 * glow | 0},60,1)`);
  ctx.fillStyle = rg; ctx.fillRect((tx - 1.9) * k, (ry - 2.4) * k, 3.8 * k, 4.8 * k);
  if (detail(k) > 0.3) { ctx.fillStyle = 'rgba(120,60,20,0.3)'; for (let x = tx - 1.6; x < tx + 1.9; x += 0.5) ctx.fillRect(x * k, (ry - 2.4) * k, lw(k, 0.05), 4.8 * k); }
  const hg = ctx.createRadialGradient(rx * k, ry * k, 0, rx * k, ry * k, 9 * k); hg.addColorStop(0, `rgba(255,220,160,${0.5 * glow})`); hg.addColorStop(1, 'rgba(255,220,160,0)'); ctx.fillStyle = hg; ctx.fillRect((rx - 9) * k, (ry - 9) * k, 18 * k, 18 * k);
  ctx.fillStyle = rgba(C.steelD); ctx.fillRect((tx - 2.2) * k, (ry - 3) * k, 4.4 * k, 0.6 * k); ctx.fillRect((tx - 0.1) * k, (ry - 8) * k, 0.2 * k, 5 * k); navLight(ctx, tx, ry - 8.2, k, 'red', t, 0.3);
  // storage and the power block: hot and cold salt tanks, the turbine hall, the cooling stack venting
  if (lv >= 5) for (const [dx, col] of [[24.5, [214, 120, 60]], [29, [120, 150, 190]]]) { cylV(ctx, dx, 0, 4, 3.4 + lv * 0.08, C.bone, k, { dome: 0.15 }); ctx.fillStyle = rgba(col); ctx.fillRect((dx - 2) * k, (-2.3) * k, 4 * k, Math.max(1, 0.22 * k)); }
  pipe(ctx, tx + 2.2, -2.4, lv >= 5 ? 22.5 : tx + 5, -2.4, k, 0.2, C.steel);
  block(ctx, tx - 13, -5.2, 9, 5.2, mix(C.graphite, C.bone, 0.45), k); windows(ctx, tx - 12.3, -4, 4, 1.8, k, 0.9, 0.6, 3); stripe(ctx, tx - 13, -4.5, 9, 0.2, k);
  if (lv < 10) { ctx.fillStyle = rgba(C.steelD); ctx.fillRect((tx - 7) * k, -8.4 * k, 1.1 * k, 3.2 * k); vapor(ctx, tx - 6.45, -8.6, k, 0.9, 7, 0.7, 5); }
  stencil(ctx, `SOLAR TOWER ${lv >= 10 ? '· 2 FIELDS' : ''}`, tx - 8.5, -1.6, k, 0.6, [210, 206, 196], 0.8, 'center');
  ctx.strokeStyle = 'rgba(160,164,170,0.5)'; ctx.lineWidth = lw(k, 0.05); ctx.beginPath(); ctx.moveTo(-31 * k, -1.4 * k); ctx.lineTo(31 * k, -1.4 * k); for (let x = -31; x <= 31; x += 2.5) { ctx.moveTo(x * k, 0); ctx.lineTo(x * k, -1.5 * k); } ctx.stroke();
  // a cleaning truck washing the mirrors row by row (dust kills output)
  const cr = route(T, [{ x: x0, wait: 1.5 }, { x: x1, wait: 1.5 }], 2.5), cx = cr.x;
  ctx.save(); ctx.translate(cx * k, 0); ctx.scale(cr.dir, 1);
  ctx.fillStyle = rgba([226, 222, 212]); ctx.fillRect(-1.6 * k, -1.5 * k, 3.2 * k, 1.1 * k); ctx.fillStyle = rgba(C.sci); ctx.fillRect(-1.6 * k, -1.1 * k, 2 * k, 0.5 * k);
  ctx.fillStyle = rgba(C.carbon); for (const wx of [-1, 1]) { ctx.beginPath(); ctx.arc(wx * k, -0.35 * k, 0.35 * k, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = rgba(C.steelD); ctx.lineWidth = lw(k, 0.1); ctx.beginPath(); ctx.moveTo(1 * k, -1.5 * k); ctx.lineTo(2.2 * k, -2.4 * k); ctx.stroke();
  if (cr.at < 0) { ctx.fillStyle = 'rgba(200,225,250,0.5)'; for (let i = 0; i < 4; i++) { const s = (T * 3 + i * 0.25) % 1; ctx.fillRect((2.2 + s * 0.6) * k, (-2.4 + s * 0.8) * k, Math.max(1, 0.12 * k), Math.max(1, 0.12 * k)); } }
  ctx.restore();
}

// ---------------------------------------------------------------- B. Wind farm
export function drawWindFarm(ctx, L, k, t) {
  const T = time(), lv = Math.min(25, Math.max(0, L));
  apron(ctx, -32, 32, k);
  if (!L) { stencil(ctx, 'WIND FARM · SITE', 0, -4, k, 1, [150, 150, 150], 0.6, 'center'); return; }
  const n = Math.min(4, 1 + Math.floor(lv / 7)), hub = 24 + Math.min(lv, 25) * 0.4, R = 10, wind = 0.8 + 0.4 * Math.sin(T * 0.07);
  const xs = n === 1 ? [2] : Array.from({ length: n }, (_, i) => -18 + i * (32 / (n - 1)));
  xs.forEach((x, i) => {
    const far = i % 2 === 1, s = far ? 0.82 : 1, h = hub * s;
    // tapered tube tower with a door and a transformer box at the foot
    ctx.fillStyle = rgba(far ? shade(C.bone, 0.9) : C.bone); ctx.beginPath(); ctx.moveTo((x - 1.4 * s) * k, 0); ctx.lineTo((x - 0.7 * s) * k, -h * k); ctx.lineTo((x + 0.7 * s) * k, -h * k); ctx.lineTo((x + 1.4 * s) * k, 0); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.moveTo(x * k, 0); ctx.lineTo(x * k, -h * k); ctx.lineTo((x + 0.7 * s) * k, -h * k); ctx.lineTo((x + 1.4 * s) * k, 0); ctx.fill();
    if (detail(k) > 0.25) { ctx.fillStyle = 'rgba(0,0,0,0.1)'; for (const f of [0.33, 0.66]) ctx.fillRect((x - 1.4 * s + f * 0.7 * s) * k, -h * f * k, (2.8 - f * 1.4) * s * k, lw(k, 0.06)); }
    ctx.fillStyle = rgba(C.graphite); ctx.fillRect((x - 0.35) * k, -2 * k, 0.7 * k, 2 * k); block(ctx, x + 1.8, -1.8, 2, 1.8, mix(C.graphite, C.bone, 0.5), k);
    stripe(ctx, x - 1.3 * s, -h * 0.12, 2.6 * s, 0.25 * s, k);
    // nacelle and hub (the nacelle yaws a little as the wind shifts), three blades turning with the wind
    const yaw = Math.sin(T * 0.03 + i) * 0.25, nl = 4.6 * s * Math.cos(yaw);
    ctx.fillStyle = rgba(C.bone); ctx.fillRect((x - nl * 0.3) * k, (-h - 1.1 * s) * k, nl * k, 2.2 * s * k);
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect((x - nl * 0.3) * k, (-h + 0.3 * s) * k, nl * k, 0.8 * s * k);
    const hx = x + nl * 0.7 + 0.3 * s, hy = -h;
    const spin = T * wind * (1.1 + i * 0.07) + i * 1.3;
    for (let b = 0; b < 3; b++) {
      const a = spin + b * 2.094, ca = Math.cos(a), sa = Math.sin(a), Rs = R * s * (0.25 + 0.75 * Math.abs(Math.cos(yaw)));
      ctx.save(); ctx.translate(hx * k, hy * k); ctx.rotate(a);
      ctx.fillStyle = rgba(far ? shade(C.bone, 0.92) : C.bone); ctx.beginPath(); ctx.moveTo(0, -0.45 * s * k); ctx.lineTo(Rs * 0.25 * k, -0.6 * s * k); ctx.lineTo(Rs * k, -0.08 * s * k); ctx.lineTo(Rs * k, 0.06 * s * k); ctx.lineTo(0, 0.4 * s * k); ctx.fill();
      ctx.fillStyle = rgba(C.orange); ctx.fillRect(Rs * 0.86 * k, -0.18 * s * k, Rs * 0.1 * k, 0.3 * s * k);
      ctx.restore();
    }
    ctx.fillStyle = rgba(shade(C.bone, 0.95)); ctx.beginPath(); ctx.ellipse(hx * k, hy * k, 0.9 * s * k, 0.8 * s * k, 0, 0, Math.PI * 2); ctx.fill();
    if (Math.sin(T * 2.1 + i) > 0.2 || night() > 0.3 && Math.sin(T * 2.1 + i) > -0.2) navLight(ctx, x, -h - 1.35 * s, k, 'red', t, i);
    if (i === 0) mark(ctx, x - nl * 0.3 + 0.9, -h, 0.5 * s, k);
  });
  substation(ctx, -31, k, 'WIND');
  // a technician climbing the first tower's ladder for maintenance, a service van at its foot
  const tx = xs[0], c = route(T, [{ x: 0, wait: 5 }, { x: hub - 3, wait: 8 }], 1.6);
  ctx.fillStyle = rgba(C.hazard); ctx.fillRect((tx - 0.15) * k, (-c.x - 1.6) * k, 0.3 * k, 1.6 * k);
  ctx.fillStyle = rgba([226, 222, 212]); ctx.fillRect((tx - 6) * k, -1.7 * k, 3.2 * k, 1.3 * k); ctx.fillStyle = rgba(C.carbon); for (const wx of [-5.3, -3.5]) { ctx.beginPath(); ctx.arc((tx + wx) * k, -0.35 * k, 0.35 * k, 0, Math.PI * 2); ctx.fill(); }
}

// overlap checker for station layouts: boxes in layout units, y up
window.__geo = async (orders) => {
  const Rn = __gf.Rn, A = await import('/js/art.js'), MOD = A.STATION_MOD, cr = MOD.core.D / 2, TY = cr + 5.5;
  const out = [];
  for (const mods of orders) {
    const L = Rn.stationLayout(mods), B = [];
    const box = (name, x0, x1, y0, y1, kind) => B.push({ name, x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(y0, y1), y1: Math.max(y0, y1), kind });
    for (const p of L.mods) { const d = MOD[p.m]; const h = Math.abs(p.rot) < 0.1;
      box(`${p.m}#${p.i}`, p.x - (h ? d.L : d.D) / 2, p.x + (h ? d.L : d.D) / 2, p.y - (h ? d.D : d.L) / 2, p.y + (h ? d.D : d.L) / 2, 'mod'); }
    if (L.ring) { const rx = 3.4 + (L.ring - 1) * 0.6 + 1.6, ry = 30 + (L.ring - 1) * 4.2 + 1.6;
      box('ringUp', L.ringX - rx, L.ringX + rx, MOD.core.D * 0.5, ry, 'ring'); box('ringDn', L.ringX - rx, L.ringX + rx, -ry, -MOD.core.D * 0.5, 'ring');
      box('hub', L.ringX - 6, L.ringX + 6, -cr, cr, 'hub'); }
    if (L.tunnel) box('tunnel', L.tunnel[0], L.tunnel[1], -1.3, 1.3, 'tun');
    if (L.arrays >= 1) { box('mastWings', -11.6, 11.6, cr + 5.9, cr + 8, 'sol'); box('mast', -0.5, 0.5, cr, cr + 7, 'sol'); }
    const x0 = L.left - 0.8;
    if (L.arrays >= 2) { box('boom', x0 - L.boom, x0, -0.5, 0.5, 'boom');
      for (let j = 1; j < L.arrays; j++) { const bx = Rn.boomPair(L.left, j); box(`wing${j}`, bx - 1.05, bx + 1.05, -13.9, 13.9, 'sol'); box(`rad${j}`, bx + 1.3, bx + 3.3, 0.6, 6.6, 'sol'); } }
    const n = mods.length, capX = L.ring && L.ringX + 6 >= L.right - 0.01 ? L.right + 1.4 : L.right;
    if (n >= 2) box('capsule', capX, capX + 9, -2.2, 2.2, 'cap');
    if (L.rack) { const R = L.rack; box('rack', R.x0, R.x1, TY - 0.7, TY + 1.2, 'rack'); box('pylon', R.px - 0.6, R.px + 0.6, R.pb + 0.05, TY, 'rack'); }
    // tower-end radiators
    const ends = {}; for (const p of L.mods) if (Math.abs(p.rot) > 1 && !p.yard) { const d = MOD[p.m], y = p.y > 0 ? p.y + d.L / 2 : p.y - d.L / 2; if (!ends[p.x] || Math.abs(y) > Math.abs(ends[p.x].y)) ends[p.x] = { x: p.x, y }; }
    for (const k in ends) { const e = ends[k]; if (Math.abs(e.y) < 12) continue; const s = Math.sign(e.y); box(`trad@${e.x.toFixed(0)}`, e.x - 1.2, e.x + 1.2, e.y + s * 0.6, e.y + s * 7.1, 'trad'); }
    const bad = [], eps = 0.05;
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
      const a = B[i], b = B[j];
      // allowed contacts: the mast on the core, the boom/pylon on its module, the ring's own hub, the rack with the yard
      const pair = [a.kind, b.kind].sort().join('-');
      if ((a.name === 'mast' && b.name === 'core#0') || (b.name === 'mast' && a.name === 'core#0')) continue;
      if (pair === 'hub-ring' || pair === 'ring-ring') continue;
      if (pair === 'boom-sol' && !/mast/.test(a.name + b.name)) continue;     // (the boom runs through its own pairs' joints)
      if ((a.name === 'mast' && b.name === 'mastWings') || (b.name === 'mast' && a.name === 'mastWings')) continue;
      if (pair === 'rack-rack') continue;
      if ((a.kind === 'rack' && /silo|he3t|vault|dock/.test(b.name)) || (b.kind === 'rack' && /silo|he3t|vault|dock/.test(a.name))) { const o = a.kind === 'rack' ? b : a; if (o.y0 >= TY) continue; }
      if (a.x0 < b.x1 - eps && b.x0 < a.x1 - eps && a.y0 < b.y1 - eps && b.y0 < a.y1 - eps) bad.push(`${a.name} x ${b.name}`);
    }
    if (bad.length) out.push({ mods: mods.join(','), bad: [...new Set(bad)].slice(0, 8) });
  }
  return out;
};
window.__moves = (orders) => {
  const Rn = __gf.Rn, out = {};
  for (const mods of orders) for (let k = 2; k <= mods.length; k++) {
    const A = Rn.stationLayout(mods.slice(0, k - 1)), B = Rn.stationLayout(mods.slice(0, k));
    for (const p of A.mods) { const q = B.mods.find(x => x.i === p.i); if (!q) { out['lost ' + p.m] = mods.slice(0, k).join(','); continue; }
      if (Math.abs(p.x - q.x) > 0.01 || Math.abs(p.y - q.y) > 0.01) { const key = `${p.yard ? 'yard ' : ''}${p.m} moved when ${mods[k - 1]} came`; out[key] = out[key] || mods.slice(0, k).join(','); } }
    if (A.ring && Math.abs(A.ringX - B.ringX) > 0.01) out['ring moved'] = mods.slice(0, k).join(',');
    if (A.rack && B.rack && Math.abs(A.rack.x0 - B.rack.x0) > 0.01) { const key = `rack moved when ${mods[k - 1]} came`; out[key] = out[key] || mods.slice(0, k).join(','); }
  }
  return out;
};

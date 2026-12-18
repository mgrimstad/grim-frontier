// Grim Frontier test suite: in-page film recorder for filmstrip.py. Steps the test clock one frame at a time and
// after every frame records what a player would notice: a small greyscale thumbnail of the game canvas (for black
// frames and sudden jumps), the camera (mode, scale, turn, fade) and the state of the craft being watched (mission
// step, stage count, world, mode). It keeps the last frames in a ring, and whenever something happens (an event: a
// stage drops, the view switches, a mission step changes...) or something looks wrong (an anomaly), it keeps the
// frames before and after as a clip with small colour stills, for the contact sheets.
(() => {
  let TW = 128, TH = 267;                    // colour still size (a bit under a third of the screen; follows its shape)
  const GW = 24, GH = 50;                    // greyscale thumbnail for the numbers
  const RING = 16, AFTER = 20;
  const still = document.createElement('canvas'); still.width = TW; still.height = TH; const sc = still.getContext('2d');
  const grey = document.createElement('canvas'); grey.width = GW; grey.height = GH; const gc = grey.getContext('2d', { willReadFrequently: true });
  let frame = 0, ring = [], prevG = null, prev = null, diffs = [], lumas = [], open = [], clips = [], quiet = 0;
  const F = window.__film = { clips, events: [], anomalies: [], actions: [] };
  const cv = () => document.getElementById('cv');
  function snap() {
    const c = cv(); const th = Math.round(TW * c.height / c.width); if (th !== TH) { TH = th; still.height = TH; }
    sc.drawImage(c, 0, 0, TW, TH);
    // the HUD is HTML, not canvas: mark where its top bar ends so overlaps can be judged on the stills
    return still.toDataURL('image/jpeg', 0.7);
  }
  function measure() {
    const c = cv(); gc.drawImage(c, 0, 0, GW, GH); const d = gc.getImageData(0, 0, GW, GH).data, g = new Float32Array(GW * GH);
    let sum = 0; for (let i = 0; i < g.length; i++) { g[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11); sum += g[i]; }
    let diff = 0; if (prevG) { for (let i = 0; i < g.length; i++) diff += Math.abs(g[i] - prevG[i]); diff /= g.length; }
    prevG = g; return { luma: sum / g.length, diff };
  }
  function state() {
    const { G, St, App, V } = window.__gf, S = G.S, v = St.active(), c = App.cam;
    return { tab: App.tab, id: S.active, kind: v && v.kind, name: v && v.name, step: v && v.mission ? v.mission.step : null,
      vmode: v && v.mode, body: v && v.body, parts: v && v.parts ? v.parts.length : 0, alt: v ? Math.round(V.altitude(v, S.ut)) : 0,
      cam: c.mode, ut: S.ut, scale: c.scale || 0, cx: c.cx || 0, cy: c.cy || 0, oy: c.oy || 0, cmul: c.closeMul || 0, CH: App.H, rot: c.rot || 0, fade: c.fadeAt || 0, rate: App.rate || 0, modal: !!document.querySelector('#modal:not([hidden]), .modal.open'),
      W: innerWidth, H: innerHeight };
  }
  const med = a => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  function mark(kind, list, msg, s) {
    const e = { f: frame, kind, msg, step: s.step, alt: s.alt, cam: s.cam, name: s.name };
    if (kind === 'anomaly') { try { const v = window.__gf.St.active(), U = window.__gf.G.S.ut, st = v && window.__gf.V.vState(v, U);
      e.craft = v && { kind: v.kind, mode: v.mode, body: v.body, surf: v.surf, heading: v.heading, parts: v.parts && v.parts.length, scrap: !!v.scrap,
        at: st && [Math.round(st.x), Math.round(st.y)], up: st && +Math.atan2(st.y, st.x).toFixed(3), rot: +(window.__gf.App.cam.rot || 0).toFixed(3) };
      const base = v && window.__gf.G.S.vessels.find(x => x.kind === 'outpost' && x.body === v.body && x.mode === 'landed');
      if (base && st) { const bs = window.__gf.V.vState(base, U); e.craft.base = { surf: base.surf, up: +Math.atan2(bs.y, bs.x).toFixed(3), apart_km: Math.round(Math.hypot(bs.x - st.x, bs.y - st.y) / 1000), site: v.mission && v.mission.site }; } } catch (err) { e.craft = String(err); } }
    list.push(e);
    // keep a clip around it (merging with one still open)
    const o = open.find(o => o.until >= frame);
    if (o) { o.until = Math.max(o.until, frame + AFTER); o.marks.push(e); }
    else { const clip = { start: ring.length ? ring[0].f : frame, frames: ring.slice(), marks: [e], until: frame + AFTER }; open.push(clip); clips.push(clip); }
  }
  // the game's own warnings (a dev self-check, such as the time governor's) become anomalies at the frame they happened
  const warn0 = console.warn.bind(console);
  console.warn = (...a) => { try { const s = state(); mark('anomaly', F.anomalies, 'game warning: ' + a.map(String).join(' ').slice(0, 120), s); } catch (e) {} warn0(...a); };
  F.act = (msg) => { F.actions.push({ f: frame, msg }); F._actAt = frame; const s = state(); mark('action', F.events, msg, s); quiet = /zoom/.test(msg) ? 14 : 3; };
  F.step = (n) => {
    for (let k = 0; k < n; k++) {
      window.__step(1, 1000 / 60); frame++;
      const s = state(), m = measure(), rec = { f: frame, img: null, s, luma: m.luma, diff: m.diff };
      const keep = open.some(o => o.until >= frame);
      // events: what changed since the last frame
      if (prev) {
        if (s.id !== prev.id) {
          mark('event', F.events, `watching ${s.name || s.id}`, s);
          // the view moving to another craft with no tap behind it: fine when the one you watched is gone or being
          // scrapped (the view goes to its colony), otherwise a background flight has taken the view away
          const old = window.__gf.St.byId(prev.id), byTap = F._actAt != null && frame - F._actAt < 8;
          if (!byTap && old && !old.scrap && prev.id != null) mark('anomaly', F.anomalies, `view moved from ${prev.name} to ${s.name} by itself`, s);
        }
        if (s.step !== prev.step && s.id === prev.id) mark('event', F.events, `step ${prev.step} -> ${s.step}`, s);
        if (s.parts < prev.parts && s.id === prev.id) mark('event', F.events, `stage dropped (${prev.parts} -> ${s.parts} parts)`, s);
        if (s.cam !== prev.cam) mark('event', F.events, `view ${prev.cam} -> ${s.cam}`, s);
        if (s.body !== prev.body && s.id === prev.id) mark('event', F.events, `now at ${s.body}`, s);
        if (s.vmode !== prev.vmode && s.id === prev.id) mark('event', F.events, `${prev.vmode} -> ${s.vmode}`, s);
        if (s.tab !== prev.tab) mark('event', F.events, `tab ${prev.tab} -> ${s.tab}`, s);
        // the clock leaping much further in one frame than the speed shown allows (a skip the player sees as a jump)
        // (against the pace of the last few frames, since speeds change in steps and a fast-forward starts briskly)
        const dUT = s.ut - prev.ut, pace = med(F._dut || []);
        if (dUT > 2 && (F._dut || []).length >= 5 && dUT > Math.max(pace, 1 / 60) * 25) { if (!F._leapAt || frame - F._leapAt > 60) mark('event', F.events, `fast-forward: ${dUT.toFixed(0)} s a frame`, s); F._leapAt = frame; }
        (F._dut = F._dut || []).push(dUT); if (F._dut.length > 10) F._dut.shift();
        if (s.fade !== prev.fade && s.fade) mark('event', F.events, 'fade', s);
      }
      // anomalies: what a player would see as a glitch
      const md = med(diffs.slice(-10)), ml = med(lumas.slice(-10)), flight = s.tab === 'flight';
      if (flight && quiet <= 0 && diffs.length >= 6) {
        const same = prev && s.id === prev.id && s.cam === prev.cam && s.tab === prev.tab && !s.modal && !(prev && prev.modal);
        const cut = (F._cutAt != null && frame - F._cutAt < 12) || s.id !== prev.id || s.cam !== prev.cam || s.tab !== prev.tab;
        if (!cut && ml > 18 && m.luma < ml * 0.35) mark('anomaly', F.anomalies, `dark frame (brightness ${m.luma.toFixed(0)} vs ${ml.toFixed(0)})`, s);
        else if (same && m.diff > 14 && m.diff > md * 5) {
          // what changed in this frame, to point at the cause
          const why = [], d = (k, f = 1) => Math.abs((s[k] - prev[k]) * f);
          if (d('ut') > 1) why.push(`clock +${(s.ut - prev.ut).toFixed(1)} s`);
          if (prev.scale && Math.abs(Math.log(s.scale / prev.scale)) > 0.02) why.push(`zoom x${(s.scale / prev.scale).toFixed(3)}`);
          if (prev.scale && Math.hypot(s.cx - prev.cx, s.cy - prev.cy) * s.scale > 2) why.push(`camera moved ${(Math.hypot(s.cx - prev.cx, s.cy - prev.cy) * s.scale).toFixed(0)} px`);
          if (d('rot') > 0.01) why.push(`turned ${((s.rot - prev.rot) * 57.3).toFixed(1)} deg`);
          if (d('oy') > 1) why.push(`offset ${(s.oy - prev.oy).toFixed(0)} px`);
          if (d('CH') > 0.5) why.push(`canvas height ${prev.CH} -> ${s.CH}`);
          if (d('cmul') > 0.001) why.push(`close zoom ${prev.cmul.toFixed(2)} -> ${s.cmul.toFixed(2)}`);
          mark('anomaly', F.anomalies, `jump in the picture (change ${m.diff.toFixed(1)} vs usual ${md.toFixed(1)}; ${why.join(', ') || 'camera and clock unchanged: the scene itself'})`, s);
        }
        if (same && prev.scale > 0 && s.scale > 0 && Math.abs(Math.log(s.scale / prev.scale)) > Math.log(1.6) && s.fade === prev.fade)
          mark('anomaly', F.anomalies, `zoom jumped ${(s.scale / prev.scale).toFixed(2)}x in one frame`, s);
        if (same && Math.abs(((s.rot - prev.rot + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) > 0.35 && s.fade === prev.fade)
          mark('anomaly', F.anomalies, `view turned ${((s.rot - prev.rot) * 57.3).toFixed(0)} deg in one frame`, s);
      }
      if (prev && (s.id !== prev.id || s.cam !== prev.cam || s.tab !== prev.tab || s.W !== prev.W)) { F._cutAt = frame; diffs.length = 0; lumas.length = 0; }
      quiet--;
      diffs.push(m.diff); lumas.push(m.luma); if (diffs.length > 60) { diffs.shift(); lumas.shift(); }
      // stills only where they may be wanted: the ring before a mark, and frames inside an open clip
      rec.img = snap();
      for (const o of open) if (o.until >= frame) o.frames.push(rec);
      ring.push(rec); if (ring.length > RING) ring.shift();
      open = open.filter(o => o.until >= frame);
      prev = s;
    }
    return state();
  };
  // hand the finished clips to Python in pieces (they hold the stills)
  F.take = () => { const done = clips.filter(c => !open.includes(c)); for (const c of done) clips.splice(clips.indexOf(c), 1);
    return done.map(c => ({ marks: c.marks, frames: c.frames.map(r => ({ f: r.f, img: r.img, luma: +r.luma.toFixed(1), diff: +r.diff.toFixed(2), s: { step: r.s.step, alt: r.s.alt, cam: r.s.cam, name: r.s.name, rate: +(r.s.rate).toPrecision(3) } })) })); };
  F.flush = () => { open.forEach(o => o.until = frame); open = []; return F.take(); };
})();

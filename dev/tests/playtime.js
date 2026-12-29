// Playtime simulator: a strategy bot that plays Grim Frontier from a fresh save to the Exodus using the game's own
// economy code (costs, production, research, surveys, freighters, the launch complex, the Ark), on a simulated clock
// with a human daily schedule. Missions only fly while the app is open (they are simulated in real time in the game),
// so each launch takes session time: pad time and flight time were measured with the real flight code.
// Offline time between sessions pays out up to the game's 12 hour cap (science and He-3 tapering off), exactly as catchUp() does; flights fly on.
// Run inside the game page (det mode): window.__playtime(profile) -> { days, activeMin, sessions, log }
(function () {
  const PAD_S = { sub: 40, leo: 63, station: 50, selene: 50, selene_surface: 50, aurelia: 50, rubra: 50, ignis: 60, jovus: 60,
                  rubra_surface: 100, ignis_surface: 100, jovus_base: 100, aurelia_base: 100, ark: 50 };
  const FLY_S = { sub: 70, leo: 100, station: 138, selene: 118, selene_surface: 180, aurelia: 343, rubra: 248, ignis: 326, jovus: 385,
                  rubra_surface: 455, ignis_surface: 470, jovus_base: 427, aurelia_base: 440, ark: 124 };
  window.__playtime = async function (prof) {
    const { G, St, V, O, BODIES } = window.__gf;
    const D = await import('/js/data.js');
    const { PARTS, PAYLOADS, ROCKETS, TECH, PROJECTS, PLOT_PLAN, PAD, HANGAR, OBS, COMPLEX, WORLDS, ARK, COLONY } = D;
    const S = G.S; S.dev = false; S.autoWarp = true;
    let now = 1.8e12;
    const HUM = prof.human || null;           // { every: s between decisions, launchGap: s between launches, pick: top-N random choice }
    let rs = (prof.seed || 1) * 9301 + 49297; const rnd = () => (rs = (rs * 9301 + 49297) % 233280) / 233280;
    let lastLaunch = -1e18;                               // simulated wall clock (ms)
    const setClock = () => { window.__vt.skew = now - (window.__vt.d0 + window.__vt.t); };
    setClock(); St.recalc();
    const log = [], flights = [];
    let lastSec = 0, lastQ = 0, padFreeAt = 0, padRem = 0, activeSec = 0, sessions = 0, goalSeen = 0, seenGoals = new Set(), departed = false, launches = 0;
    const day = () => (now - 1.8e12) / 864e5;
    const fmtN = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(Math.round(n));
    const note = s => log.push({ d: +day().toFixed(2), act: Math.round(activeSec / 60), s });
    // ---- launches
    const sciWorlds = ['jovus', 'ignis', 'aurelia', 'rubra', 'selene', 'terra'];
    function addSat(part, body) {
      const v = V.newVessel('sat', `${part}${launches}`, body), B = BODIES[body], r = B.R + (body === 'jovus' ? 2e6 : 80e3), ph = Math.random() * 6;
      v.el = O.toElements(B.mu, r * Math.cos(ph), r * Math.sin(ph), -Math.sqrt(B.mu / r) * Math.sin(ph), Math.sqrt(B.mu / r) * Math.cos(ph), S.ut);
      v.mode = 'rails'; v.sat = { part, sci: PARTS[part].sci }; S.vessels.push(v);
    }
    function outcome(pl, dest, fl) {
      const body = D.DESTS[dest].body;
      if (pl === 'transport' && dest === 'ark') { const left = St.holdAdd('sleepers', fl.seats); note(`sleepers to the Ark: ${fl.seats - left} of ${fl.seats}`); return; }
      if (pl === 'transport' && dest === 'station') { const n = St.boardStation(fl.seats); note(`crew to the station: ${n} of ${fl.seats}`); return; }
      if (pl === 'transport') { const b = St.worldBase(body); if (b) { const n = St.landColonists(b, fl.seats); note(`transport ${body}: ${n} of ${fl.seats} settlers · ${Math.round(b.base.pop)}/${St.colonyCap(b)}`); } return; }
      if (dest === 'sub') { St.gain('science', St.soundingSci()); S.stats.sounding++; return; }
      if (PARTS[pl].payload === 'sat') return addSat(pl, body);
      if (pl === 'stcore') { addSat('sat1', 'terra'); const v = S.vessels[S.vessels.length - 1]; v.kind = 'station'; v.sat = null; v.station = { modules: ['core'], fuel: 0 }; return; }
      if (dest === 'station') { St.stations()[0].station.modules.push(PARTS[pl].mod); S.stats.docks++; return; }
      if (pl === 'freighter') { St.addFreighter(body); return; }
      if (pl === 'arkpod') { const left = St.holdAdd('metal', St.podCargo('arkpod')), fl = St.holdAdd('fuel', St.podFuel('arkpod')); if (left > 0) St.gain('metal', left); if (fl > 0) St.gain('fuel', fl); return; }
      const w = body, mod = PARTS[pl].mod, b = St.worldBase(w);
      if (!b) { const a = V.newVessel('outpost', WORLDS[w].name, w); a.mode = WORLDS[w].where === 'orbit' ? 'rails' : 'landed'; a.surf = 0.4; a.base = { modules: ['hub'], pop: COLONY.arrive || 0, founded: now }; S.vessels.push(a); }
      else { b.base.modules.push(mod); }
      S.stats.outposts++;
    }
    function launchable(pl, dest) {
      if (pl && !(PAYLOADS[pl] && St.payloadUnlocked(pl))) return null;
      if (pl && !PAYLOADS[pl].dests.includes(dest)) return null;
      if (!St.destUnlocked(dest)) return null;
      if (pl && St.payloadMax(pl) && St.owned(pl) >= St.payloadMax(pl)) return null;
      if (pl && PARTS[pl].world && PARTS[pl].mod === 'hub' && WORLDS[PARTS[pl].world].needSat && !St.satsAt(PARTS[pl].world)) return null;
      const rk = pl ? St.rocketFor(pl, dest) : 'sounding'; if (!rk || !St.rocketUnlocked(rk)) return null;
      if (dest === 'station' && !St.stations().length) return null;
      if (dest === 'ark' && !St.arkVessel()) return null;
      const bill = pl ? St.launchBill(rk, pl, dest) : St.launchCost('sounding', null);
      return { pl, dest, rk, bill };
    }
    const canPay = b => S.res.metal >= b.metal && S.res.fuel >= (b.fuel || 0) && (S.res.he3 || 0) >= (b.he3 || 0);
    const fly = pl => flights.filter(f => f.pl === pl).length;
    const modCount = (w, m) => { const b = St.worldBase(w); return (b ? b.base.modules.filter(x => x === m).length : 0) + fly(w === 'selene' ? ({ he3: 'lhe3', hab: 'lhab', mine: 'lmine', ice: 'lice', lab: 'llab' })[m] : `${w}_${m}`); };
    const colonyPlan = { selene: [['he3', 3], ['hab', 4], ['mine', 3], ['ice', 2], ['lab', 2]], rubra: [['farm', 5], ['hab', 3], ['mine', 3], ['ice', 2], ['lab', 1]],
                         ignis: [['mine', 3], ['he3', 2], ['solar', 1], ['hab', 2]], jovus: [['skimmer', 4], ['hab', 2], ['depot', 1], ['lab', 1]], aurelia: [['skimmer', 3], ['hab', 2], ['lab', 1]] };
    function wants() {
      const L = [];
      const push = (pl, dest) => { if (pl && (PAYLOADS[pl].max || PARTS[pl].mod === 'hub' || pl === 'freighter' || PARTS[pl].payload === 'sat' || PARTS[pl].payload === 'station') && fly(pl) > 0 && !(pl === 'comm1' || pl === 'sat2' || pl === 'sat1') ) return;
        if (pl && PARTS[pl].payload === 'sat' && flights.some(f => f.pl === pl && f.dest === dest)) return;
        const x = launchable(pl, dest); if (x) L.push(x); };
      if (S.stats.sounding < 1 || (S.tech.autostage === undefined && S.stats.sounding < 4)) push(null, 'sub');
      if (St.satsAt('terra', 'sat1') < 1) push('sat1', 'leo');
      if (St.satsAt('terra', 'comm1') + fly('comm1') < 10) push('comm1', 'leo');
      for (const [w, d] of [['selene', 'selene'], ['rubra', 'rubra'], ['aurelia', 'aurelia'], ['ignis', 'ignis'], ['jovus', 'jovus']]) if (!St.satsAt(w)) push(S.tech.science ? 'sat2' : 'sat1', d);
      if (!St.stations().length) push('stcore', 'leo');
      else { const m = St.stations()[0].station.modules, c = k => m.filter(x => x === k).length;
        // power and crew room first, as the station panel asks: a Solar Array when the labs run short of power, a Gravity
        // Ring when the berths outgrow the room aboard
        { const pw = St.stationPower(m), cr = St.stationCrew(m);
          if (pw.need > pw.have + fly('marray') * 5) push('marray', 'station'); if (S.tech.lifesup && cr.berths > cr.room + fly('mring') * 24) push('mring', 'station'); }
        if (c('lab') + fly('mlab') < 3) push('mlab', 'station'); if (c('hab') + fly('mhab') < 2) push('mhab', 'station');
        if (c('bio') + fly('mbio') < 1) push('mbio', 'station'); if (c('air') + fly('mair') < 1) push('mair', 'station'); if (c('obs') + fly('mobs') < 1) push('mobs', 'station'); if (c('depot') + fly('mdepot') < 2) push('mdepot', 'station');
        // storage modules once freight flies; the shipyard (docks, crew quarters, more tanks) once the Exodus is on
        if (S.tech.logistics && St.freighters().length) { if (c('silo') + fly('msilo') < 1) push('msilo', 'station'); if (c('he3t') + fly('mhe3t') < 1) push('mhe3t', 'station'); if (c('vault') + fly('mvault') < 1) push('mvault', 'station'); }
        if (S.tech.exodus) {
          const dk = S.tech.drydock ? 2 : 1; if (c('dock') + fly('mdock') < dk) push('mdock', 'station');
          if (c('hab') + fly('mhab') < 4) push('mhab', 'station'); if (c('bio') + fly('mbio') < 2) push('mbio', 'station'); if (c('air') + fly('mair') < 2) push('mair', 'station');
          if (c('silo') + fly('msilo') < 3) push('msilo', 'station'); if (c('he3t') + fly('mhe3t') < 3) push('mhe3t', 'station'); if (c('vault') + fly('mvault') < 2) push('mvault', 'station'); if (c('depot') + fly('mdepot') < 4) push('mdepot', 'station');
        } }
      if (!St.worldBase('selene') && !fly('outpost')) push('outpost', 'selene_surface');
      const sid = { he3: 'lhe3', hab: 'lhab', mine: 'lmine', ice: 'lice', lab: 'llab' };
      for (const w of ['selene', 'rubra', 'ignis', 'jovus', 'aurelia']) {
        const dest = WORLDS[w].dest, b = St.worldBase(w);
        if (!b) { if (w !== 'selene' && !fly(`${w}_hub`)) push(`${w}_hub`, dest); continue; }
        if (S.tech.logistics && !St.freighters(w).length && !flights.some(f => f.pl === 'freighter' && f.dest === dest)) push('freighter', dest);
        for (const [m, n] of colonyPlan[w]) if (modCount(w, m) < n) push(w === 'selene' ? sid[m] : `${w}_${m}`, dest);
        // (prof.transport: a player who sends settlers to any colony with a transport's worth of spare room)
        if (prof.transport) { const air = flights.filter(f => f.pl === 'transport' && f.dest === dest).reduce((n, f) => n + f.seats, 0);
          if (St.colonyRoom(w) - air >= St.transportSeats(w) * (prof.transport.fill || 1)) push('transport', dest); }
      }
      // sleepers come up from Terra on Colonist Transports to the station (they no longer board colony freighters)
      if (St.arkVessel() && St.docks() && St.payloadUnlocked('transport') && St.stationSleeperRoom() >= 1 && !flights.some(f => f.pl === 'transport' && f.dest === 'ark')) push('transport', 'ark');
      // crew for the station: a transport whenever a cabin's worth of berths stands empty
      if (St.homeStation() && St.payloadUnlocked('transport') && St.stationCrewRoom() >= St.stationCrewSeats() && !flights.some(f => f.pl === 'transport' && f.dest === 'station')) push('transport', 'station');
      if (St.arkVessel() && St.docks() && St.arkStillNeeds('metal') > St.holdGet('metal') && St.holdRoom('metal') > St.podCargo('arkpod') && !S.complex.routes.some(r => r.kind === 'ark')) push('arkpod', 'ark');
      // more science satellites where they pay most
      for (const w of sciWorlds) { const d = w === 'terra' ? 'leo' : w; if (St.satsAt(w) && St.satsAt(w) + flights.filter(f => f.dest === d).length < 4) push(S.tech.science ? 'sat2' : 'sat1', d); }
      return L;
    }
    const prices = {};
    // freighter runs, and how full they flew (a report: a freighter flying off again and again with a part load)
    const freight = { runs: 0, metal: 0, first: null };
    const freightLog = (e, f, got, c) => { if (e !== 'unload') return; freight.runs++; freight.metal += (c && c.metal) || 0; if (freight.first == null) freight.first = now; };
    function tryLaunch() {
      if (now < padFreeAt) return false;
      if (HUM && now - lastLaunch < HUM.launchGap * 1000) return false;
      for (const x of wants()) {
        if (!canPay(x.bill)) continue;
        // don't sink everything into extra science satellites while a milestone needs the metal
        S.res.metal -= x.bill.metal; S.res.fuel -= x.bill.fuel || 0; S.res.he3 -= x.bill.he3 || 0; if (x.bill.depot) St.depotTake(x.bill.depot);
        padFreeAt = now + PAD_S[x.dest] * 1000; launches++; lastLaunch = now;
        // what the launch cost against the metal income at the time, per rocket (the cheapest seen): a launch that
        // costs a few seconds of income is one the player can't feel (a report: launch costs "laughably low")
        // (before the Exodus: once the shipyard is on, the extra crew modules and airlocks are mop-up launches)
        if (!S.tech.exodus) { const inc = Math.max(1e-6, (G.R.metal || 0) * 60), mins = x.bill.metal / inc, k = x.rk;
          if (!prices[k] || mins < prices[k].mins) prices[k] = { mins: +mins.toFixed(3), metal: Math.round(x.bill.metal), perMin: Math.round(inc), day: +day().toFixed(2), pl: x.pl }; }
        flights.push({ at: now + FLY_S[x.dest] * 1000, pl: x.pl, dest: x.dest, seats: x.pl === 'transport' ? (x.dest === 'ark' ? Math.min(St.stationSeats(), Math.max(1, St.stationSleeperRoom())) : x.dest === 'station' ? Math.min(St.stationCrewSeats(), Math.max(1, St.stationCrewRoom())) : St.transportSeats(D.DESTS[x.dest].body)) : 0 }); St.countFlight(x.pl, x.dest); if (x.pl === 'transport') note(`transport sent to ${x.dest}: ${fmtN(x.bill.metal)} metal (${(x.bill.metal / Math.max(1e-6, (G.R.metal || 0) * 60)).toFixed(1)} min of income)`); return true;
      }
      return false;
    }
    // ---- base
    function buildStep() {
      const r = S.res, opts = [];
      S.plots.forEach((p, i) => {
        const type = p ? p.b : St.plotType(i);
        if (!p) { opts.push({ c: St.buildCost(type), go: () => { St.buildPlot ? St.buildPlot(i, type) : (S.plots[i] = { b: type, l: 1 }); }, type }); return; }
        if (p.l < St.maxLevel(p.b)) opts.push({ c: St.plotUpCost ? St.plotUpCost(p) : St.upgradeCost(p.b, p.l), go: () => { St.plotUp ? St.plotUp(p) : p.l++; }, type: p.b, L: p.l });
      });
      if (S.pad < PAD.max) opts.push({ c: St.upgradeCost('pad', S.pad), go: () => { S.pad++; }, type: 'pad', pri: (S.tech.heavy && S.pad < 2) || (S.tech.nuclear && S.pad < 3) || (S.tech.colonial && S.pad < 4) });
      if (S.hangar < HANGAR.max) opts.push({ c: St.upgradeCost('hangar', S.hangar), go: () => { S.hangar++; }, type: 'hangar' });
      if (S.obs < OBS.max) opts.push({ c: { metal: OBS.cost[S.obs] }, go: () => { S.obs++; }, type: 'obs' });
      if (S.tech.complex && S.complex.level < COMPLEX.max) opts.push({ c: St.complexUpCost(), go: () => { S.complex.level++; }, type: 'complex', pri: true });
      St.recalc();
      const R = G.R, short = R.demand > R.supply * 0.98;
      // storage gates everything big: if the next priority item costs more than storage holds, grow storage
      const pri = opts.filter(o => o.pri);
      const needCap = Math.max(0, ...pri.map(o => o.c.metal || 0));
      for (const o of opts) {
        let v = 1;
        if (o.type === 'solar' || o.type === 'wind') v = short ? 4 : 0.3;
        if (o.type === 'store') v = R.metalCap < needCap * 1.05 ? 3 : (r.metal > R.metalCap * 0.95 && R.metalCap < 3e5) ? 1 : 0.02;
        if (o.type === 'mine') v = 1.6; if (o.type === 'fuel') v = r.fuel > R.fuelCap * 0.8 ? 0.4 : 1.1;
        if (o.type === 'track') v = S.vessels.some(x => x.kind === 'sat') ? 1.0 : 0.2;
        if (o.type === 'salvage') v = 0.15;
        if (o.type === 'hangar' || o.type === 'obs') v = 0.8;
        if (o.pri) v = 6;
        o.score = v / Math.max(1, o.c.metal);
      }
      opts.sort((a, b) => b.score - a.score);
      if (HUM) { const k = Math.min(opts.length, HUM.pick); for (let i = 0; i < k; i++) { const j = i + Math.floor(rnd() * (k - i)); [opts[i], opts[j]] = [opts[j], opts[i]]; } }
      let n = 0;
      for (const o of opts) {
        if (n > 6) break;
        if (!St.canAfford(o.c)) { if (o.pri) break; continue; }      // save up for a priority item
        St.pay(o.c); o.go(); St.recalc(); n++;
      }
    }
    // ---- research, surveys, logistics, the Ark
    function researchStep() {
      for (let k = 0; k < 4; k++) {
        const open = TECH.filter(t => St.techState(t) === 'open').sort((a, b) => a.cost - b.cost);
        const t = open.find(t => St.canAfford(St.techCost(t))); if (!t) break;
        St.pay(St.techCost(t)); S.tech[t.id] = true; St.recalc(); note(`research ${t.id} · sci/h sat ${Math.round(G.R.src.science.satellites * 3600)} st ${Math.round(G.R.src.science.station * 3600)} out ${Math.round(G.R.src.science.outposts * 3600)}`);
        if (t.id === 'autoroute') for (const f of S.freighters) f.auto = true;
        if (t.id === 'exodus') St.ensureArk(S.ut);
      }
    }
    function surveyStep() { for (const p of St.surveyList(4)) if (St.startSurvey(p)) note(`survey ${p.id}`); }
    function logisticsStep() {
      for (const f of S.freighters) { if (S.tech.autoroute) f.auto = true; else if (!f.t1) St.startRun(f, now); }
      if (S.tech.complex && St.homeStation()) while (S.complex.routes.length < St.complexSlots()) St.addRoute('ark');
    }
    function arkStep() {
      if (!St.arkVessel()) { if (S.tech.exodus) St.ensureArk(S.ut); return; }
      if (St.docks() && !prof.defaultCrew) S.ark.crew = St.dockCrewMax();          // (a player set on the Ark puts every hand on it; prof.defaultCrew leaves the game's default)
      if (S.ark.sec !== lastSec) { note(`ARK section done: ${D.ARK.sections[lastSec].id} · hold ${Math.round(St.holdGet('metal'))} metal, crew ${St.dockCrew()}`); lastSec = S.ark.sec; }
      { const q = Math.floor(St.arkProgress() * 20); if (q > lastQ) { lastQ = q; note(`ARK ${q * 5}% · short of ${S.ark.short || 'nothing'} · hold ${Math.round(St.holdGet('metal'))} metal ${Math.round(St.holdGet('he3'))} He-3 ${Math.round(St.holdGet('fuel'))} t fuel ${Math.round(St.holdGet('sleepers'))} sleepers`); } }
      if (St.haulOpen()) { if (S.tech.autoroute) S.ark.autoHaul = true; for (const k of Object.keys(D.ARK.depart)) while (!St.haulBlock(k)) St.startHaul(k); }   // (tenders out to the bow depot)
      if (!St.arkSection() && St.arkCanDepart()) { S.ark.departed = true; departed = true; note('EXODUS LAUNCHED'); }
    }
    function tickWorld(dt) {
      St.recalc(); St.econTick(dt); setClock();
      St.tickFreight(now, freightLog); St.tickComplex(now); St.tickSurveys(now);
      for (let i = flights.length - 1; i >= 0; i--) if (flights[i].at <= now) { outcome(flights[i].pl, flights[i].dest, flights[i]); flights.splice(i, 1); St.recalc(); }
      St.checkGoals(() => {});
      { const n = St.goalsDoneCount(); if (n !== goalSeen) { for (const g of St.GOALS) if (St.goalDone(g) && !seenGoals.has(g.text)) { seenGoals.add(g.text); note(`goal ${St.GOALS.indexOf(g) + 1}: ${g.text}`); } goalSeen = n; } }
    }
    // ---- the day
    const DAYS = prof.maxDays || 200;
    for (let d = 0; d < DAYS && !departed; d++) {
      const plan = (d === 0 && prof.firstDay) ? prof.firstDay : prof.sessions;
      if (St.bases().length) note(`pop day ${d}: ${St.bases().map(b => `${b.body} ${Math.round(b.base.pop)}/${St.colonyCap(b)}`).join(', ')}`);
      for (const [hour, mins] of plan) {
        const t = 1.8e12 + d * 864e5 + hour * 36e5;
        if (t > now) { const away = (t - now) / 1000; now = t; setClock(); St.recalc(); { const a = Math.min(St.OFFLINE_CAP, away); St.econTick(a, St.awaySci(a), true); } St.tickFreight(now, freightLog); St.tickComplex(now); St.tickSurveys(now); St.checkGoals(() => {}); }
        padFreeAt = now + padRem; padRem = 0;
        sessions++;
        const end = now + mins * 60e3; let k = 0;
        const every = HUM ? Math.max(1, Math.round(HUM.every / 5)) : 3;
        while (now < end && !departed) {
          const dt = 5; now += dt * 1000; activeSec += dt; tickWorld(dt);
          if (prof.fullPop) for (const b of St.bases()) b.base.pop = St.colonyCap(b);          // (balance probe: colonies always full)
          if (k++ % every === 0) { researchStep(); surveyStep(); logisticsStep(); arkStep(); tryLaunch(); buildStep(); }
        }
        // flights still in the air when the app closes fly on while it is closed (caught up when it opens again)
        padRem = Math.max(0, padFreeAt - now);
      }
    }
    return { departed, days: +day().toFixed(2), activeMin: Math.round(activeSec / 60), sessions, launches, goal: S.goal, log, prices, freight: Object.assign({}, freight, { days: freight.first == null ? 0 : +((now - freight.first) / 864e5).toFixed(2), n: S.freighters.length, hold: St.freightHold().metal }),
             res: S.res, ark: S.ark, colonists: St.totalColonists(), plots: S.plots, pad: S.pad, R: { metal: G.R.metal, sci: G.R.science, he3: G.R.he3, cap: G.R.metalCap }, complex: S.complex, needs: St.arkNeeds(), stations: St.stations().map(x => x.station.modules), bases: St.bases().map(b => [b.body, b.base.modules.length, Math.round(b.base.pop), St.colonyCap(b)]), routeBlock: S.complex.routes.map(r => St.routeBlock(r)) };
  };
})();

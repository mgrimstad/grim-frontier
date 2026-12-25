# Grim Frontier test: the Ark endgame. Plays the end of the game the way a player meets it and tries to break it:
#  1. draws the Ark at every build stage (each section part-built and done), every stockpile level and every phase of
#     a tender run, close up and zoomed out, in the real flight view: no errors, and no frame slower than the budget
#  2. hauls the departure load by hand through the Missions card's Haul buttons: tenders go out, the buttons lock
#     when every tender is out, loads arrive at half the run, the depot spheres' bays fill, nothing is lost or doubled
#  3. "Keep hauling" through a night away (offline catch-up) fills the stockpile, then the Exodus launches
#  4. awkward cases: an empty hold, part loads, a dock undocked while its tender is out, a save and reload with tenders
#     in flight, an old save with a half-loaded stockpile and no tenders
#  5. the station end: tenders parked, loading, leaving and coming home at the station depot
# Usage: python3 tools/test/arkbot.py
import asyncio, os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from h import *

BUDGET_MS = 60          # a frame slower than this (headless, 412 px) is flagged
SETUP = r"""() => { const {G, St} = __gf, S = G.S; S.dev = false; S.warp = 0; S.autoWarp = false;
  const st = St.homeStation(); for (const m of ['dock', 'dock', 'silo', 'he3t', 'he3t', 'hab', 'hab', 'hab']) st.station.modules.push(m);
  S.tech.exodus = true; St.ensureArk(S.ut); S.ark.sec = 5; S.ark.got = {}; S.ark.work = 0; S.ark.dep = {}; S.ark.haul = []; S.ark.autoHaul = false;
  St.recalc(); St.save(); return { tenders: St.tenders(), open: St.haulOpen(), depart: __gf.D.ARK.depart }; }"""

REALCLOCK = "() => { const f = document.createElement('iframe'); f.style.display = 'none'; document.body.appendChild(f); window.__realNow = f.contentWindow.performance.now.bind(f.contentWindow.performance); }"
async def main():
  run = Run('arkbot'); os.makedirs('/tmp/gf-test', exist_ok=True)
  async with async_playwright() as p:
    b = await browser_launch(p); ctx, pg = await page(b, run, det=True); await late(pg)
    info = await ev(pg, SETUP); run.note(f'setup {info}')
    if not info['open']: run.find('high', 'hauling is not open with the last section under way and docks at the station', info=info)
    # a real-time clock for frame cost (the page's own clock is the test's virtual one)
    await ev(pg, REALCLOCK)
    timed = """async (n) => { const R = window.__realNow; let worst = 0, sum = 0; for (let i = 0; i < n; i++) { const t0 = R(); window.__step(1); const d = R() - t0; worst = Math.max(worst, d); sum += d; } return { worst, avg: sum / n }; }"""

    # ---- 1. every build stage, stock level and tender phase, in the flight view
    await ev(pg, "() => { const {G, UI} = __gf; const a = G.S.vessels.find(v => v.kind === 'ark'); G.S.active = a.id; UI.setTab('flight'); UI.setCamMode('close'); }")
    await step(pg, 30)
    combos = 0; slow = []
    for sec in range(0, 7):
      for prog in ([0.05, 0.5, 0.95] if sec < 6 else [0]):
        for stock in ([0, 0.5, 1] if sec >= 5 else [0]):
          for us in ([[], [0.35], [0.46, 0.6], [0.05, 0.9]] if sec >= 5 else [[]]):
            for zoom in [1.0, 3.5, 0.25]:
              js = f"""() => {{ const {{G, St, App}} = __gf, S = G.S, A = __gf.D.ARK; S.ark.sec = {sec}; S.ark.got = {{}};
                const sc = A.sections[{sec}]; S.ark.work = sc ? sc.work * {prog} : 0;
                for (const k in A.depart) S.ark.dep[k] = A.depart[k] * {stock};
                S.ark.haul = {json.dumps(us)}.map((u, i) => ({{ k: ['he3', 'fuel', 'sleepers'][i % 3], amt: 10, t: u * A.haul.time, done: u >= 0.5 }}));
                App.cam.closeMul = {zoom}; }}"""
              await ev(pg, js)
              r = await ev(pg, timed, 6); combos += 1
              if r['worst'] > BUDGET_MS: slow.append((sec, prog, stock, us, zoom, round(r['worst'])))
    run.note(f'drew {combos} Ark states')
    fb = await ev(pg, "async () => (await import('/js/art2.js')).failedArt()")
    if fb: run.find('high', 'drawings fell back to their old art', which=fb)
    for x in slow[:8]: run.find('low', f'slow frame {x[5]} ms', sec=x[0], prog=x[1], stock=x[2], haul=x[3], zoom=x[4])
    await pg.screenshot(path='/tmp/gf-test/arkbot_view.png')

    # ---- 2. hauling by hand through the Missions card
    await ev(pg, """() => { const {G, St, UI} = __gf, S = G.S; S.ark.sec = 5; S.ark.work = 0; S.ark.dep = {}; S.ark.haul = []; S.hold.he3 = 5000; S.hold.sleepers = 40; St.holdAdd('fuel', 1e9); St.recalc(); UI.setTab('goals'); }""")
    await step(pg, 10)
    btns = await ev(pg, "() => [...document.querySelectorAll('button')].filter(b => /^Haul /.test(b.textContent)).map(b => [b.textContent, b.disabled])")
    run.note(f'haul buttons {btns}')
    if len(btns) != 3: run.find('high', 'the Missions card does not show three Haul buttons during the last section', got=btns)
    before = await ev(pg, "() => { const {G, St} = __gf; return { he3: St.holdGet('he3'), fuel: St.holdGet('fuel'), sl: St.holdGet('sleepers') }; }")
    clicked = []
    for label in ['Haul He-3', 'Haul fuel', 'Haul sleepers']:
      ok = await ev(pg, f"() => {{ const b = [...document.querySelectorAll('button')].find(b => b.textContent === '{label}'); if (!b || b.disabled) return false; b.click(); return true; }}")
      clicked.append(ok); await step(pg, 4)
    st = await ev(pg, "() => { const {G, St} = __gf, S = G.S; return { haul: S.ark.haul.map(h => [h.k, Math.round(h.amt)]), free: St.tendersFree(), tenders: St.tenders(), blocks: ['he3','fuel','sleepers'].map(k => St.haulBlock(k)) }; }")
    run.note(f'clicked {clicked} -> {st}')
    if clicked[:2] != [True, True]: run.find('high', 'Haul buttons did not send tenders', clicked=clicked)
    if clicked[2]: run.find('high', 'a third tender went out with only two Construction Docks', state=st)
    if st['blocks'][2] != 'Every tender is out': run.find('med', 'the sleepers button does not say every tender is out', blocks=st['blocks'])
    # loads arrive at half the run, the tenders come home at the end
    T = await ev(pg, "() => __gf.D.ARK.haul.time")
    await ev(pg, f"() => __gf.St.econTick({T * 0.49})")
    mid = await ev(pg, "() => JSON.stringify(__gf.G.S.ark.dep)")
    await ev(pg, f"() => __gf.St.econTick({T * 0.02})"); await step(pg, 3)
    arr = await ev(pg, "() => ({ dep: __gf.G.S.ark.dep, n: __gf.G.S.ark.haul.length, done: __gf.G.S.ark.haul.map(h => h.done) })")
    await ev(pg, f"() => __gf.St.econTick({T * 0.5})")
    back = await ev(pg, "() => __gf.G.S.ark.haul.length")
    run.note(f'before half {mid} · after half {arr} · after the run {back} out')
    if mid not in ('{}',): run.find('med', 'a load arrived before half the run', dep=mid)
    if not (arr['dep'].get('he3', 0) > 0 and arr['dep'].get('fuel', 0) > 0): run.find('high', 'loads did not arrive at half the run', state=arr)
    if back != 0: run.find('med', 'tenders did not come home at the end of the run', out=back)
    after = await ev(pg, "() => { const {G, St} = __gf; return { he3: St.holdGet('he3'), fuel: St.holdGet('fuel'), dep: G.S.ark.dep }; }")
    lost = (before['he3'] - after['he3']) - after['dep'].get('he3', 0)
    if abs(lost) > 1e-6: run.find('high', 'He-3 lost or doubled between the hold and the Ark', diff=lost)
    toasts = await ev(pg, "() => [...document.querySelectorAll('#toasts > *, .toast')].map(e => e.textContent).join(' | ')")
    if 'bow' in toasts: run.find('low', 'a toast still says bow depot', toasts=toasts[:200])

    # ---- 3. Keep hauling through a night away, then the Exodus
    await ev(pg, """() => { const {G, St} = __gf, S = G.S; S.ark.sec = 6; S.ark.dep = {}; S.ark.haul = []; S.tech.autoroute = true; S.ark.autoHaul = true; S.hold.he3 = 9e5; S.hold.sleepers = 9e5; St.holdAdd('fuel', 1e9); }""")
    for _ in range(12): await ev(pg, "() => { const {St} = __gf; St.recalc(); St.econTick(3600, 3600, true); St.holdAdd('fuel', 1e9); __gf.G.S.hold.he3 = 9e5; __gf.G.S.hold.sleepers = 9e5; }")
    night = await ev(pg, "() => { const {G, St} = __gf, S = G.S, A = __gf.D.ARK; return { dep: S.ark.dep, can: St.arkCanDepart(), over: Object.keys(A.depart).filter(k => (S.ark.dep[k] || 0) > A.depart[k] + 1e-6) }; }")
    run.note(f'after a night of Keep hauling {night}')
    if not night['can']: run.find('high', 'Keep hauling through a night away did not fill the stockpile', state=night)
    if night['over']: run.find('high', 'the stockpile went over what the crossing needs', kinds=night['over'])
    await ev(pg, "() => __gf.UI.setTab('goals')"); await step(pg, 10)
    launched = await ev(pg, "() => { window.__noVesper = true; const b = [...document.querySelectorAll('button')].find(b => /Launch the Exodus/i.test(b.textContent)); if (!b) return 'no button'; if (b.disabled) return 'disabled'; b.click(); const L = [...document.querySelectorAll('#modal-btns .btn')].find(b => /LEAVE SOL/.test(b.textContent)); if (!L) return 'no leaving sheet'; L.click(); return 'clicked'; }")
    for _ in range(40): await step(pg, 60, 100)
    dep = await ev(pg, "() => ({ leaving: !!__gf.G.S.ark.leaving, departed: !!__gf.G.S.ark.departed, modal: (document.querySelector('#modal') || {}).textContent || '' })")
    run.note(f'launch {launched} -> {dict(leaving=dep["leaving"], departed=dep["departed"])}')
    if launched != 'clicked': run.find('high', 'could not launch the Exodus with the stockpile full', got=launched)
    elif not (dep['leaving'] or dep['departed']): run.find('high', 'the Exodus button did nothing')
    await pg.screenshot(path='/tmp/gf-test/arkbot_launch.png')
    await ctx.close()

    # ---- 4. awkward cases, on a fresh page
    ctx, pg = await page(b, run, det=True); await late(pg); await ev(pg, SETUP)
    r = await ev(pg, """() => { const {G, St} = __gf, S = G.S, out = {};
      S.hold.he3 = 0; S.hold.sleepers = 0; out.empty = ['he3', 'sleepers'].map(k => St.haulBlock(k));
      S.hold.he3 = 123; out.partOk = St.startHaul('he3'); out.partAmt = S.ark.haul[0] && S.ark.haul[0].amt; out.holdAfter = St.holdGet('he3');
      S.hold.sleepers = 7; St.startHaul('sleepers');
      const st = St.homeStation(); st.station.modules = st.station.modules.filter((m, i, a) => m !== 'dock' || a.indexOf('dock') !== i);   // undock one dock with both tenders out
      St.recalc(); out.freeAfterUndock = St.tendersFree();
      St.econTick(__gf.D.ARK.haul.time); out.depAfter = { ...S.ark.dep }; out.outAfter = S.ark.haul.length;
      out.negHold = ['he3', 'sleepers'].filter(k => St.holdGet(k) < -1e-9);
      return out; }""")
    run.note(f'awkward cases {r}')
    if r['empty'] != ['Nothing in the hold'] * 2: run.find('med', 'an empty hold does not block hauling', got=r['empty'])
    if not r['partOk'] or abs((r['partAmt'] or 0) - 123) > 1e-6: run.find('med', 'a part load of what the hold has did not go out', got=r)
    if r['freeAfterUndock'] < 0: run.find('high', 'free tenders went negative after a dock was undocked')
    if abs(r['depAfter'].get('he3', 0) - 123) > 1e-6 or abs(r['depAfter'].get('sleepers', 0) - 7) > 1e-6: run.find('high', 'tenders in flight lost their loads when a dock was undocked', got=r['depAfter'])
    if r['negHold']: run.find('high', 'the hold went negative', kinds=r['negHold'])
    # save and reload with a tender in flight
    await ev(pg, "() => { const {G, St} = __gf, S = G.S; S.hold.he3 = 5000; St.recalc(); St.startHaul('he3'); S.ark.haul[0].t = 30; St.save(); }")
    await pg.reload(); await pg.wait_for_timeout(900); await pg.evaluate("window.__step(5)")
    rl = await ev(pg, "() => ({ haul: __gf.G.S.ark.haul, dep: __gf.G.S.ark.dep })")
    run.note(f'after reload {rl}')
    if not rl['haul'] or rl['haul'][0]['k'] != 'he3': run.find('high', 'a tender in flight was lost on reload', got=rl)
    # an old save: the stockpile half loaded the old way, no tenders, no haul fields
    await ev(pg, "() => { const {G, St} = __gf, S = G.S; delete S.ark.haul; delete S.ark.autoHaul; S.ark.dep = { he3: 1000, fuel: 50, sleepers: 3 }; S.ark.haul = 'junk'; St.save(); }")
    await pg.reload(); await pg.wait_for_timeout(900); await pg.evaluate("window.__step(5)")
    od = await ev(pg, "() => ({ haul: __gf.G.S.ark.haul, auto: __gf.G.S.ark.autoHaul, dep: __gf.G.S.ark.dep, block: __gf.St.haulBlock('he3') })")
    run.note(f'old save {od}')
    if not isinstance(od['haul'], list) or od['auto'] is not False: run.find('high', 'an old save did not get clean tender fields', got=od)
    await ctx.close()

    # ---- 5. the station end: tenders at the station depot in every phase
    ctx, pg = await page(b, run, det=True); await late(pg); await ev(pg, SETUP); await ev(pg, REALCLOCK)
    await ev(pg, "() => { const {G, UI} = __gf; const st = __gf.St.homeStation(); G.S.active = st.id; UI.setTab('flight'); UI.setCamMode('close'); }")
    for us in [[], [0.03], [0.15], [0.85, 0.97], [0.5]]:
      for zoom in [1.0, 2.5]:
        await ev(pg, f"() => {{ const {{G, App}} = __gf, A = __gf.D.ARK; G.S.ark.haul = {json.dumps(us)}.map((u, i) => ({{ k: ['he3', 'fuel'][i % 2], amt: 10, t: u * A.haul.time, done: u >= 0.5 }})); App.cam.closeMul = {zoom}; }}")
        w = await ev(pg, timed, 6)
        if w['worst'] > BUDGET_MS: run.find('low', f'slow station frame {round(w["worst"])} ms', haul=us, zoom=zoom)
    await pg.screenshot(path='/tmp/gf-test/arkbot_station.png')
    fb = await ev(pg, "async () => (await import('/js/art2.js')).failedArt()")
    if fb: run.find('high', 'drawings fell back to their old art at the station', which=fb)
    await ctx.close(); await b.close()
  for e in run.errs[:10]: run.find('high', 'page error: ' + e[:240])
  save_report(run)
  bad = [f for f in run.findings if f['sev'] in ('high', 'med')]
  print(f'ARKBOT: {len(bad)} problems ({len([f for f in run.findings if f["sev"] == "high"])} serious), {len(run.errs)} errors')
asyncio.run(main())

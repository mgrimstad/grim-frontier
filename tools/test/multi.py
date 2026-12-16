# Grim Frontier test suite: multi.py (see tools/test/README.md)
import os
# Five flights at once (2 → Aurelia, 2 → Rubra, 1 → Selene) while a bot clicks around: switching vessels, map/close,
# focusing bodies, tabs, warp up/down, panning and zooming, and answering go-prompts (as a player would, on whichever
# ship asks). Logs every mission failure with the context leading up to it, and watches the camera for spinning:
# how fast the world swings round the screen (the angle to Sol and to Terra from the view centre, per real second)
# and how fast the view rotation itself changes.
import asyncio, sys, json, random, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from h import *
from t6 import rollout, GO
SEED = int(sys.argv[1]) if len(sys.argv) > 1 else 1
DUR = float(sys.argv[2]) if len(sys.argv) > 2 else 600       # simulated real seconds of play after the launches
TAG = f'multi{SEED}'
rnd = random.Random(SEED)
ACTIONS = ['pick', 'pick', 'mode', 'focus', 'focus_selene', 'tab', 'warp_up', 'warp_up', 'warp_dn', 'pan', 'zoom', 'fleet', 'base_pick', 'idle', 'idle']
STATE = r"""(ids)=>{ const {G,St,App,O,BODIES}=__gf, S=G.S, c=App.cam;
  const ships = ids.map(id=>{ const v=St.byId(id); return v ? [id, v.name, v.mission ? v.mission.dest : null, v.mission ? v.mission.step : 'none', v.mission && v.mission.why || null, v.mode, v.body] : [id, null, null, 'gone', null, null, null]; });
  const ang = (b)=>{ const p=O.bodyAbs(b,S.ut); return Math.atan2(p.y - c.lastCy, p.x - c.lastCx); };
  const fa = c.focus ? (c.focus.type + ':' + (c.focus.id || '')) : '';
  return { fade:c.fadeAt||0, ut:S.ut, rate:App.rate||0, tab:App.tab, mode:c.mode, focus:fa, active:S.active, rot:c.rot||0, aSol:ang('sol'), aTerra:ang('terra'), aSelene:ang('selene'), scale:c.scale, ships,
           gates: S.vessels.filter(v=>v.mission&&v.mission.gate).map(v=>v.id) }; }"""

async def act(pg, a):
  if a == 'pick':
    await ev(pg, "()=>{ const S=__gf.G.S; const xs=S.vessels.filter(v=>v.kind==='ship'); if(!xs.length) return; const v=xs[Math.floor(Math.random()*xs.length)]; S.active=v.id; __gf.UI.setTab('flight'); }")
  elif a == 'base_pick':
    await ev(pg, "()=>{ const S=__gf.G.S; const xs=S.vessels.filter(v=>v.kind!=='ship'); const v=xs[Math.floor(Math.random()*xs.length)]; S.active=v.id; __gf.UI.setTab('flight'); }")
  elif a == 'mode':
    await ev(pg, "()=>{ const c=__gf.App.cam; __gf.UI.setCamMode(c.mode==='map'?'close':'map'); }")
  elif a == 'focus':
    b = rnd.choice(['terra', 'selene', 'aurelia', 'rubra', 'sol', 'jovus'])
    await ev(pg, f"()=>{{ __gf.UI.setTab('flight'); __gf.UI.focusBody('{b}'); }}")
  elif a == 'focus_selene':
    await ev(pg, "()=>{ __gf.UI.setTab('flight'); __gf.UI.focusBody('selene'); }")
  elif a == 'tab':
    await ev(pg, f"()=>__gf.UI.setTab('{rnd.choice(['base', 'flight', 'tech', 'launch', 'flight'])}')")
  elif a in ('warp_up', 'warp_dn'):
    for _ in range(rnd.randint(1, 3)):
      await ev(pg, f"()=>{{ const b=document.getElementById('hud-{'warp-up' if a == 'warp_up' else 'warp-dn'}'); if(b&&!b.disabled&&b.offsetParent) b.click(); }}")
  elif a == 'pan':
    x, y = rnd.uniform(80, 330), rnd.uniform(200, 500)
    await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x + rnd.uniform(-120, 120), y + rnd.uniform(-120, 120), steps=5); await pg.mouse.up()
  elif a == 'zoom':
    await pg.mouse.move(206, 330)
    for _ in range(rnd.randint(1, 4)): await pg.mouse.wheel(0, rnd.choice([-240, 240]))
  elif a == 'fleet':
    await ev(pg, "()=>{ const b=document.getElementById('fleetbtn'); if(b&&b.offsetParent) b.click(); }")
    await ev(pg, "()=>{ const t=[...document.querySelectorAll('#modal .vrow, #modal button, #modal .row')].filter(e=>e.offsetParent); if(t.length) t[Math.floor(Math.random()*t.length)].click(); }")
    await dismiss(pg)

async def main():
  run = Run(TAG)
  async with async_playwright() as p:
    b = await browser_launch(p); ctx, pg = await page(b, run, det=True); await dismiss(pg)
    await ev(pg, "(t)=>{const S=__gf.G.S; S.dev=true; for(const x of t) S.tech[x]=true; S.pad=6; S.hangar=6; S.autoWarp=true; for (const k in S.res) S.res[k]=Math.max(S.res[k],1e6); __gf.St.recalc();}", await techs(pg))
    ids = []
    for dest in ['aurelia', 'rubra', 'aurelia', 'rubra', 'selene']:
      before = await ev(pg, "__gf.G.S.vessels.map(v=>v.id)")
      ok = await rollout(pg, dest, 'sat1'); await ev(pg, GO)
      new = await ev(pg, "(b)=>__gf.G.S.vessels.filter(v=>v.kind==='ship'&&!b.includes(v.id)).map(v=>v.id)", before)
      vid = new[0] if new else None; ids.append(vid)
      run.note(f'launched {dest}: rollout={ok} id={vid}')
      for _ in range(1500):                                      # the next can roll out once this one is in orbit
        await ev(pg, "window.__step(5, 100)")
        md = await ev(pg, "(id)=>{ const v=__gf.St.byId(id); return v ? [v.mode, v.mission && v.mission.step, !!(v.mission && v.mission.gate)] : ['gone'] }", vid)
        if md[0] == 'gone' or (md[0] == 'rails' and md[1] not in ('ascent',)): break
        if len(md) > 2 and md[2]: await ev(pg, f"()=>{{ __gf.G.S.active={vid}; __gf.UI.setTab('flight'); }}"); await ev(pg, GO)
    hist, log, spins, fails, seen_fail, hist_of = [], [], [], [], set(), {}
    last_act = -9
    prev = await ev(pg, STATE, ids); t = 0.0; recent = []
    nxt = 0
    while t < DUR:
      if t >= nxt:
        a = rnd.choice(ACTIONS); recent = (recent + [f'{t:.0f}:{a}'])[-8:]; last_act = t
        try: await act(pg, a)
        except Exception as e: run.note(f'action {a} failed: {str(e)[:80]}')
        nxt = t + rnd.uniform(1.0, 5.0)
      # a player answers go-prompts, sometimes after a little while
      st = prev
      if st['gates'] and rnd.random() < 0.08:
        gid = rnd.choice(st['gates'])
        await ev(pg, f"()=>{{ const S=__gf.G.S; S.active={gid}; __gf.UI.setTab('flight'); }}"); await ev(pg, "window.__step(1, 33)")
        await ev(pg, GO)
        recent = (recent + [f'{t:.0f}:go#{gid}'])[-8:]; last_act = t
      e = await pg.evaluate("window.__step(3, 1000/30)"); t += 0.1
      if e: run.find('high', 'frame error', e=str(e)[:200], recent=recent)
      cur = await ev(pg, STATE, ids)
      # spin: how fast things swing round the view centre while the view stays on the same focus and scale
      if t - last_act > 0.6 and cur['fade'] == prev['fade'] and cur['tab'] == 'flight' and prev['tab'] == 'flight' and cur['focus'] == prev['focus'] and cur['mode'] == prev['mode'] and abs(math.log(max(cur['scale'], 1e-30) / max(prev['scale'], 1e-30))) < 0.05:
        w = lambda a, b: abs(math.atan2(math.sin(a - b), math.cos(a - b)))
        da = w(cur['aSol'], prev['aSol']) / 0.1 if cur['focus'] not in ('body:sol',) else 0
        dr = w(cur['rot'], prev['rot']) / 0.1
        if da > 3 or dr > 3:                                  # more than ~half a turn a second
          spins.append(dict(t=round(t, 1), da=round(da, 1), dr=round(dr, 1), mode=cur['mode'], focus=cur['focus'], rate=round(cur['rate']), active=cur['active'], recent=recent[-4:]))
      for s in cur['ships']:
        h = hist_of.setdefault(s[0], [])
        if not h or h[-1] != s[3]: h.append(s[3])
        if s[3] == 'failed' and s[0] not in seen_fail:
          seen_fail.add(s[0]); fails.append(dict(t=round(t, 1), id=s[0], name=s[1], dest=s[2], why=s[4], mode=s[5], body=s[6], rate=round(cur['rate']), tab=cur['tab'], camera=cur['mode'], focus=cur['focus'], active=cur['active'], recent=recent))
          run.find('high', f"mission failed: {s[1]} → {s[2]}: {s[4]}", ctx=fails[-1])
      prev = cur
      if all(s[3] in ('done', 'failed', 'gone') for s in cur['ships']): break
    final = await ev(pg, STATE, ids)
    run.note('end: ' + json.dumps([s[1:5] for s in final['ships']]))
    if spins:
      run.find('high', f'camera spin: {len(spins)} frames', first=spins[:6])
    run.note('histories: ' + json.dumps({str(k): v for k, v in hist_of.items()}))
    json.dump(dict(fails=fails, spins=spins, final=final['ships'], hist=hist_of), open(f'/tmp/gf-test/{TAG}_detail.json', 'w'), indent=1)
    save_report(run); await b.close()
asyncio.run(main())

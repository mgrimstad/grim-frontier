# Grim Frontier test suite: golden.py (see tools/test/README.md)
import asyncio, sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from h import *
OUT=sys.argv[1]; os.makedirs(OUT, exist_ok=True)
ONLY=sys.argv[2].split(',') if len(sys.argv)>2 else None
UT0 = 5_000_000.0
SETUT = "(f) => { const S=__gf.G.S, D=__gf.BODIES.terra.rot; S.ut = Math.floor(%f/D)*D + D*f; }" % UT0
async def scene_base(pg, tod, wx, scroll=None):
  await ev(pg, f"() => {{ globalThis.__wx={json.dumps(wx)}; __gf.UI.setTab('base'); }}"); await ev(pg, SETUT, tod)
  if scroll is not None: await ev(pg, f"() => {{ __gf.App.baseScrollTo = 99999*{scroll}; }}")
async def scene_vessel(pg, name, mode, tod=0.3):
  await ev(pg, SETUT, tod)
  await ev(pg, f"() => {{ const {{G,UI}}=__gf; globalThis.__wx={{cloud:0.35,rain:0,wind:6}}; G.S.active=G.S.vessels.find(v=>v.name==={json.dumps(name)}).id; UI.setTab('flight'); UI.setCamMode('{mode}'); }}")
async def main():
  run=Run('golden')
  async with async_playwright() as p:
    b=await browser_launch(p)
    ctx,pg=await page(b, run, dpr=1, det=True); await late(pg)
    scenes=[]
    for tod,t in [(0.0,'a'),(0.25,'b'),(0.5,'c'),(0.75,'d')]: scenes.append((f'base_clear_{t}', lambda tod=tod: scene_base(pg, tod, {'cloud':0.35,'rain':0,'wind':6})))
    scenes.append(('base_rain', lambda: scene_base(pg, 0.0, {'cloud':0.9,'rain':0.8,'wind':14})))
    scenes.append(('base_scroll_mid', lambda: scene_base(pg, 0.0, {'cloud':0.35,'rain':0,'wind':6}, 0.5)))
    scenes.append(('base_scroll_end', lambda: scene_base(pg, 0.0, {'cloud':0.35,'rain':0,'wind':6}, 1.0)))
    names=await ev(pg, "__gf.G.S.vessels.map(v=>v.name)")
    for n in names:
      for m in ['close','map']: scenes.append((f'v_{n.replace(" ","")}_{m}', lambda n=n,m=m: scene_vessel(pg, n, m)))
    for n in ['selene','rubra','ignis']: scenes.append((f'v_{n}_night', lambda n=n: scene_vessel(pg, n, 'close', 0.7)))
    scenes.append(('system', lambda: ev(pg, "() => { __gf.UI.setTab('flight'); __gf.UI.focusBody('sol'); }")))
    for t in ['launch','tech','goals']: scenes.append((f'tab_{t}', lambda t=t: ev(pg, f"() => __gf.UI.setTab('{t}')")))
    await vt(pg)
    for name, fn in scenes:
      if ONLY and name not in ONLY: continue
      await ev(pg, "() => window.__seed(1234567)")
      await fn(); await step(pg, 3); await ev(pg, "() => { __gf.App.cam.snap = true; }")
      e=await step(pg, 120)
      if e: run.find('error', f'{name}: {e}')
      await pg.screenshot(path=f'{OUT}/{name}.png')
    # pad scenes in a fresh page
    await ctx.close()
    ctx,pg=await page(b, run, dpr=1, det=True); await dismiss(pg)
    await ev(pg, "(t)=>{const S=__gf.G.S; S.dev=true; for(const x of t) S.tech[x]=true; S.pad=2; S.autoWarp=false; __gf.St.recalc(); globalThis.__wx={cloud:0.35,rain:0,wind:6};}", await techs(pg))
    await ev(pg, SETUT, 0.0)
    await ev(pg, "()=>{__gf.G.S.pick={dest:'leo',payload:'sat1'}; __gf.UI.setTab('launch');}"); await pg.wait_for_timeout(300)
    await ev(pg, "(()=>{const b=[...document.querySelectorAll('#page button')].filter(e=>e.offsetParent&&/ROLL OUT/.test(e.innerText)&&e.className.includes('big')); b[b.length-1].click()})()")
    await vt(pg); await ev(pg, "() => window.__seed(7654321)"); await step(pg, 120)
    if not ONLY or 'pad_rollout' in ONLY: await pg.screenshot(path=f'{OUT}/pad_rollout.png')
    await ev(pg, "document.getElementById('hud-stage').click()"); await step(pg, 60*9, 1000/60)
    if not ONLY or 'pad_liftoff' in ONLY: await pg.screenshot(path=f'{OUT}/pad_liftoff.png')
    await step(pg, 600, 100)
    if not ONLY or 'ascent' in ONLY: await pg.screenshot(path=f'{OUT}/ascent.png')
    save_report(run); await b.close()
asyncio.run(main())

import asyncio, sys, json, time
sys.path.insert(0,'/tmp/gft'); from h import *
from t6 import rollout, GO, SHIPS
async def main():
  run=Run('bgland')
  async with async_playwright() as p:
    b=await browser_launch(p)
    ctx,pg=await page(b, run, det=True); await late(pg)
    await ev(pg, "() => { __gf.G.S.autoWarp=true; }")
    await rollout(pg, 'selene_surface', 'lhab'); await ev(pg, GO); await ev(pg, "window.__step(50, 100)")
    await ev(pg, "() => { const S=__gf.G.S; S.active=S.vessels.find(v=>v.name==='Grim Station').id; __gf.UI.setTab('flight'); }")
    prev=None; t0=time.time()
    for it in range(3000):
      await ev(pg, "window.__step(5, 100)")
      s=await ev(pg, SHIPS+".concat([[__gf.App.rate|0, __gf.G.S.warp]])")
      key=s[0][2] if len(s)>1 else 'none'
      if key!=prev: run.note(f'it{it} {s}'); prev=key
      if len(s)==1 or time.time()-t0>300: break
    print(run.errs[:3]); await b.close()
asyncio.run(main())

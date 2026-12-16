# Grim Frontier test suite: mtime.py (see tools/test/README.md)
import os
import asyncio, sys, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from h import *
from t6 import rollout, GO
CASES=[('leo','sat1'),('selene_surface','lhab'),('rubra','sat1')]
async def main():
  run=Run('mt'); res={}
  async with async_playwright() as p:
    b=await browser_launch(p)
    for d,pl in CASES:
      ctx,pg=await page(b, run, det=True); await late(pg)
      await ev(pg, "() => { const S=__gf.G.S; S.autoWarp=true; }")
      ok=await rollout(pg,d,pl)
      t0=await ev(pg,"window.__vt.t"); await ev(pg, GO)
      vid=await ev(pg,"__gf.St.active()&&__gf.St.active().id")
      padfree=None; done=None; t1=time.time()
      for it in range(30000):
        await ev(pg, "window.__step(10, 100)")
        st=await ev(pg, f"(()=>{{const v=__gf.St.byId({vid}); return v?[v.mission&&v.mission.step, v.mode]:null}})()")
        t=(await ev(pg,"window.__vt.t")-t0)/1000
        if padfree is None and (st is None or st[0] not in ('launch','ascent')): padfree=t
        if st and str(st[0]).startswith('land') and t>0 and int(t)%8==0: await pg.screenshot(path=f'/tmp/gf-test/padshot_{int(t)}.png', clip={'x':0,'y':95,'width':412,'height':470})
        if st is None or st[0] in ('done','failed') or (st[0] in ('return','return_burn','return_coast','reentry')): done=t; break
        if time.time()-t1>560: break
      res[d]=dict(ok=ok, pad_s=padfree, mission_s=done, end=st)
      print(d, res[d], flush=True); await ctx.close()
    json.dump(res, open('/tmp/gf-test/mtime.json','w'), indent=1)
    await b.close()
asyncio.run(main())

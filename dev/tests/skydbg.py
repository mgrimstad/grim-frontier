import asyncio, sys, json
sys.path.insert(0,'/tmp/gft'); from h import *
from t6 import rollout, GO
async def main():
  run=Run('sd')
  async with async_playwright() as p:
    b=await browser_launch(p)
    ctx,pg=await page(b, run, dpr=1, det=True); await dismiss(pg)
    await ev(pg, "(t)=>{const S=__gf.G.S; S.dev=true; for(const x of t) S.tech[x]=true; S.pad=2; S.autoWarp=true; __gf.St.recalc(); S.ut=5e6;}", await techs(pg))
    await rollout(pg, 'leo', 'sat1')
    for i in range(12):
      await ev(pg, "window.__step(30)")
      print(await ev(pg, "(()=>{const S=__gf.G.S; return [Math.round(S.ut), __gf.App.rate, S.warp, __gf.App.skyDbg, +__gf.Rn.siteSun(S.ut).day.toFixed(2), __gf.App.tab]})()"))
    await b.close()
asyncio.run(main())

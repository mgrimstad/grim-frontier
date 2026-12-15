import asyncio, sys, json
sys.path.insert(0,'/tmp/gft'); from h import *
sys.path.insert(0,'/tmp/gft'); from t6 import rollout, GO
async def main():
  run=Run('t2b')
  async with async_playwright() as p:
    b=await browser_launch(p)
    for d,pl in [('leo','sat1'),('station','mlab'),('rubra_surface',None)]:
      ctx,pg=await page(b, run, det=True); await late(pg)
      await ev(pg, "() => { __gf.G.S.autoWarp=true; }")
      await rollout(pg, d, pl); await ev(pg, GO)
      hs=[]
      for i in range(160):
        await ev(pg, "window.__step(5, 100)")
        h=await ev(pg, "(()=>{const v=__gf.G.S.vessels.find(v=>v.kind==='ship'); return v? [Math.round(__gf.Rn.partsHeight(v.parts, v.rocket)*100)/100, v.parts.length, v.mission.step] : null})()")
        if h is None: break
        if not hs or hs[-1][:2]!=h[:2]: hs.append(h)
      run.note(f'{d}: {hs}')
      for a,c in zip(hs,hs[1:]):
        if c[0]>a[0]+0.01: run.find('identity', f'{d}: rocket grew from {a[0]} to {c[0]} ({a[2]}->{c[2]})')
        if c[1]==a[1] and abs(c[0]-a[0])>0.01: run.find('identity', f'{d}: rocket height changed without a stage separating ({a} -> {c})')
      await ctx.close()
    save_report(run); await b.close()
asyncio.run(main())

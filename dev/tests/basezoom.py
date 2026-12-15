import asyncio, sys, json
sys.path.insert(0,'/tmp/gft'); from h import *
async def main():
  run=Run('bz')
  async with async_playwright() as p:
    b=await browser_launch(p)
    ctx,pg=await page(b, run, dpr=2, det=True); await dismiss(pg)
    await ev(pg, "()=>{ globalThis.__wx={cloud:0.3,rain:0,wind:6}; const S=__gf.G.S, D=__gf.BODIES.terra.rot; S.ut=Math.floor(5e6/D)*D + D*0.7; __gf.UI.setTab('base'); }")
    for i,sc in enumerate([0, 150, 300, 450]):
      await ev(pg, f"()=>{{ __gf.App.baseScrollTo={sc}; }}"); await step(pg, 120)
      await pg.screenshot(path=f'/tmp/gft/bz{i}.png', clip={'x':0,'y':100,'width':412,'height':340})
    await b.close()
asyncio.run(main())

# Grim Frontier test suite: scrapt.py (see tools/test/README.md)
import os
import asyncio, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from h import *
async def main():
  run=Run('scrap')
  async with async_playwright() as p:
    b=await browser_launch(p); ctx,pg=await page(b, run, det=True); await late(pg)
    info=await ev(pg, "()=>{ const S=__gf.G.S; const base=S.vessels.find(v=>v.kind==='outpost' && v.body!=='terra'); const x={...S.vessels.find(v=>v.kind==='ship')||{}}; return [base&&base.id, base&&base.body, S.vessels.filter(v=>v.kind==='ship').map(v=>[v.name,v.mode,v.body])] }")
    print(info)
    for warp in [0, 5, 8]:
      ok=await ev(pg, f"""()=>{{ const {{G,St}}=__gf, S=G.S; const base=S.vessels.find(v=>v.kind==='outpost' && v.body!=='terra'); const v=__gf.V.launchVessel(['sat1'], 'Test Lander', S.ut); v.parts=v.parts||[]; S.vessels.push(v); if(!base) return 'none';
        v.body=base.body; v.mode='landed'; v.surf=base.surf||0; delete v.mission; v.scrap={{t0:S.ut, dur:45, base:base.id}}; S.autoWarp=false; S.warp={warp}; window.__sid=v.id; return v.name; }}""")
      secs=0; gone=False
      for i in range(120):
        await pg.evaluate("window.__step(30, 1000/30)"); secs+=1
        st=await ev(pg, "()=>{ const v=__gf.G.S.vessels.find(x=>x.id===window.__sid); return v ? (v.scrap.done||0) : -1 }")
        if st<0: gone=True; break
      rate=await ev(pg, "()=>__gf.App.rate")
      print(f'warp index {warp} (rate {rate:.0f}x): scrapped after {secs} s real' if gone else f'warp {warp}: not done after {secs}s ({st})')
      if not gone: break
      await late(pg)
    print('errs', run.errs[:3]); await b.close()
asyncio.run(main())

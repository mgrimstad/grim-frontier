import asyncio, sys, json
sys.path.insert(0,'/tmp/gft'); from h import *
from t6 import rollout, GO
TAG=sys.argv[1] if len(sys.argv)>1 else 'x'
async def main():
  run=Run('ls')
  async with async_playwright() as p:
    b=await browser_launch(p)
    ctx,pg=await page(b, run, dpr=2, det=True); await dismiss(pg)
    await ev(pg, "(t)=>{const S=__gf.G.S; S.dev=true; for(const x of t) S.tech[x]=true; S.pad=2; S.autoWarp=true; globalThis.__wx={cloud:0.3,rain:0,wind:6}; __gf.St.recalc();}", await techs(pg))
    # a time of day with the sun up and Selene up too
    ut=await ev(pg, "() => { const {Rn,BODIES,G}=__gf; const D=BODIES.terra.rot; for (let i=0;i<2000;i++){ const ut=5e6+i*D/40; const s=Rn.siteSun(ut); if (s.day>0.9 && s.elev>0.45 && s.mElev>0.35 && Math.abs(s.mH-s.h)>0.5) { G.S.ut=ut; return [ut, s.h, s.mH, s.mElev]; } } return null; }")
    run.note(f'ut {ut}')
    await rollout(pg, 'leo', 'sat1'); await ev(pg, GO)
    n=0; alts=[]
    for i in range(140):
      await ev(pg, "window.__step(6, 1000/60)" if i<60 else "window.__step(6, 100)")
      a=await ev(pg, "(()=>{const v=__gf.St.active(); return v? Math.round(__gf.V.altitude(v,__gf.G.S.ut)) : -1})()")
      if i>=84 and i%4==0:
        await pg.screenshot(path=f'/tmp/gft/ls_{TAG}_{n:02d}.png', clip={'x':0,'y':95,'width':412,'height':520}); alts.append(a); n+=1
    print(alts); await b.close()
asyncio.run(main())

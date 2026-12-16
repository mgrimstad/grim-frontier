# Grim Frontier test suite: nameflick.py (see tools/test/README.md)
import asyncio, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from h import *
from t6 import rollout, GO
# counts, per frame through an orbit insertion (map view), whether the active ship's name label and the AP label are drawn,
# and how often each toggles
async def one(b, dest, cm):
  run=Run('nf')
  ctx,pg=await page(b, run, det=True); await dismiss(pg)
  await ev(pg, "(t)=>{const S=__gf.G.S; S.dev=true; for(const x of t) S.tech[x]=true; S.pad=2; S.autoWarp=true; __gf.St.recalc();}", await techs(pg))
  await rollout(pg, dest, 'sat1'); await ev(pg, GO)
  for i in range(4000):
    await ev(pg, "window.__step(2, 100)")
    st=await ev(pg, "(()=>{const v=__gf.St.active(); return v && v.mission ? v.mission.step : 'x'})()")
    if st in ('insert','insert_burn'): break
  await ev(pg, f"(()=>{{__gf.App.cam.mode='{cm}'}})()")
  await ev(pg, "()=>{ const f=CanvasRenderingContext2D.prototype.fillText; const nm=__gf.St.active().name.toUpperCase(); CanvasRenderingContext2D.prototype.fillText=function(t,...a){ const s=String(t); if(s===nm) globalThis.__nm=(globalThis.__nm||0)+1; if(s.startsWith('AP ')) globalThis.__ap=(globalThis.__ap||0)+1; return f.call(this,t,...a); }; }")
  rows=[]
  for i in range(1500):
    await ev(pg, "()=>{globalThis.__nm=0; globalThis.__ap=0}"); await ev(pg, "window.__step(1, 1000/60)")
    r=await ev(pg, "(()=>{const v=__gf.St.active(); return [v.mission.step, globalThis.__nm>0, globalThis.__ap>0]})()")
    rows.append(r)
    if r[0] not in ('insert','insert_burn'): break
  tn=sum(1 for i in range(1,len(rows)) if rows[i][1]!=rows[i-1][1]); ta=sum(1 for i in range(1,len(rows)) if rows[i][2]!=rows[i-1][2])
  print(f'{dest} {cm}: frames {len(rows)} name shown {sum(r[1] for r in rows)} toggles {tn} | AP shown {sum(r[2] for r in rows)} toggles {ta}', run.errs[:2])
  await ctx.close()
async def main():
  async with async_playwright() as p:
    b=await browser_launch(p)
    for dest in sys.argv[1:] or ['leo']:
      await one(b, dest, 'map')
    await b.close()
asyncio.run(main())

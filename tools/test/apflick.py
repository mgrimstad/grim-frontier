# Grim Frontier test suite: apflick.py (see tools/test/README.md)
import os
import asyncio, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from h import *
from t6 import rollout, GO
async def main():
  run=Run('ap')
  async with async_playwright() as p:
    b=await browser_launch(p); ctx,pg=await page(b, run, det=True); await dismiss(pg)
    await ev(pg, "(t)=>{const S=__gf.G.S; S.dev=true; for(const x of t) S.tech[x]=true; S.pad=2; S.autoWarp=true; __gf.St.recalc();}", await techs(pg))
    await rollout(pg,'leo','sat1'); await ev(pg, GO)
    for i in range(3000):
      await ev(pg, "window.__step(2, 100)")
      st=await ev(pg, "(()=>{const v=__gf.St.active(); return v.mission.step})()")
      if st in ('insert','insert_burn'): break
    await ev(pg, "(()=>{__gf.App.cam.mode=globalThis.__cm||'map'})()".replace('globalThis.__cm', repr(__import__('os').environ.get('CM','map'))))
    await ev(pg, "()=>{ const f=CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText=function(t,...a){ if(String(t).startsWith('AP ')) (globalThis.__apDbg ||= []).push(['drawn', String(t), +this.globalAlpha.toFixed(2)]); return f.call(this,t,...a); }; }")
    rows=[]
    for i in range(1500):
      await ev(pg, "()=>{globalThis.__apDbg=[]}"); await ev(pg, "window.__step(1, 1000/60)")
      r=await ev(pg, "(()=>{const v=__gf.St.active(); const t=[...document.querySelectorAll('#hud-tel span')].map(s=>s.textContent); const d=globalThis.__apDbg.filter(x=>x[0]==='drawn'); return [v.mission.step, !!v.burning, v.mode, d.length, d.map(x=>x[2]).join(','), globalThis.__apDbg.filter(x=>x[0]!=='drawn').map(x=>x.join(' ')).join('|')]})()")
      rows.append(r)
      if r[0] not in ('insert','insert_burn'): break
    # count changes of the AP text
    ch=[i for i in range(1,len(rows)) if rows[i][3]!=rows[i-1][3] or (rows[i][4][:6]!=rows[i-1][4][:6])]
    print('frames', len(rows), 'AP changes', len(ch))
    al=[r[4] for r in rows]; print('alpha seq sample', al[:: max(1,len(al)//60)])
    burn=[r for r in rows if r[1]]; print('burn frames', len(burn), 'with AP label', sum(1 for r in burn if r[3]>0)); print('coast frames', len(rows)-len(burn), 'with AP label', sum(1 for r in rows if not r[1] and r[3]>0))
    await b.close()
asyncio.run(main())

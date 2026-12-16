# Grim Frontier test suite: warpspam.py (see tools/test/README.md)
import os
import asyncio, sys, json, time, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from h import *
from t6 import rollout, GO
D=sys.argv[1]; PL=sys.argv[2]; SEED=int(sys.argv[3]) if len(sys.argv)>3 else 1
async def main():
  run=Run('ws'); random.seed(SEED)
  async with async_playwright() as p:
    b=await browser_launch(p); ctx,pg=await page(b, run, det=True); await late(pg)
    await ev(pg, "() => { const S=__gf.G.S; S.autoWarp=true; for (const k in S.res) S.res[k]=Math.max(S.res[k],50000); }")
    await ev(pg, "()=>{ globalThis.__dbgDt=true; }"); await ev(pg, "()=>{ globalThis.__toasts=[]; __gf.UI.setToastSink(globalThis.__toasts); }")
    await rollout(pg,D,PL); await ev(pg, GO); vid=await ev(pg,"__gf.St.active().id")
    ST=f"(()=>{{const v=__gf.St.byId({vid}); const S=__gf.G.S; if(!v) return null; const p=v.mode!=='landed'&&v.pos? [v.pos.x,v.pos.y]:[0,0]; return [v.mission.step, v.mode, S.warp, S.autoWarp, +(__gf.App.rate||0).toFixed(0), Math.round(__gf.V.altitude(v,S.ut)), isFinite(p[0])&&isFinite(p[1]), v.mission.gate||null]}})()"
    hist=[]; t1=time.time(); steps=[]; odd=[]; last=None; clicks=0
    while time.time()-t1<420:
      r=random.random()
      if r<0.25:
        for _ in range(random.randint(1,8)): await pg.click('#hud-warp-up', force=True, timeout=2000); clicks+=1
      elif r<0.4:
        for _ in range(random.randint(1,8)): await pg.click('#hud-warp-dn', force=True, timeout=2000); clicks+=1
      elif r<0.45: await pg.click('#hud-warp', force=True, timeout=2000); clicks+=1
      await ev(pg, "window.__step(%d, 1000/60)" % random.randint(5,40))
      g=await ev(pg, f"(()=>{{const v=__gf.St.byId({vid}); return v&&v.mission&&v.mission.gate}})()")
      if g: await ev(pg, GO)
      st=await ev(pg, ST)
      hist.append((await ev(pg, f"(()=>{{const v=__gf.St.byId({vid}); const S=__gf.G.S; if(!v) return null; const i=__gf.V.orbitInfo(v,S.ut); return [v.mission.step, v.mode, S.warp, S.autoWarp, __gf.App.warpEff, +(__gf.App.rate||0).toFixed(0), Math.round(__gf.V.altitude(v,S.ut)), +v.throttle.toFixed(2), v.auto, Math.round(i.ap||0), Math.round(i.pe||0), !!v.burning]}})()")))
      if st is None: steps.append('gone'); break
      if st[0]!=last: steps.append(st[0]); last=st[0]
      if not st[6]: odd.append(('NaN', st))
      if st[0] in ('done','failed') or (st[0]=='return' and D!='station'): break
    print(D, 'clicks', clicks, 'steps', steps, 'final', st, 'why', await ev(pg, f'(()=>{{const v=__gf.St.byId({vid}); return v&&v.mission.why}})()'), 'odd', odd[:3], 'errs', run.errs[:3], 'toasts', (await ev(pg, "globalThis.__toasts.slice(-6)")), 'notes', [n for n in run.notes if 'jump' in str(n)][:3] if hasattr(run,'notes') else '')
    if steps and steps[-1]=='gone':
      idx=[i for i,h in enumerate(hist) if h and h[0]=='insert_burn'][0]
      for h in hist[max(0,idx-30):idx+3]: print(h)
    await b.close()
asyncio.run(main())

# Grim Frontier test suite: colland.py (see tools/test/README.md)
import os
import asyncio, sys, time, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from h import *
from t6 import rollout, GO
TAG=sys.argv[1] if len(sys.argv)>1 else 'c'
INFO="""(()=>{const S=__gf.G.S; const b=S.vessels.find(v=>v.kind==='outpost'&&v.body==='selene');
 const sh=S.vessels.filter(v=>v.kind==='ship'&&v.mission&&v.mission.dest==='selene_surface').map(v=>({id:v.id,step:v.mission.step,mode:v.mode,pad:v.mission.padIdx,scrap:!!v.scrap,site:v.mission.site}));
 return {mods: b? b.base.modules.length:0, modList: b? b.base.modules.map(m=>m.type||m):null, pop: b&&b.base.pop, ships: sh, active: S.vessels.indexOf(__gf.St.active()), ak: __gf.St.active()&&__gf.St.active().kind, ut: Math.round(S.ut)}})()"""
async def main():
  run=Run('cl')
  async with async_playwright() as p:
    b=await browser_launch(p)
    ctx,pg=await page(b, run, dpr=2, det=True); await late(pg)
    await ev(pg, "() => { const S=__gf.G.S; S.autoWarp=true; S.res.metal=5000; S.res.fuel=5000; S.pad=2; for (const k in S.res) S.res[k]=Math.max(S.res[k],5000); }")
    print('start', json.dumps(await ev(pg, INFO)))
    plan=[['lhab','lmine'],['lice','llab']]; n=0
    for grp in plan:
      ids=[]
      for pl in grp:
        ok=await rollout(pg,'selene_surface',pl); await ev(pg, GO); ids.append(await ev(pg,"__gf.St.active().id")); print('launch',pl,ok)
        await ev(pg, "window.__step(40, 100)")
      t1=time.time(); seen=set()
      while time.time()-t1<500:
        await ev(pg, "window.__step(3, 100)")
        gates=await ev(pg, "__gf.G.S.vessels.filter(v=>v.mission&&v.mission.gate).map(v=>v.id)")
        for gid in gates:
          await ev(pg, f"(()=>{{const v=__gf.St.byId({gid}); __gf.G.S.active=v.id; }})()"); await ev(pg, GO)
        inf=await ev(pg, INFO)
        for s in inf['ships']:
          if s['mode']=='landed' and s['id'] not in seen:
            seen.add(s['id']); print('landed', json.dumps(inf))
            for j in range(5):
              await pg.screenshot(path=f'/tmp/gf-test/cl_{TAG}_{n:02d}.png', clip={'x':0,'y':95,'width':412,'height':520}); n+=1
              await ev(pg, "window.__step(40, 100)")
        if all(not any(s['id']==i for s in inf['ships']) for i in ids): break
      print('group done', json.dumps(await ev(pg, INFO)))
      for j in range(2):
        await pg.screenshot(path=f'/tmp/gf-test/cl_{TAG}_{n:02d}.png', clip={'x':0,'y':95,'width':412,'height':520}); n+=1; await ev(pg, "window.__step(30, 100)")
    print('n',n,'errs',run.errs[:5]); await b.close()
asyncio.run(main())

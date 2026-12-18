# Grim Frontier test suite: offline.py (see tools/test/README.md)
import os
import asyncio, sys, time, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from h import *
from t6 import rollout, GO
D=sys.argv[1]; PL=sys.argv[2]; AWAY=float(sys.argv[3])
ST="(id)=>{const v=__gf.St.byId(id); return v? [v.mission.step, v.mode, v.body, v.auto, v.throttle, !!v.node, v.burning, v.mission.gate||null]:['gone']}"
async def main():
  run=Run('off')
  async with async_playwright() as p:
    b=await browser_launch(p)
    ctx,pg=await page(b, run, det=False); await late(pg)
    await ev(pg, "() => { const S=__gf.G.S; S.autoWarp=true; for (const k in S.res) S.res[k]=Math.max(S.res[k],5000); }")
    await rollout(pg,D,PL); await pg.wait_for_timeout(800); await ev(pg, GO); await pg.wait_for_timeout(800); await ev(pg, GO); vid=await ev(pg,"__gf.St.active().id")
    # fly it until it is on its way (past the climb), then 'close the app' for AWAY seconds
    for i in range(400):
      await pg.wait_for_timeout(500); s=await ev(pg, ST, vid)
      if s[1]=='rails' and s[0] not in ('ascent','insert','insert_burn'): break
    print('before', s, await ev(pg,"Math.round(__gf.G.S.ut)"))
    await ev(pg, "()=>__gf.St.save()")
    t=time.time()
    # pretend the save is AWAY seconds old and reload
    cdp=await ctx.new_cdp_session(pg); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval',{'interval':100}); await cdp.send('Profiler.start')
    await ev(pg, "(a)=>{ const d0=Date.now; const off=a*1000; Date.now=()=>d0()+off; }", AWAY)
    await pg.wait_for_timeout(1500)
    for k in range(60):
      if not await ev(pg, "!!document.getElementById('catch-fill')"): break
      await pg.wait_for_timeout(500)
    print('catch-up took about', 1.5 + k * 0.5, 's')
    prof=(await cdp.send('Profiler.stop'))['profile']
    import collections; self_t=collections.Counter(); nodes={n['id']:n for n in prof['nodes']}
    dt=prof['timeDeltas']; 
    for sid,d in zip(prof['samples'],dt): n=nodes[sid]['callFrame']; self_t[(n['functionName'] or '(anon)')+' '+n['url'].split('/')[-1]+':'+str(n['lineNumber'])]+=d
    for k,v in self_t.most_common(14): print(round(v/1000),'ms',k)
    print('after', await ev(pg, ST, vid), await ev(pg,"Math.round(__gf.G.S.ut)"))
    print('dbg', await ev(pg, "[Date.now()-__gf.G.S.t, Object.keys(localStorage)]")); print('modal', await ev(pg, "(()=>{const m=document.getElementById('modal'); return m && !m.hidden ? m.innerText.slice(0,500) : null})()"))
    print('catch', await ev(pg,'globalThis.__catch'), 'load ms', await ev(pg, "performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd|0"))
    await pg.screenshot(path=f'/tmp/gf-test/off_{D}.png')
    print('errs', run.errs[:5]); await b.close()
asyncio.run(main())

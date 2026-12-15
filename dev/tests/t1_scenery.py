import asyncio, sys, json, os
import numpy as np
from PIL import Image
sys.path.insert(0,'/tmp/gft'); from h import *
OUT='/tmp/gft/out/t1'; os.makedirs(OUT, exist_ok=True)
SETUP="(t)=>{const S=__gf.G.S; S.dev=true; for(const x of t) S.tech[x]=true; S.pad=%d; S.autoWarp=false; globalThis.__wx={cloud:0.35,rain:0,wind:6}; const D=__gf.BODIES.terra.rot; S.ut=Math.floor(5e6/D)*D; __gf.St.recalc();}"
LOCK="""async (scale) => { const D=await import('/js/data.js'); const {O,BODIES}=__gf; globalThis.__camLock = (UT) => { const p=O.bodyAbs('terra',UT), a=D.LAUNCH_SITE+O.rotAngle('terra',UT), R=BODIES.terra.R+38; return {cx:p.x+R*Math.cos(a), cy:p.y+R*Math.sin(a), scale, rot:Math.PI/2-a}; }; }"""
async def twin(b, run, tab, pad, dest, pl, checkpoints, lockscale=None):
  imgs={}
  for side in ['A','B']:
    ctx,pg=await page(b, run, det=True); await dismiss(pg)
    await ev(pg, SETUP % pad, await techs(pg))
    if lockscale: await ev(pg, LOCK, lockscale)
    await ev(pg, f"()=>__gf.UI.setTab('{tab}')"); await ev(pg, "() => window.__seed(99)")
    await step(pg, 10)
    if True:
      await ev(pg, f"()=>{{__gf.G.S.pick={{dest:'{dest}',payload:{json.dumps(pl)}}}; __gf.UI.setTab('launch');}}"); await step(pg,2)
      await ev(pg, "(()=>{const b=[...document.querySelectorAll('#page button')].filter(e=>e.offsetParent&&/ROLL OUT/.test(e.innerText)&&e.className.includes('big')); b[b.length-1].click()})()")
      await ev(pg, f"()=>__gf.UI.setTab('{tab}')")
    done=0
    for name,frames,launch in checkpoints:
      if launch and side=='B':
        await ev(pg, "()=>__gf.UI.setTab('flight')"); await step(pg, 20)
        ok=await ev(pg, "(()=>{const e=document.getElementById('hud-stage'); if(e&&!e.hidden){e.click(); return true} return false})()")
        if not ok: run.find('harness', 'could not press launch', st=await ev(pg, "(()=>{const e=document.getElementById('hud-stage'); const v=__gf.St.active(); return [!!e, e&&e.hidden, v&&v.name, v&&v.mission&&v.mission.gate, v&&v.mission&&v.mission.step, __gf.App.tab]})()"))
        await ev(pg, f"()=>__gf.UI.setTab('{tab}')")
      await step(pg, frames)
      await pg.screenshot(path=f'{OUT}/{tab}{pad}_{name}_{side}.png')
    await ctx.close()
  for name,_,_ in checkpoints:
    a=np.asarray(Image.open(f'{OUT}/{tab}{pad}_{name}_A.png').convert('RGB')).astype(int); c=np.asarray(Image.open(f'{OUT}/{tab}{pad}_{name}_B.png').convert('RGB')).astype(int)
    # the canvas can change height with the panel: align B to A vertically (camera centre moves by half the change)
    best=(1e18,0)
    for dy in range(-40,41):
      aa=a[150+max(0,dy):420+min(0,dy)]; cc=c[150+max(0,-dy):420+min(0,-dy)]
      n=min(len(aa),len(cc)); e=np.abs(aa[:n]-cc[:n]).mean()
      if e<best[0]: best=(e,dy)
    dy=best[1]; c2=np.roll(c, dy, axis=0)
    d=(np.abs(a-c2).max(axis=2)>30); d[:100]=False; d[430:]=False
    m=Image.fromarray(np.concatenate([a, c2, np.stack([d*255,d*0,d*0],2)],1).astype('uint8')); m.save(f'{OUT}/{tab}{pad}_{name}_diff.png')
    run.note(f'{tab} pad{pad} {name}: {d.mean()*100:.2f}% changed (aligned dy={dy})')
async def main():
  run=Run('t1_scenery')
  async with async_playwright() as p:
    b=await browser_launch(p)
    cps=[('liftoff8s',60*12,True),('t30s',60*25,False)]
    await twin(b, run, 'base', 2, 'leo', 'sat1', cps)
    await twin(b, run, 'flight', 2, 'leo', 'sat1', cps, lockscale=2.2)
    await twin(b, run, 'flight', 1, 'sub', None, cps, lockscale=3.0)
    save_report(run); await b.close()
asyncio.run(main())

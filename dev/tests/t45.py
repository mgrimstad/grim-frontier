# camera (4) + visual quality (5)
import asyncio, sys, json, os, base64
import numpy as np
from PIL import Image
sys.path.insert(0,'/tmp/gft'); from h import *
OUT='/tmp/gft/out/t45'; os.makedirs(OUT, exist_ok=True)
VSIZE="""(()=>{ const {G,App,St,V,Rn}=__gf, v=St.active(), UT=G.S.ut; if(!v) return null; const p=V.vAbs(v,UT); const [x,y]=Rn.w2s(p.x,p.y); return {x,y,W:App.W,H:App.H,scale:App.cam.scale, mode:App.cam.mode, kind:v.kind, name:v.name}; })()"""
async def main():
  run=Run('t45')
  async with async_playwright() as p:
    b=await browser_launch(p)
    for (w,h) in [(412,860),(360,640),(860,412),(820,1180)]:
      ctx,pg=await page(b, run, w=w, h=h, det=True); await late(pg)
      names=await ev(pg, "__gf.G.S.vessels.map(v=>v.name)")
      for n in names:
        for mode in ['close','map']:
          await ev(pg, f"() => {{ const {{G,UI}}=__gf; G.S.active=G.S.vessels.find(v=>v.name==={json.dumps(n)}).id; UI.setTab('flight'); UI.setCamMode('{mode}'); }}")
          # settle: frames until the zoom stops changing
          prev=None; settle=None
          for f in range(90):
            await ev(pg, "window.__step(1)")
            s=await ev(pg, "__gf.App.cam.scale")
            if prev and abs(s/prev-1)<0.002 and settle is None: settle=f
            if prev and abs(s/prev-1)>=0.002: settle=None
            prev=s
          r=await ev(pg, VSIZE)
          on = -5<=r['x']<=r['W']+5 and -5<=r['y']<=r['H']+5
          if not on: run.find('camera', f'{w}x{h} {n} {mode}: selected craft off screen', pos=[round(r['x']),round(r['y'])], wh=[r['W'],r['H']])
          if settle is None or settle>70: run.find('camera', f'{w}x{h} {n} {mode}: view still moving after {settle or ">90"} frames')
          if w==412: await pg.screenshot(path=f'{OUT}/cam_{n.replace(" ","")}_{mode}.png')
      # zoom limits: wheel far in and out, craft stays on screen and the view stays valid
      for n in ['Grim Station','selene','Survey 1']:
        for mode in ['close','map']:
          await ev(pg, f"() => {{ const {{G,UI}}=__gf; G.S.active=G.S.vessels.find(v=>v.name==={json.dumps(n)}).id; UI.setTab('flight'); UI.setCamMode('{mode}'); }}"); await step(pg, 30)
          for dirn in [-1, 1]:
            await pg.mouse.move(w/2, h*0.35)
            for _ in range(40): await pg.mouse.wheel(0, dirn*600)
            await step(pg, 60)
            r=await ev(pg, VSIZE); sc=await ev(pg, "[__gf.App.cam.scale, __gf.App.cam.closeMul, __gf.App.cam.zoom]")
            if not all(map(lambda x: x is None or (isinstance(x,(int,float)) and x==x and abs(x)<1e300), sc)): run.find('camera', f'zoom {n} {mode}: invalid scale {sc}')
            on = -5<=r['x']<=r['W']+5 and -5<=r['y']<=r['H']+5
            if not on and mode=='close': run.find('camera', f'{w}x{h} zoom {"in" if dirn<0 else "out"} {n} {mode}: craft leaves the screen', pos=[round(r['x']),round(r['y'])])
            if w==412: await pg.screenshot(path=f'{OUT}/zoom_{n.replace(" ","")}_{mode}_{"in" if dirn<0 else "out"}.png')
      if w!=412:
        for t in ['base','launch','flight']:
          await ev(pg, f"()=>__gf.UI.setTab('{t}')"); await step(pg, 60); await pg.screenshot(path=f'{OUT}/layout_{w}x{h}_{t}.png')
      await ctx.close()
    # 5: every building at levels 1, 5, 12, day + night, and every art function that fell back
    ctx,pg=await page(b, run, det=True); await late(pg)
    r=await ev(pg, """async () => { const D=await import('/js/data.js'); const {Rn}=__gf; const A2=await import('/js/art2.js'); const types=['pad','hangar','obs',...Object.keys(D.BUILDINGS)];
      const cv=document.createElement('canvas'); cv.width=2400; cv.height=1500; const c=cv.getContext('2d'); c.fillStyle='#4b6a8a'; c.fillRect(0,0,2400,1500); const errs=[];
      types.forEach((t,i)=>[1,5,12].forEach((L,j)=>{ c.save(); c.translate(120+i*170, 300+j*450); c.scale(0.9,0.9); try { Rn.drawBuilding(c,t,L,12.3,1,null,false,[]); } catch(e){ errs.push(t+L+':'+e); } c.restore(); }));
      return {png: cv.toDataURL(), errs, failed: A2.failedArt(), types}; }""")
    open(f'{OUT}/buildings.png','wb').write(base64.b64decode(r['png'].split(',')[1]))
    if r['errs']: run.find('visual','building draw errors', errs=r['errs'][:5])
    if r['failed']: run.find('visual','art functions failed and fell back to old art', failed=r['failed'])
    run.note('building types: '+','.join(r['types']))
    # golden scene colour stats
    for f in sorted(os.listdir('/tmp/gft/golden/BASE')):
      a=np.asarray(Image.open('/tmp/gft/golden/BASE/'+f).convert('RGB')).astype(int)[100:]
      white=((a>245).all(axis=2)).mean()*100; black=((a<6).all(axis=2)).mean()*100
      if white>3: run.find('visual', f'{f}: {white:.1f}% pure white')
      run.note(f'{f}: white {white:.2f}% black {black:.1f}%')
    save_report(run); await b.close()
asyncio.run(main())

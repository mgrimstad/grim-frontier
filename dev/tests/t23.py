# identity (2) + motion/time (3)
import asyncio, sys, json, os, base64
import numpy as np
from PIL import Image
sys.path.insert(0,'/tmp/gft'); from h import *
OUT='/tmp/gft/out/t23'; os.makedirs(OUT, exist_ok=True)
def img(path): return np.asarray(Image.open(path).convert('RGB')).astype(int)
def dfrac(a,b,top=100,bot=None): d=np.abs(a-b).max(axis=2)>30; d[:top]=False; 
async def canvas_png(pg, path):
  du=await ev(pg, "document.getElementById('cv').toDataURL()"); open(path,'wb').write(base64.b64decode(du.split(',')[1]))
async def main():
  run=Run('t23')
  async with async_playwright() as p:
    b=await browser_launch(p)
    # 3a: frame-rate independence: the same virtual time reached at 60 fps and at 30 fps must draw (almost) the same picture
    for tab,setup in [('base',None),('selene','close'),('Grim Station','close'),('rubra','close')]:
      shots=[]
      for fps in [60,30]:
        ctx,pg=await page(b, run, det=True); await late(pg)
        await ev(pg, "() => { globalThis.__wx={cloud:0.4,rain:0,wind:8}; window.__seed(5); }")
        if tab=='base': await ev(pg, "()=>__gf.UI.setTab('base')")
        else: await ev(pg, f"() => {{ const {{G,UI}}=__gf; G.S.active=G.S.vessels.find(v=>v.name==={json.dumps(tab)}).id; UI.setTab('flight'); UI.setCamMode('close'); }}")
        await step(pg, 60*6 if fps==60 else 30*6, 1000/fps)
        path=f'{OUT}/fps_{tab.replace(" ","")}_{fps}.png'; await canvas_png(pg, path); shots.append(path); await ctx.close()
      a,c=img(shots[0]),img(shots[1]); d=(np.abs(a-c).max(axis=2)>40)
      fr=d.mean()*100; run.note(f'fps independence {tab}: {fr:.2f}% differs')
      Image.fromarray(np.concatenate([a,c,np.stack([d*255,d*0,d*0],2)],1).astype('uint8')).save(f'{OUT}/fps_{tab.replace(" ","")}_diff.png')
      if fr>3: run.find('motion', f'{tab}: picture depends on frame rate ({fr:.1f}% of pixels differ after 6 s at 30 vs 60 fps)')
    # 3b: the sun agrees between the base sky and the flight sky over a day
    ctx,pg=await page(b, run, det=True); await late(pg)
    r=await ev(pg, """() => { const {Rn,BODIES,G}=__gf; const D=BODIES.terra.rot, out=[]; for (let i=0;i<24;i++){ const ut=1e7+D*i/24; const s=Rn.siteSun(ut); out.push([i, +s.elev.toFixed(3), +s.day.toFixed(2)]); } return out; }""")
    days=[x[2] for x in r]; run.note(f'site day curve over a day: {days}')
    if max(days)<0.9 or min(days)>0.1: run.find('motion','site sun never reaches full day / full night', days=days)
    # 3c: per-frame motion bounds at warp in base and map: the sun on the base sky moves smoothly
    await ev(pg, "()=>{ __gf.UI.setTab('base'); __gf.G.S.warp=8; }")
    sh=[]
    for i in range(240):
      await ev(pg, "window.__step(1)") if i else None
      if i%2==0: sh.append(await ev(pg, "(()=>{ const b=__gf.Rn.siteSun(__gf.G.S.ut); return __gf.App.rate })()"))
    await ctx.close()
    # 2a: payload on the pad matches what was picked, for every destination/payload
    ctx,pg=await page(b, run, det=True); await late(pg)
    combos=await ev(pg, """async () => { const D=await import('/js/data.js'); const out=[]; for (const [p,c] of Object.entries(D.PAYLOADS)) for (const d of c.dests) out.push([d,p]); return out; }""")
    bad=[]
    for d,pl in combos:
      r=await ev(pg, f"""async () => {{ const {{G,St,UI}}=__gf; for (const v of G.S.vessels.filter(v=>v.kind==='ship')) St.removeVessel(v); G.S.pick={{dest:'{d}',payload:'{pl}'}}; UI.setTab('launch'); await new Promise(r=>setTimeout(r,30));
        const pick=JSON.stringify(G.S.pick); const b=[...document.querySelectorAll('#page button')].filter(e=>e.offsetParent&&/ROLL OUT/.test(e.innerText)&&e.className.includes('big')).pop(); if(!b||b.disabled) return ['noroll',pick];
        b.click(); const v=St.active(); if(!v||v.kind!=='ship') return ['nov',pick]; return ['ok', pick, v.parts.map(p=>p.id), v.mission&&v.mission.dest]; }}""")
      if r[0]!='ok': run.note(f'{d}/{pl}: {r}'); continue
      pk=json.loads(r[1])
      if pk['payload']!=pl or r[3]!=d: run.note(f'{d}/{pl}: pick changed to {pk} (allowed if not available)')
      elif pl not in r[2] and not pl.startswith('l') and pl not in ('outpost','freighter','arkpod'): bad.append((d,pl,r[2]))
    if bad: run.find('identity','payload on the rocket differs from the pick', bad=bad[:5])
    await ctx.close()
    # 2b: what you see survives save + reload (satellite, colony, station, base)
    for name in ['Survey 1','selene','Grim Station','base']:
      pics=[]
      for k in range(2):
        if k==0:
          ctx,pg=await page(b, run, det=True); await late(pg)
        else:
          await ev(pg, "__gf.St.save()"); await pg.reload(); await pg.wait_for_timeout(800); await pg.add_style_tag(content='*{transition:none!important;animation:none!important}'); await dismiss(pg)
        await ev(pg, "() => { globalThis.__wx={cloud:0.4,rain:0,wind:8}; window.__seed(5); const S=__gf.G.S, D=__gf.BODIES.terra.rot; S.ut=Math.floor(5e6/D)*D; }")
        if name=='base': await ev(pg, "()=>__gf.UI.setTab('base')")
        else: await ev(pg, f"() => {{ const {{G,UI}}=__gf; G.S.active=G.S.vessels.find(v=>v.name==={json.dumps(name)}).id; UI.setTab('flight'); UI.setCamMode('close'); __gf.App.cam.snap=true; }}")
        await step(pg, 120)
        path=f'{OUT}/reload_{name.replace(" ","")}_{k}.png'; await canvas_png(pg, path); pics.append(path)
      await ctx.close()
      a,c=img(pics[0]),img(pics[1]); d=(np.abs(a-c).max(axis=2)>40); fr=d.mean()*100
      Image.fromarray(np.concatenate([a,c,np.stack([d*255,d*0,d*0],2)],1).astype('uint8')).save(f'{OUT}/reload_{name.replace(" ","")}_diff.png')
      run.note(f'reload {name}: {fr:.2f}% differs')
      if fr>2: run.find('identity', f'{name} looks different after save + reload ({fr:.1f}%)')
    save_report(run); await b.close()
asyncio.run(main())

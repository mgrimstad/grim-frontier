# Grim Frontier test suite: chaos.py (see tools/test/README.md)
import asyncio, random, sys, json
from playwright.async_api import async_playwright
SEED=int(sys.argv[1]) if len(sys.argv)>1 else 1; STEPS=int(sys.argv[2]) if len(sys.argv)>2 else 160
SHOTS=sys.argv[3] if len(sys.argv)>3 else 'chaos'
random.seed(SEED)
SETUP = """() => { const {G,V,St,O,BODIES}=__gf; const S=G.S; S.dev=true; S.warp=0; S.autoWarp=true; S.pad=4; S.hangar=3;
  for (const t of __gfTech) S.tech[t]=true;
  const mk=(kind,name,body,alt,ph)=>{const v=V.newVessel(kind,name,body); const B=BODIES[body], r=B.R+alt; v.el=O.toElements(B.mu, r*Math.cos(ph), r*Math.sin(ph), -Math.sqrt(B.mu/r)*Math.sin(ph), Math.sqrt(B.mu/r)*Math.cos(ph), S.ut); v.mode='rails'; v.heading=ph+Math.PI/2; S.vessels.push(v); return v;};
  const st=mk('station','Grim Station','terra',120e3,1); st.station={modules:['core','lab','hab','depot','lab'],fuel:0};
  const s1=mk('sat','Survey 1','terra',300e3,2); s1.sat={part:'sat1',sci:1};
  const s2=mk('sat','Survey 2','selene',60e3,0.5); s2.sat={part:'sat1',sci:1};
  const land=(w,mods)=>{const a=V.newVessel('outpost',w,w); a.mode='landed'; a.surf=0.4; a.base={modules:mods,pop:20,founded:Date.now()}; S.vessels.push(a); return a;};
  land('selene',['hub','mine','hab','ice','lab','he3']); land('rubra',['hub','mine','hab','farm']); land('ignis',['hub','mine','hab']);
  for (const w of ['aurelia','jovus']) { const a=mk('outpost',w,w,BODIES[w].R*0.3,0.3); a.base={modules:['hub','hab'],pop:8,founded:Date.now()}; }
  St.recalc();
  for (const w of ['selene','selene','rubra','ignis']) { const f=St.addFreighter(w); if (f) { f.auto=true; } }
  try { St.addRoute('fetch','selene'); St.addRoute('ark'); } catch(e) {}
  try { St.ensureArk(S.ut); } catch(e) {}
  St.recalc(); St.save();
}"""
MON = """() => { const {App,St,V,O,Rn,G}=__gf; window.__gl=[]; window.__act=''; let prev=null; const cv=document.getElementById('cv');
  const sm=document.createElement('canvas'); sm.width=48; sm.height=96; const sg=sm.getContext('2d',{willReadFrequently:true}); let lastB=null, lastBT=0;
  const f=()=>{ try { const c=App.cam, v=St.active(), UT=G.S.ut, now=performance.now();
    if (c.lastCx!=null && (!isFinite(c.scale)||!isFinite(c.rot)||!isFinite(c.lastCx))) __gl.push({k:'nan',a:__act});
    if (v) { const p=V.vAbs(v,UT), b=O.bodyAbs(v.body,UT), [sx,sy]=Rn.w2s(p.x,p.y), [bx,by]=Rn.w2s(b.x,b.y);
      const cur={sx,sy,bx,by,rot:c.rot,key:c.lastKey,mode:c.mode,id:v.id,tab:App.tab,sc:c.scale,body:v.body};
      if (prev && prev.key===cur.key && prev.id===cur.id && prev.mode===cur.mode && prev.tab===cur.tab && App.tab==='flight' && now-(c.fadeAt||0)>450) {
        const W=App.W, isRun=c.focus&&c.focus.type==='run', dv=Math.hypot(sx-prev.sx,sy-prev.sy), rpx=BODIES_R(v.body)*c.scale, db=(rpx<3*W&&rpx>4&&bx>-rpx&&bx<W+rpx&&by>-rpx&&by<App.H+rpx)?Math.hypot(bx-prev.bx,by-prev.by):0, dr=Math.abs(O.wrapPi(c.rot-prev.rot)), dz=Math.abs(Math.log(c.scale/prev.sc));
        const onS=x=>x.sx>-W&&x.sx<2*W&&x.sy>-W&&x.sy<3*W;
        if (!/pan|zoom/.test(__act) && ((dv>0.25*W&&!isRun&&(onS(cur)||onS(prev))) || db>0.3*W || dr>0.25 || dz>0.6)) __gl.push({k:'jump',a:__act,dv:Math.round(dv),db:Math.round(db),dr:+dr.toFixed(2),dz:+dz.toFixed(2),key:cur.key,rate:App.rate,body:v.body,kind:v.kind,mode:c.mode});
      }
      prev=cur; } else prev=null;
    if (now-lastBT>140 && App.tab==='flight') { lastBT=now; sg.drawImage(cv,0,0,48,96); const d=sg.getImageData(0,0,48,96).data; let s=0,w=0; for(let i=0;i<d.length;i+=4){const l=(d[i]+d[i+1]+d[i+2])/3; s+=l; if(l>232) w++;} const m=s/(d.length/4);
      if (w>0.5*d.length/4) __gl.push({k:'white',a:__act,rate:App.rate,mode:App.cam.mode});
      if (lastB!=null && Math.abs(m-lastB)>45 && now-(App.cam.fadeAt||0)>600) __gl.push({k:'flash',a:__act,m:Math.round(m),lb:Math.round(lastB),rate:App.rate,mode:App.cam.mode,id:v&&v.id}); lastB=m; }
  } catch(e) { __gl.push({k:'monerr',e:String(e)}); } requestAnimationFrame(f); };
  const BODIES_R=id=>__gf.BODIES[id].R; requestAnimationFrame(f); }"""
DESTS=[('leo','sat1'),('station','mlab'),('station','mhab'),('selene','sat1'),('selene_surface','lmine'),('rubra','sat1'),('jovus','sat1'),('ark','arkpod'),('leo','comm1'),('rubra_surface','lhab')]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':412,'height':860}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg=await ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PE '+str(e)+' '+str(e.stack)[:400])); pg.on('console',lambda m: errs.append(m.type+': '+m.text) if m.type in ('error','warning') else None)
    await pg.goto(f'http://localhost:8765/?sandbox&t=ch{SEED}'); await pg.wait_for_timeout(1200)
    try: await pg.locator('#modal-btns .btn').first.tap(timeout=2000)
    except: pass
    await pg.evaluate("() => { window.__gfTech = []; }")
    techs = await pg.evaluate("async () => (await import('/js/data.js')).TECH.map(t=>t.id)")
    await pg.evaluate(f"() => {{ window.__gfTech = {json.dumps(techs)}; }}")
    await pg.evaluate(SETUP); await pg.evaluate(MON)
    log=[]
    async def act(name, fn):
      await pg.evaluate(f"() => {{ window.__act = {json.dumps(name)} }}")
      try: await fn()
      except Exception as e: log.append(f'  (fail {name}: {str(e)[:80]})')
    async def tap(sel, t=1500): await pg.locator(sel).first.click(timeout=t)
    async def launch():
      d,pl=random.choice(DESTS)
      await pg.evaluate(f"() => {{ const S=__gf.G.S; S.pick={{dest:'{d}',payload:'{pl}'}}; __gf.St.recalc(); }}")
      await tap('#tabs button[data-tab=launch]'); await pg.wait_for_timeout(300)
      await tap('.lbar .btn'); await pg.wait_for_timeout(500)
      await pg.get_by_text('START THE COUNTDOWN').click(timeout=1500)
      log.append(f'  launched {d}/{pl}')
    async def fleet():
      await tap('#tabs button[data-tab=flight]'); await pg.wait_for_timeout(150)
      await tap('#hud-name'); await pg.wait_for_timeout(300)
      if random.random()<0.3: await pg.locator('.fleet .chip').nth(1).click(timeout=800); await pg.wait_for_timeout(200)
      rows=pg.locator('.fleet .vrow, .fleet .ctiles > *'); n=await rows.count()
      i=random.randrange(n); txt=(await rows.nth(i).inner_text())[:30].replace('\n',' '); await rows.nth(i).click(timeout=1500); log.append(f'  -> {txt}')
    async def warp_up():
      for _ in range(random.randint(1,4)): await tap('#hud-warp-up', 800)
    async def warp_dn(): await tap('#hud-warp-dn', 800)
    async def autowarp(): await tap('#hud-warp', 800)
    async def cam(): await tap('#hud-cam', 800)
    async def focus(): await tap('#hud-focus', 800)
    async def sysv(): await tap('#hud-sys', 800)
    async def zoom():
      await pg.mouse.move(206, 400)
      for _ in range(random.randint(2,8)): await pg.mouse.wheel(0, random.choice([-1,1])*random.randint(100,500)); await pg.wait_for_timeout(40)
    async def pan():
      x,y=random.randint(80,330),random.randint(250,550); await pg.mouse.move(x,y); await pg.mouse.down()
      for k in range(8): await pg.mouse.move(x+random.randint(-150,150)*k/8, y+random.randint(-150,150)*k/8)
      await pg.mouse.up()
    async def tab():
      t=random.choice(['base','research','missions','flight','flight','launch']); await tap(f'#tabs button[data-tab={t}]'); log.append('  tab '+t)
    async def modal_close():
      for s in ['#modal-btns .btn']: 
        if await pg.locator('#modal:not([hidden]) #modal-btns .btn').count(): await pg.locator('#modal-btns .btn').last.click(timeout=800)
    async def research_buy():
      await tap('#tabs button[data-tab=tech]'); await pg.wait_for_timeout(200)
      r=await pg.evaluate("(()=>{const b=[...document.querySelectorAll('#page .tech button')].filter(e=>e.offsetParent&&!e.disabled); if(b.length){const e=b[Math.floor(Math.random()*b.length)]; e.click(); return e.closest('.tech').querySelector('b').innerText} return null})()")
      log.append(f'  research {r}')
    async def base_tap():
      await tap('#tabs button[data-tab=base]'); await pg.wait_for_timeout(250)
      rail=await pg.evaluate("(()=>{const r=__gf.App.baseRail, c=document.getElementById('cv').getBoundingClientRect(); return r?{y:r.y, top:c.top, items:r.items.map(i=>Math.round(i.x))}:null})()")
      if not rail: return
      x=random.choice(rail['items']); await pg.mouse.click(x, rail['top']+rail['y']); await pg.wait_for_timeout(300)
      r=await pg.evaluate("(()=>{const b=[...document.querySelectorAll('#panel button')].filter(e=>e.offsetParent&&!e.disabled&&!e.className.includes('ghost')&&e.innerText.trim()!=='✕'); if(b.length&&Math.random()<0.7){const e=b[Math.floor(Math.random()*b.length)]; e.click(); return e.innerText.replace(/\\n/g,' ')} return null})()")
      log.append(f'  base {r}')
    async def canvas_tap():
      await tap('#tabs button[data-tab=flight]'); await pg.wait_for_timeout(150)
      hits=await pg.evaluate("(__gf.App.hits||[]).map(h=>[h.sx,h.sy,h.type])")
      c=await pg.evaluate("(()=>{const r=document.getElementById('cv').getBoundingClientRect(); return [r.left,r.top]})()")
      if hits:
        h=random.choice(hits); await pg.mouse.click(c[0]+h[0], c[1]+h[1]); log.append(f'  tap {h[2]}')
        if random.random()<0.3: await pg.mouse.dblclick(c[0]+h[0], c[1]+h[1])
      await pg.wait_for_timeout(300)
      r=await pg.evaluate("(()=>{const b=[...document.querySelectorAll('#panel button')].filter(e=>e.offsetParent&&!e.disabled&&!/STOP|SCRUB|FLEET|LAUNCH/i.test(e.innerText)); if(b.length&&Math.random()<0.6){const e=b[Math.floor(Math.random()*b.length)]; e.click(); return e.innerText.replace(/\\n/g,' ')} return null})()")
      if r: log.append(f'  panel {r}')
    async def gate():
      r=await pg.evaluate("(()=>{const e=document.getElementById('hud-stage'); if(e&&!e.hidden&&e.offsetParent){e.click(); return e.innerText} return null})()")
      if r: log.append('  gate '+r.replace('\n',' '))
    async def scrub():
      r=await pg.evaluate("(()=>{const b=[...document.querySelectorAll('#panel button')].find(e=>e.offsetParent&&/SCRUB/.test(e.innerText)); if(b){b.click(); return true} return false})()")
      if r: log.append('  scrub')
    acts=[(research_buy,2),(base_tap,3),(canvas_tap,4),(gate,4),(scrub,1),(launch,3),(fleet,7),(warp_up,6),(warp_dn,2),(autowarp,2),(cam,5),(focus,2),(sysv,2),(zoom,4),(pan,2),(tab,3)]
    pool=[a for a,w in acts for _ in range(w)]
    shot=0
    for step in range(STEPS):
      a=random.choice(pool); name=a.__name__
      st=await pg.evaluate("(()=>{const v=__gf.St.active();return [__gf.App.tab, v&&v.name, v&&v.kind, __gf.App.cam.mode, __gf.App.rate, __gf.G.S.vessels.length]})()")
      log.append(f'{step} {name} | {st}')
      await act(f'{step}:{name}', a)
      await modal_close()
      await pg.wait_for_timeout(random.choice([150,400,900,1800,3000]))
      if step%4==0: await pg.screenshot(path=f'/tmp/gf-test/chaos_s{SEED}_{shot:03d}.png'); shot+=1
    gl=await pg.evaluate("__gl")
    open(f'/tmp/gf-test/chaos_log{SEED}.txt','w').write('\n'.join(log)+'\n\nGLITCHES\n'+'\n'.join(json.dumps(g) for g in gl)+'\n\nERRS\n'+'\n'.join(errs))
    from collections import Counter
    print('glitches', Counter(g['k'] for g in gl), 'errs', len(errs)); print('\n'.join(errs[:8]))
    await b.close()
asyncio.run(main())

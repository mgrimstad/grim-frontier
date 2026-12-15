# saves (8)
import asyncio, sys, json
sys.path.insert(0,'/tmp/gft'); from h import *
OLD=[('0.8.0',8770),('0.10.0',8771),('0.12.0',8772),('0.13.0',8773),('0.14.0',8774),('0.14.10',8775),('0.14.18',8776)]
MAKE_OLD = """async () => { const St=await import('/js/state.js'), V=await import('/js/vessel.js'), O=await import('/js/orbit.js'), D=await import('/js/data.js'); const G=St.G, S=G.S, log=[];
  const tryit=(n,f)=>{ try { f(); } catch(e) { log.push(n+': '+e); } };
  tryit('res', ()=>{ S.res.metal=900; S.res.fuel=80; S.res.science=500; });
  tryit('tech', ()=>{ for (const t of D.TECH) if (Math.random()<0.6) S.tech[t.id]=true; });
  tryit('plots', ()=>{ for (let i=0;i<S.plots.length;i++) if (!S.plots[i]) S.plots[i]={b:['mine','fuel','solar','store','track','lab'][i%6], l:3+i}; });
  const mk=(kind,name,body,alt,ph)=>{const v=V.newVessel(kind,name,body); const B=D.BODIES[body], r=B.R+alt; v.el=O.toElements(B.mu, r*Math.cos(ph), r*Math.sin(ph), -Math.sqrt(B.mu/r)*Math.sin(ph), Math.sqrt(B.mu/r)*Math.cos(ph), S.ut); v.mode='rails'; S.vessels.push(v); return v;};
  tryit('station', ()=>{ const st=mk('station','St','terra',120e3,1); st.station={modules:['core','lab','hab'],fuel:0}; });
  tryit('sat', ()=>{ const s=mk('sat','Sat','terra',300e3,2); s.sat={part:'sat1',sci:1}; });
  tryit('outpost', ()=>{ const a=V.newVessel('outpost','Selene Base','selene'); a.mode='landed'; a.surf=0.4; a.base={modules:['hub','mine','hab'],pop:5}; S.vessels.push(a); });
  tryit('goal', ()=>{ S.goal=Math.min(12, S.goal+8); });
  tryit('save', ()=>St.save());
  return { raw: localStorage.getItem(St.SAVE_KEY), key: St.SAVE_KEY, log, nv: S.vessels.length, goal: S.goal }; }"""
async def boot_with(b, run, raw):
  ctx = await b.new_context(viewport={'width':412,'height':860}, is_mobile=True, has_touch=True)
  await ctx.add_init_script("localStorage.setItem('grimFrontier.save.v3-sandbox', %s);" % json.dumps(raw))
  pg = await ctx.new_page(); errs=[]
  pg.on('pageerror', lambda e: errs.append('PE '+str(e)+' '+(e.stack or '')[:200])); pg.on('console', lambda m: errs.append(m.type+': '+m.text) if m.type in ('error','warning') else None)
  await pg.goto(URL+'?sandbox&t=t8'); await pg.wait_for_timeout(1500); await dismiss(pg)
  for t in ['base','launch','flight','tech','goals','flight']: await ev(pg, f"()=>__gf.UI.setTab('{t}')"); await pg.wait_for_timeout(300)
  st=await ev(pg, "(()=>{const S=__gf.G.S; return {nv:S.vessels.length, goal:S.goal, res:S.res, plots:S.plots.filter(Boolean).length, active:S.active}})()")
  return ctx, pg, errs, st
async def main():
  run=Run('t8')
  async with async_playwright() as p:
    b=await browser_launch(p)
    # a) save -> load -> save gives the same thing
    ctx,pg=await page(b, run); await late(pg)
    r=await ev(pg, """() => { const {St,G}=__gf; St.save(); const a=localStorage.getItem(St.SAVE_KEY||'grimFrontier.save.v3-sandbox'); return a; }""")
    key=await ev(pg, "(async()=>(await import('/js/state.js')).SAVE_KEY)()")
    raw1=await ev(pg, f"localStorage.getItem({json.dumps(key)})")
    await pg.reload(); await pg.wait_for_timeout(1200); await dismiss(pg)
    await ev(pg, "__gf.St.save()"); raw2=await ev(pg, f"localStorage.getItem({json.dumps(key)})")
    a,c=json.loads(raw1),json.loads(raw2)
    diffs=[k for k in set(a)|set(c) if json.dumps(a.get(k),sort_keys=True)!=json.dumps(c.get(k),sort_keys=True) and k not in ('ut','res','lastSave','saved','t')]
    run.note(f'roundtrip differing keys: {diffs}')
    for k in diffs:
      if k in ('vessels','plots','tech','freighters','goal','stats'): run.find('saves', f'save/load changes "{k}"', a=str(a.get(k))[:200], b=str(c.get(k))[:200])
    await ctx.close()
    # b) saves from older versions load cleanly
    for ver,port in OLD:
      ctx = await b.new_context(viewport={'width':412,'height':860}); pg=await ctx.new_page(); oerr=[]
      pg.on('pageerror', lambda e: oerr.append(str(e)))
      try:
        await pg.goto(f'http://localhost:{port}/?t=old'); await pg.wait_for_timeout(1500)
        await pg.evaluate("(()=>{const b=document.querySelector('#modal-btns .btn'); b&&b.click()})()")
        o=await pg.evaluate(MAKE_OLD)
      except Exception as e: run.find('harness', f'old {ver} could not run: {e}'); await ctx.close(); continue
      await ctx.close()
      ctx2,pg2,errs,st=await boot_with(b, run, o['raw'])
      run.note(f'old {ver}: made {o["nv"]} vessels goal {o["goal"]} ({o["log"][:3]}) -> now {st}')
      if errs: run.find('saves', f'loading a v{ver} save logs errors', errs=errs[:3])
      if st['nv'] < o['nv']-0: run.find('saves', f'v{ver} save lost vessels: {o["nv"]} -> {st["nv"]}')
      if st['plots'] < 4: run.find('saves', f'v{ver} save lost buildings')
      await ctx2.close()
    # c) damaged saves: never crash, never silently throw the old save away
    ctx,pg=await page(b, run); await late(pg)
    good=await ev(pg, f"(__gf.St.save(), localStorage.getItem({json.dumps(key)}))")
    await ctx.close()
    g=json.loads(good)
    cases={'truncated': good[:len(good)//2], 'empty-object': '{}', 'not-json': 'hello', 'null-vessels': json.dumps({**g,'vessels':None}),
           'no-res': json.dumps({k:v for k,v in g.items() if k!='res'}), 'string-metal': json.dumps({**g,'res':{**g['res'],'metal':'lots'}}),
           'bad-plot': json.dumps({**g,'plots':[{'b':'nonsense','l':3}]+g['plots'][1:]}), 'bad-vessel': json.dumps({**g,'vessels':g['vessels']+[{'kind':'ship','body':'nowhere'}]}),
           'future-version': json.dumps({**g,'v':4})}
    for name,raw in cases.items():
      ctx2,pg2,errs,st=await boot_with(b, run, raw)
      kept=await pg2.evaluate("Object.keys(localStorage).filter(k=>/grim/i.test(k))")
      run.note(f'damaged {name}: errs {len(errs)} state {st} keys {kept}')
      if errs: run.find('saves', f'damaged save "{name}" causes errors', errs=errs[:2])
      await ctx2.close()
    # d) two tabs at once
    ctx = await b.new_context(viewport={'width':412,'height':860}); p1=await ctx.new_page(); p2=await ctx.new_page()
    for pp in (p1,p2): await pp.goto(URL+'?sandbox&t=tabs'); await pp.wait_for_timeout(1200); await dismiss(pp)
    await p1.evaluate("()=>{ __gf.G.S.res.science=1e6; __gf.G.S.tech.comms=true; __gf.St.save(); }")
    await p2.wait_for_timeout(500); await p2.evaluate("()=>{ __gf.G.S.plots[3]={b:'mine',l:9}; __gf.St.save(); }")
    await p1.wait_for_timeout(300)
    p3=await ctx.new_page(); await p3.goto(URL+'?sandbox&t=tabs'); await p3.wait_for_timeout(1200)
    r=await p3.evaluate("(()=>{const S=__gf.G.S; return {comms:!!S.tech.comms, plot3:S.plots[3]}})()")
    m2=await p2.evaluate("document.getElementById('modal').hidden ? '' : document.getElementById('modal').innerText.slice(0,80)")
    run.note(f'two tabs: after both saved, reload sees {r}; second tab shows: {m2!r}')
    if not r['comms']: run.find('saves', 'two tabs open: the paused tab overwrote the other tab\'s progress', seen=r)
    if not m2: run.find('saves', 'two tabs open: the other tab was not told it is paused')
    await ctx.close()
    save_report(run); await b.close()
asyncio.run(main())

# Grim Frontier test suite: t6.py (see tools/test/README.md)
# missions (6)
import asyncio, sys, json, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from h import *
ROLL="(()=>{const b=[...document.querySelectorAll('#page button')].filter(e=>e.offsetParent&&/ROLL OUT/.test(e.innerText)&&e.className.includes('big')&&!e.disabled); if(!b.length) return false; b[b.length-1].click(); return true})()"
GO="(()=>{const e=document.getElementById('hud-stage'); if(e&&!e.hidden){e.click(); return true} return false})()"
async def rollout(pg, d, pl):
  await ev(pg, f"()=>{{__gf.G.S.pick={{dest:'{d}',payload:{json.dumps(pl)}}}; __gf.UI.setTab('launch');}}"); await step(pg,2)
  ok=await ev(pg, ROLL); await ev(pg, "()=>__gf.UI.setTab('flight')"); await step(pg, 20); return ok
SHIPS="__gf.G.S.vessels.filter(v=>v.kind==='ship').map(v=>[v.name, v.mission&&v.mission.dest, v.mission&&v.mission.step, v.mode, v.mission&&v.mission.gate||null])"
async def main():
  run=Run('t6')
  async with async_playwright() as p:
    b=await browser_launch(p)
    # a) parallel missions: as soon as the pad frees up, launch the next one; all must finish
    ctx,pg=await page(b, run, det=True); await late(pg)
    await ev(pg, "() => { const S=__gf.G.S; S.autoWarp=true; S.res.metal=1200; }")
    queue=[('leo','sat1'),('selene','sat1'),('station','mlab'),('rubra','sat1'),('selene_surface','lmine')]
    launched=[]; t0=time.time(); last=None
    for it in range(4000):
      if queue:
        fl=await ev(pg, "__gf.G.S.vessels.some(v=>v.kind==='ship'&&(v.mode==='landed'||(v.mission&&v.mission.step==='ascent')))")
        if not fl:
          d,pl=queue[0]
          if await rollout(pg, d, pl):
            await ev(pg, GO); launched.append(queue.pop(0)); run.note(f'launched {d}/{pl} at it {it}')
      await ev(pg, "window.__step(5, 100)")
      s=await ev(pg, SHIPS)
      if it%200==0: run.note(f'it{it}: {s}')
      if not queue and not s: break
      if time.time()-t0>420: break
    s=await ev(pg, SHIPS); st=await ev(pg, "__gf.G.S.stats")
    run.note(f'parallel end: ships {s}, missions {st.get("missions")}, failed {st.get("failed")}')
    if s: run.find('missions', 'parallel missions did not all finish', left=s)
    if st.get('failed'): run.find('missions', f'{st["failed"]} missions failed in the parallel run')
    await ctx.close()
    # b) scrub with storage full: the refund should not vanish
    ctx,pg=await page(b, run, det=True); await late(pg)
    await ev(pg, "()=>{ const S=__gf.G.S; S.dev=false; S.res.metal=1200; S.res.fuel=120; __gf.St.recalc(); }")
    cap=await ev(pg, "[__gf.G.R.metalCap, __gf.G.R.fuelCap]")
    await rollout(pg, 'station', 'mlab')
    paid=await ev(pg, "(()=>{const v=__gf.St.active(); return v&&v.bill})()")
    await ev(pg, "()=>{ const S=__gf.G.S; S.res.metal=__gf.G.R.metalCap; S.res.fuel=__gf.G.R.fuelCap; }")
    before=await ev(pg, "[__gf.G.S.res.metal, __gf.G.S.res.fuel]")
    ok=await ev(pg, "(()=>{const b=[...document.querySelectorAll('#panel button')].find(e=>/Scrub/i.test(e.innerText)); if(b){b.click(); return true} return false})()")
    after=await ev(pg, "[__gf.G.S.res.metal, __gf.G.S.res.fuel]")
    run.note(f'scrub: cap {cap} bill {paid} before {before} after {after} clicked {ok}')
    if ok and paid and (after[0]-before[0] < (paid.get('metal',0))*0.99): run.find('economy', 'scrubbing with full storage throws the refund away', bill=paid, before=before, after=after)
    await ctx.close()
    # c) running out of fuel during the climb: the mission must end cleanly (no stuck ship, no errors)
    ctx,pg=await page(b, run, det=True); await late(pg)
    await ev(pg, "() => { __gf.G.S.autoWarp=true; }")
    await rollout(pg, 'leo', 'sat1'); await ev(pg, GO); await ev(pg, "window.__step(300, 100)")
    await ev(pg, "() => { const v=__gf.St.active(); for (const p of v.parts) p.fuel = 0; }")
    for _ in range(60): await ev(pg, "window.__step(20, 100)")
    s=await ev(pg, SHIPS); run.note(f'out of fuel: {s}, stats.failed {await ev(pg, "__gf.G.S.stats.failed")}')
    panel=await ev(pg, "document.getElementById('panel').innerText.replace(/\\n+/g,' / ').slice(0,200)")
    run.note('panel: '+panel)
    if s and not any(x[2] in ('failed','done') or x[3]=='landed' for x in s): run.find('missions','ship out of fuel is left in limbo', ships=s)
    await ctx.close()
    # d) reload at every step of a Selene landing (real clock, so the save carries over)
    ctx,pg=await page(b, run); await late(pg)
    await ev(pg, "() => { const {G,V}=__gf; const a=G.S.vessels.find(v=>v.name==='selene'); G.S.autoWarp=true; }")
    await ev(pg, "()=>{__gf.G.S.pick={dest:'selene_surface',payload:'lhab'}; __gf.UI.setTab('launch');}"); await pg.wait_for_timeout(300)
    await ev(pg, ROLL); await ev(pg, "()=>__gf.UI.setTab('flight')"); await pg.wait_for_timeout(500); await ev(pg, GO)
    seen=[]; t0=time.time(); reloads=0
    while time.time()-t0<400:
      await pg.wait_for_timeout(1500)
      s=await ev(pg, SHIPS)
      if not s: break
      stp=s[0][2]
      if stp not in seen:
        seen.append(stp); await ev(pg, "__gf.St.save()"); await pg.reload(); await pg.wait_for_timeout(1200); await dismiss(pg); reloads+=1
        s2=await ev(pg, SHIPS); run.note(f'reload at {stp}: after {s2}')
        if not s2 or s2[0][2]!=stp: run.find('saves', f'reload during "{stp}" changed the mission', before=s, after=s2)
        await ev(pg, "() => { __gf.G.S.autoWarp=true; const v=__gf.G.S.vessels.find(v=>v.kind==='ship'); if(v) __gf.G.S.active=v.id; __gf.UI.setTab('flight'); }")
    mods=await ev(pg, "__gf.G.S.vessels.find(v=>v.name==='selene').base.modules")
    run.note(f'reloads {reloads}, steps {seen}, selene modules now {mods}')
    if 'hab' not in mods[2:] and mods.count('hab')<2: run.find('missions','habitat did not arrive after reloads', mods=mods)
    await ctx.close()
    save_report(run); await b.close()
if __name__=='__main__': asyncio.run(main())

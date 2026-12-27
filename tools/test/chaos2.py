# Grim Frontier test suite: chaos2.py (see tools/test/README.md)
import os
# Chaos bot 2: attacks the game in ways the earlier bots did not.
#  A damaged saves (deep field corruption)   B device clock tampering     C two tabs at once
#  D storage full                            E real multi-touch           F back button / Escape in menus
#  G long frame stalls                       H odd screens                I a month of game time
#  J taps during the offline catch-up
# After each attack: page errors, console errors, a scan of the whole game state for non-finite numbers, and a
# few sanity checks (resources >= 0, active vessel exists, the canvas still draws).
import asyncio, json, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from h import *

ONLY = set(sys.argv[1:])
SCAN = r"""() => { const S=__gf.G.S, bad=[]; const seen=new Set();
  const walk=(o,p,d)=>{ if(d>9||bad.length>12) return; if(typeof o==='number'){ if(!Number.isFinite(o)) bad.push(p+'='+o); return; }
    if(!o||typeof o!=='object'||seen.has(o)) return; seen.add(o); for(const k of Object.keys(o)){ if(['pred','nodePredCache','search'].includes(k)) continue; walk(o[k],p+'.'+k,d+1);} };
  walk(S,'S',0);
  const neg=Object.entries(S.res).filter(([k,v])=>v<-1e-6).map(([k,v])=>k+'='+v);
  const act=S.active!=null && !S.vessels.some(v=>v.id===S.active) ? 'active→missing '+S.active : null;
  let size=0; try { size=(localStorage.getItem(__gf.St.SAVE_KEY)||'').length; } catch(e) {}
  return { bad, neg, act, ut:S.ut, n:S.vessels.length, size, ver:document.title }; }"""
DRAWS = r"""() => { const c=document.getElementById('cv'); if(!c) return 'nocanvas'; if(!['base','flight'].includes(__gf.App.tab) || !document.getElementById('modal').hidden) return -1; const g=c.getContext('2d'); const d=g.getImageData(0,0,c.width,c.height).data; let s=0,n=0; for(let i=0;i<d.length;i+=4*997){s+=d[i]+d[i+1]+d[i+2]; n++;} return Math.round(s/n); }"""
TABS = ['base', 'launch', 'flight', 'research', 'missions']

async def check(run, pg, tag):
  try:
    r = await pg.evaluate(SCAN)
  except Exception as e:
    run.find('high', f'{tag}: state scan failed', e=str(e)[:200]); return None
  if r['bad']: run.find('high', f'{tag}: non-finite numbers in state', bad=r['bad'][:6])
  if r['neg']: run.find('med', f'{tag}: negative resources', neg=r['neg'])
  if r['act']: run.find('med', f'{tag}: {r["act"]}')
  try:
    lum = await pg.evaluate(DRAWS)
    if lum == 'nocanvas' or (isinstance(lum, int) and lum == 0): run.find('high', f'{tag}: canvas blank', lum=lum)
  except Exception as e: run.find('med', f'{tag}: canvas read failed', e=str(e)[:120])
  errs = [e for e in run.errs if 'favicon' not in e and 'willReadFrequently' not in e and 'save kept as backup' not in e]
  if errs: run.find('high', f'{tag}: errors', errs=errs[:4])
  run.errs.clear()
  return r

async def tap_tabs(pg):
  for t in TABS:
    await pg.evaluate(f"(()=>{{const b=document.querySelector('[data-tab=\"{t}\"]'); if(b) b.click();}})()"); await pg.wait_for_timeout(250)

# ---------------------------------------------------------------- A: damaged saves
CORRUPT = {
  'vessel_nan_orbit':   "d.vessels.forEach(v=>{ if(v.el){ v.el.a=NaN; v.el.e='x'; } })",
  'vessel_no_el':       "d.vessels.forEach(v=>{ if(v.kind!=='outpost') delete v.el; })",
  'station_junk_mods':  "d.vessels.forEach(v=>{ if(v.station) v.station.modules=['core','warpdrive',null,42,'lab']; })",
  'base_junk_mods':     "d.vessels.forEach(v=>{ if(v.base) { v.base.modules=['hub',{},'nope']; v.base.pop=-5; } })",
  'freighter_junk':     "d.freighters=[{},{w:'pluto'},null,{w:'selene',t1:'soon',auto:'yes'}]",
  'res_negative':       "d.res={metal:-500,fuel:-1,science:-1e9,he3:'lots'}",
  'ut_nan':             "d.ut=null; d.t='yesterday'",
  'active_missing':     "d.active=987654",
  'warp_out_of_range':  "d.warp=99; d.autoWarp='maybe'",
  'pick_invalid':       "d.pick={payload:'deathstar',dest:'andromeda'}",
  'tech_unknown':       "d.tech={ftl:true, __proto__x:true}",
  'routes_junk':        "d.complex={level:'x',routes:[null,{type:'teleport'},'fetch']}",
  'ark_overflow':       "d.ark={sec:99,got:'all'}",
  'goal_out_of_range':  "d.goal=10000",
  'exo_junk':           "d.exo={iridium:NaN,biomass:'1e3',mhyd:null}",
  'missions_junk':      "d.vessels.forEach(v=>{ if(v.kind==='ship'||v.kind==='sat') v.mission={step:'warp9',dest:'nowhere'}; })",
  'huge_numbers':       "d.res.metal=1e308; d.res.science=1e308; d.stats.launches=1e308",
  'plots_junk':         "d.plots=[{b:'mine',l:1e9},{b:'solar',l:0},{b:'castle',l:1},null,'x']",
  'old_format':         "for (const k of Object.keys(d)) if(!['v','res','plots','vessels','ut','t','tech'].includes(k)) delete d[k]",
  'truncated':          "TRUNC",
}
async def attack_A(b):
  run = Run('chaos2_A')
  for name, js in CORRUPT.items():
    ctx, pg = await page(b, run)
    await late(pg); await pg.evaluate("window.__gf.St.save()")
    if js == 'TRUNC':
      await pg.evaluate("(()=>{const k=__gf.St.SAVE_KEY, r=localStorage.getItem(k); localStorage.setItem(k, r.slice(0, Math.floor(r.length*0.6)));})()")
    else:
      await pg.evaluate("(()=>{const k=__gf.St.SAVE_KEY, d=JSON.parse(localStorage.getItem(k)); " + js + "; window.__gf.G.noSave=true; localStorage.setItem(k, JSON.stringify(d));})()")
    run.errs.clear()
    await pg.reload(); await pg.wait_for_timeout(1500); await dismiss(pg)
    await tap_tabs(pg); await pg.wait_for_timeout(600)
    await check(run, pg, 'A:' + name)
    await ctx.close()
  save_report(run); return run

# ---------------------------------------------------------------- B: device clock tampering
async def attack_B(b):
  run = Run('chaos2_B'); ctx, pg = await page(b, run); await late(pg)
  # launch something so a flight is in progress, then move the device clock around and reload / resume
  await pg.evaluate("(()=>{const {G,St}=__gf; G.S.pick={payload:'sat1',dest:'selene'}; try{St.launch&&St.launch();}catch(e){} })()")
  for name, skew in [('back_1h', -3600e3), ('back_2d', -2*86400e3), ('fwd_1y', 365*86400e3), ('back_to_now', 0), ('fwd_10y', 3650*86400e3), ('back_again', -5*86400e3)]:
    await pg.evaluate(f"(()=>{{ const RD=Date.now; window.__skew={skew}; if(!window.__dn){{ window.__dn=Date.now.bind(Date); }} Date.now=()=>window.__dn()+window.__skew; }})()")
    await pg.evaluate("(()=>{document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pageshow')); window.dispatchEvent(new Event('focus'));})()")
    await pg.wait_for_timeout(1500); await dismiss(pg); await tap_tabs(pg)
    await check(run, pg, 'B:' + name)
  # and across a reload with the skew baked in at startup
  for skew in [-30*86400e3, 400*86400e3]:
    await pg.evaluate("__gf.St.save()"); await ctx.add_init_script(f"(()=>{{const d=Date.now.bind(Date); Date.now=()=>d()+({skew});}})()")
    await pg.reload(); await pg.wait_for_timeout(2000); await dismiss(pg); await tap_tabs(pg)
    await check(run, pg, f'B:reload_skew_{int(skew/86400e3)}d')
  await ctx.close(); save_report(run); return run

# ---------------------------------------------------------------- C: two tabs at once
async def attack_C(b):
  run = Run('chaos2_C')
  ctx = await b.new_context(viewport={'width':412,'height':860}, is_mobile=True, has_touch=True)
  await ctx.add_init_script(INIT)
  p1 = await ctx.new_page(); p2 = await ctx.new_page()
  for p in (p1, p2):
    p.on('pageerror', lambda e: run.errs.append('PE '+str(e))); p.on('console', lambda m: run.errs.append(m.type+': '+m.text) if m.type in ('error','warning') else None)
  await p1.goto(URL + '?sandbox' + SYSQ + '&t=c2C'); await p1.wait_for_timeout(1200); await late(p1); await p1.evaluate("__gf.St.save()")
  await p2.goto(URL + '?sandbox' + SYSQ + '&t=c2C'); await p2.wait_for_timeout(1500); await dismiss(p2)
  # play in both: build, research, switch tabs, then compare what each thinks and what is saved
  for i in range(6):
    for p in (p1, p2):
      await p.bring_to_front(); await tap_tabs(p)
      await p.evaluate("(()=>{const b=[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&!e.disabled&&/build|upgrade|research|launch/i.test(e.textContent)); if(b.length) b[Math.floor(Math.random()*b.length)].click();})()")
      await p.wait_for_timeout(300); await dismiss(p)
  r1 = await check(run, p1, 'C:tab1'); r2 = await check(run, p2, 'C:tab2')
  # what does a third, fresh load see?  It must be one of the two games, intact
  p3 = await ctx.new_page(); p3.on('pageerror', lambda e: run.errs.append('PE '+str(e)))
  await p3.goto(URL + '?sandbox' + SYSQ + '&t=c2C3'); await p3.wait_for_timeout(1500); await dismiss(p3)
  r3 = await check(run, p3, 'C:fresh_load')
  if r3 and r1 and r3['n'] < r1['n'] - 2: run.find('high', 'C: progress lost between tabs', n1=r1['n'], n2=r2 and r2['n'], n3=r3['n'])
  run.note(f"vessels tab1={r1 and r1['n']} tab2={r2 and r2['n']} fresh={r3 and r3['n']}")
  await ctx.close(); save_report(run); return run

# ---------------------------------------------------------------- D: storage full
async def attack_D(b):
  run = Run('chaos2_D'); ctx, pg = await page(b, run); await late(pg)
  await pg.evaluate("(()=>{ const real=Storage.prototype.setItem; window.__full=true; Storage.prototype.setItem=function(k,v){ if(window.__full) { const e=new DOMException('QuotaExceededError','QuotaExceededError'); throw e; } return real.call(this,k,v); }; })()")
  for i in range(4):
    await tap_tabs(pg)
    await pg.evaluate("(()=>{const b=[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&!e.disabled&&/build|upgrade|research/i.test(e.textContent)); if(b.length) b[0].click();})()")
    await pg.wait_for_timeout(400); await dismiss(pg)
  await pg.evaluate("document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pagehide'))")
  await check(run, pg, 'D:while_full')
  shown = await pg.evaluate("document.body.innerText.match(/storage|can't save|not saved|space/i)?.[0]||''")
  run.note(f'player told about full storage: {shown!r}')
  if not shown: run.find('low', 'D: saving silently fails when storage is full; the player is never told')
  await pg.evaluate("window.__full=false"); await pg.wait_for_timeout(500)
  await check(run, pg, 'D:recovered')
  await ctx.close(); save_report(run); return run

# ---------------------------------------------------------------- E: real multi-touch
async def touches(pg, cdp, typ, pts):
  await cdp.send('Input.dispatchTouchEvent', {'type': typ, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})
async def attack_E(b):
  run = Run('chaos2_E'); ctx, pg = await page(b, run); await late(pg)
  cdp = await ctx.new_cdp_session(pg); rnd = random.Random(7)
  await pg.evaluate("(()=>{const {G,UI}=__gf; G.S.active=G.S.vessels.find(v=>v.name==='Grim Station').id; UI.setTab('flight');})()"); await pg.wait_for_timeout(500)
  for view in ['flight', 'flight_map', 'base']:
    if view == 'flight_map': await pg.evaluate("(()=>{const b=[...document.querySelectorAll('button')].find(e=>/^map$/i.test(e.textContent.trim())); if(b) b.click();})()")
    if view == 'base': await pg.evaluate("__gf.UI.setTab('base')")
    await pg.wait_for_timeout(400)
    for g in range(30):
      kind = rnd.choice(['pinch_in', 'pinch_out', 'two_tap', 'pan_tap', 'long', 'three', 'off_edge'])
      cx, cy = rnd.uniform(60, 350), rnd.uniform(150, 500)
      if kind in ('pinch_in', 'pinch_out'):
        d0, d1 = (150, 20) if kind == 'pinch_in' else (20, 180)
        await touches(pg, cdp, 'touchStart', [(cx - d0/2, cy), (cx + d0/2, cy)])
        for s in range(1, 9): d = d0 + (d1 - d0) * s / 8; await touches(pg, cdp, 'touchMove', [(cx - d/2, cy + s), (cx + d/2, cy - s)]); await pg.wait_for_timeout(16)
        await touches(pg, cdp, 'touchEnd', [])
      elif kind == 'two_tap':
        await touches(pg, cdp, 'touchStart', [(cx, cy), (cx + 40, cy + 30)]); await pg.wait_for_timeout(30); await touches(pg, cdp, 'touchEnd', [])
      elif kind == 'pan_tap':
        await touches(pg, cdp, 'touchStart', [(cx, cy)])
        for s in range(6): await touches(pg, cdp, 'touchMove', [(cx + s * 12, cy + s * 5)]); await pg.wait_for_timeout(16)
        await touches(pg, cdp, 'touchStart', [(cx + 72, cy + 30), (200, 700)]); await pg.wait_for_timeout(40); await touches(pg, cdp, 'touchEnd', [])
      elif kind == 'long':
        await touches(pg, cdp, 'touchStart', [(cx, cy)]); await pg.wait_for_timeout(900); await touches(pg, cdp, 'touchEnd', [])
      elif kind == 'three':
        await touches(pg, cdp, 'touchStart', [(cx, cy), (cx + 50, cy), (cx + 25, cy + 50)])
        for s in range(5): await touches(pg, cdp, 'touchMove', [(cx, cy + s * 9), (cx + 50, cy + s * 9), (cx + 25, cy + 50 + s * 9)]); await pg.wait_for_timeout(16)
        await touches(pg, cdp, 'touchEnd', [])
      else:
        await touches(pg, cdp, 'touchStart', [(cx, cy)])
        for s in range(8): await touches(pg, cdp, 'touchMove', [(cx - s * 60, cy - s * 70)]); await pg.wait_for_timeout(16)
        await touches(pg, cdp, 'touchCancel', [])
      await pg.wait_for_timeout(30)
    cam = await pg.evaluate("(()=>{const c=__gf.App.cam; return {scale:c.scale, rot:c.rot, x:c.lastCx, y:c.lastCy, mapZ:__gf.App.mapZoom}})()")
    run.note(f'{view}: cam {cam}')
    if any(isinstance(v, (int, float)) and (v != v) for v in cam.values()): run.find('high', f'E:{view} camera NaN', cam=cam)
    await check(run, pg, 'E:' + view)
  await ctx.close(); save_report(run); return run

# ---------------------------------------------------------------- F: back button / Escape in menus
async def attack_F(b):
  run = Run('chaos2_F'); ctx, pg = await page(b, run); await late(pg)
  for i in range(25):
    await pg.evaluate("(()=>{const b=[...document.querySelectorAll('button,[data-tab],.tile,.card')].filter(e=>e.offsetParent&&!e.disabled); if(b.length) b[Math.floor(Math.random()*b.length)].click();})()")
    await pg.wait_for_timeout(150)
    act = random.choice(['back', 'esc', 'back2', 'fwd'])
    # where we were before pressing: leaving the game is right only from the Base tab with nothing open (the first
    # press of a double press brings you there, so a double press may leave too)
    pre = await pg.evaluate("(()=>{try{return [__gf.App.tab, !document.getElementById('modal').hidden]}catch(e){return null}})()")
    may_leave = act == 'back2' or (act == 'back' and pre == ['base', False])
    try:
      if act == 'back': await pg.go_back(timeout=1500)
      elif act == 'back2': await pg.go_back(timeout=1500); await pg.go_back(timeout=1500)
      elif act == 'fwd': await pg.go_forward(timeout=1500)
      else: await pg.keyboard.press('Escape')
    except Exception as e: pass
    await pg.wait_for_timeout(300)
    st = await pg.evaluate("(()=>{try{return [__gf.App.tab, !document.getElementById('modal').hidden]}catch(e){return null}})()") if 'localhost:8765' in pg.url else None
    run.note(f'{act}: url={pg.url[-24:]} state={st}')
    url = pg.url
    if 'localhost:8765' not in url:
      if not may_leave: run.find('high', 'F: the back button left the game from inside it', url=url, before=pre, act=act)
      await pg.goto(URL + '?sandbox' + SYSQ + '&t=c2F'); await pg.wait_for_timeout(1200)
  await check(run, pg, 'F:after')
  await ctx.close(); save_report(run); return run

# ---------------------------------------------------------------- G: long frame stalls
async def attack_G(b):
  run = Run('chaos2_G'); ctx, pg = await page(b, run, det=True); await late(pg)
  await pg.evaluate("(()=>{const {G,St}=__gf; G.S.pick={payload:'sat1',dest:'leo'}; G.S.autoWarp=true;})()")
  await pg.evaluate("(()=>{const b=[...document.querySelectorAll('button')].find(e=>/roll out|launch/i.test(e.textContent)&&e.offsetParent); if(b) b.click();})()")
  for tab in ['flight', 'base', 'flight']:
    await pg.evaluate(f"__gf.UI.setTab('{tab}')")
    for dt in [16, 2000, 16, 16, 15000, 16, 60000, 16, 16, 300000, 16]:
      e = await pg.evaluate(f"window.__step(1,{dt})")
      if e: run.find('high', f'G: frame error after a {dt} ms stall on {tab}', e=e[:200])
    await pg.evaluate("window.__step(60, 16)")
    await check(run, pg, 'G:' + tab)
  await ctx.close(); save_report(run); return run

# ---------------------------------------------------------------- H: odd screens
async def attack_H(b):
  run = Run('chaos2_H')
  for (w, h, dpr, extra) in [(320, 568, 2, ''), (1920, 1080, 1, ''), (412, 860, 3, ''), (360, 740, 2, 'reduced'), (800, 360, 2, ''), (412, 400, 2, '')]:
    ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, is_mobile=w < 900, has_touch=True, reduced_motion='reduce' if extra else 'no-preference')
    await ctx.add_init_script(INIT); pg = await ctx.new_page()
    pg.on('pageerror', lambda e: run.errs.append('PE '+str(e))); pg.on('console', lambda m: run.errs.append(m.type+': '+m.text) if m.type == 'error' else None)
    await pg.goto(URL + '?sandbox' + SYSQ + '&t=c2H'); await pg.wait_for_timeout(1500); await late(pg)
    for t in TABS:
      await pg.evaluate(f"__gf.UI.setTab('{t}')"); await pg.wait_for_timeout(350)
      over = await pg.evaluate("(()=>{const W=innerWidth; return [...document.querySelectorAll('button,.btn')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect()).filter(r=>r.right>W+2||r.left<-2).length})()")
      if over: run.find('low', f'H {w}x{h}: {over} buttons off-screen on {t}')
    await pg.screenshot(path=f'/tmp/gf-test/c2H_{w}x{h}.png')
    await check(run, pg, f'H:{w}x{h}@{dpr}{extra}')
    await ctx.close()
  save_report(run); return run

# ---------------------------------------------------------------- I: a month of game time
async def attack_I(b):
  run = Run('chaos2_I'); ctx, pg = await page(b, run, det=True); await late(pg)
  await pg.evaluate("(()=>{const {G,St}=__gf; G.S.freighters.forEach(f=>f.auto=true); try{St.addRoute('fetch','selene'); St.addRoute('ark');}catch(e){} G.S.autoWarp=false; G.S.warp=8; St.recalc();})()")
  s0 = await pg.evaluate("(__gf.St.save(), (localStorage.getItem(__gf.St.SAVE_KEY)||'').length)")
  days = 0
  for chunk in range(10):
    e = await pg.evaluate("window.__step(240, 1000/30)")
    if e: run.find('high', 'I: frame error during long run', e=e[:200]); break
    ut = await pg.evaluate("__gf.G.S.ut"); days = ut / 86400
    if chunk % 3 == 2: await check(run, pg, f'I:chunk{chunk}')
  await pg.evaluate("__gf.St.save()")
  s1 = await pg.evaluate("(localStorage.getItem(__gf.St.SAVE_KEY)||'').length")
  run.note(f'game days run: {days:.1f}; save {s0} → {s1} bytes')
  if s1 > 4 * s0 and s1 > 400000: run.find('med', 'I: save file bloats over a long run', s0=s0, s1=s1)
  await check(run, pg, 'I:end')
  await ctx.close(); save_report(run); return run

# ---------------------------------------------------------------- J: taps during the offline catch-up
async def attack_J(b):
  run = Run('chaos2_J'); ctx, pg = await page(b, run); await late(pg)
  await pg.evaluate("(()=>{const {G}=__gf; G.S.pick={payload:'sat1',dest:'selene'};})()")
  await pg.evaluate("(()=>{const b=[...document.querySelectorAll('button')].find(e=>/roll out|launch/i.test(e.textContent)&&e.offsetParent); if(b) b.click();})()")
  await pg.wait_for_timeout(800); await pg.evaluate("__gf.St.save()")
  await ctx.add_init_script("(()=>{const d=Date.now.bind(Date); Date.now=()=>d()+6*3600e3;})()")
  await pg.reload()
  for i in range(40):                                 # hammer taps while the catch-up runs and its modal shows
    await pg.mouse.click(random.uniform(20, 390), random.uniform(80, 840)); await pg.wait_for_timeout(25)
  await pg.wait_for_timeout(1500); await dismiss(pg); await tap_tabs(pg)
  await check(run, pg, 'J:after')
  await ctx.close(); save_report(run); return run

async def main():
  async with async_playwright() as p:
    b = await browser_launch(p)
    out = {}
    for k, f in [('A', attack_A), ('B', attack_B), ('C', attack_C), ('D', attack_D), ('E', attack_E), ('F', attack_F), ('G', attack_G), ('H', attack_H), ('I', attack_I), ('J', attack_J)]:
      if ONLY and k not in ONLY: continue
      print(f'==== attack {k}', flush=True)
      try: r = await f(b); out[k] = r.findings
      except Exception as e: print('  attack crashed:', str(e)[:300]); out[k] = [dict(sev='bot', msg=str(e)[:300])]
    json.dump(out, open('/tmp/gf-test/chaos2.json', 'w'), indent=1)
    await b.close()
asyncio.run(main())

# Grim Frontier test suite: h.py (see tools/test/README.md)
# Grim Frontier test harness: deterministic clock, frame stepping, presets
import asyncio, json, re, os, time
from playwright.async_api import async_playwright
import os
URL = 'http://localhost:8765/'
# GF_SYS=vesper runs a bot on Vesper: the same game on Vesper's worlds, with its own save key (run.py's v: tests)
GF_SYS = os.environ.get('GF_SYS') or ''
SYSQ = '&sys=vesper' if GF_SYS == 'vesper' else ''
SAVE_KEY = 'grimFrontier.vesper.v2-sandbox' if GF_SYS == 'vesper' else 'grimFrontier.save.v3-sandbox'
INIT = r"""(() => {
  const P = performance.now.bind(performance), RD = Date.now.bind(Date);
  const vt = window.__vt = { on: !!window.__DET, t: 0, d0: 1.8e12, skew: 0 };
  const q = []; const realRAF = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = cb => { if (vt.on) { q.push(cb); return q.length; } return realRAF(cb); };
  performance.now = () => vt.on ? vt.t : P();
  Date.now = () => (vt.on ? vt.d0 + vt.t : RD()) + vt.skew;
  window.__vton = () => { if (vt.on) return; vt.t = P(); vt.d0 = RD() - vt.t; vt.on = true; };
  window.__step = (n = 1, dt = 1000 / 60) => { let err = null; for (let i = 0; i < n; i++) { vt.t += dt; const cbs = q.splice(0); for (const cb of cbs) { try { cb(vt.t); } catch (e) { err = String(e); } } } return err; };
  let s = 1234567; Math.random = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  window.__seed = v => { s = v; };
})();"""
LATE = r"""(techs) => { const {G,V,St,O,BODIES}=__gf; const S=G.S; S.dev=true; S.warp=0; S.autoWarp=false; S.pad=4; S.hangar=3;
  for (const t of techs) S.tech[t]=true;
  const mk=(kind,name,body,alt,ph)=>{const v=V.newVessel(kind,name,body); const B=BODIES[body], r=B.R+alt; v.el=O.toElements(B.mu, r*Math.cos(ph), r*Math.sin(ph), -Math.sqrt(B.mu/r)*Math.sin(ph), Math.sqrt(B.mu/r)*Math.cos(ph), S.ut); v.mode='rails'; v.heading=ph+Math.PI/2; S.vessels.push(v); return v;};
  const st=mk('station','Grim Station','terra',120e3,1); st.station={modules:['core','lab','hab','depot','lab'],fuel:0};
  const s1=mk('sat','Survey 1','terra',300e3,2); s1.sat={part:'sat1',sci:1};
  const s2=mk('sat','Survey 2','selene',60e3,0.5); s2.sat={part:'sat1',sci:1};
  const land=(w,mods)=>{const a=V.newVessel('outpost',w,w); a.mode='landed'; a.surf=0.4; a.base={modules:mods,pop:20,founded:Date.now()}; S.vessels.push(a); return a;};
  land('selene',['hub','mine','hab','ice','lab','he3']); land('rubra',['hub','mine','hab','farm']); land('ignis',['hub','mine','hab']);
  for (const w of ['aurelia','jovus']) { const a=mk('outpost',w,w,BODIES[w].R*0.3,0.3); a.base={modules:['hub','hab'],pop:8,founded:Date.now()}; }
  St.recalc();
  for (const w of ['selene','rubra','ignis']) { const f=St.addFreighter(w); if (f) f.auto=false; }
  try { St.ensureArk(S.ut); } catch(e) {}
  St.recalc(); St.save(); }"""
class Run:
  def __init__(self, name): self.name=name; self.errs=[]; self.findings=[]; self.notes=[]
  def find(self, sev, msg, **kw): self.findings.append(dict(sev=sev, msg=msg, **kw)); print(f'  [{sev}] {msg}', kw if kw else '', flush=True)
  def note(self, msg): self.notes.append(msg); print('  .', msg, flush=True)
async def page(browser, run, w=412, h=860, dpr=1, url_extra='', skew=0, det=False):
  ctx = await browser.new_context(viewport={'width':w,'height':h}, device_scale_factor=dpr, is_mobile=True, has_touch=True)
  await ctx.add_init_script(('window.__DET=true;' if det else '') + INIT + (f"\nwindow.__vt.skew={skew};" if skew else ''))
  pg = await ctx.new_page()
  pg.on('pageerror', lambda e: run.errs.append('PE '+str(e)+' '+(e.stack or '')[:300]))
  pg.on('console', lambda m: run.errs.append(m.type+': '+m.text) if m.type in ('error','warning') else None)
  await pg.goto(URL + '?sandbox' + SYSQ + '&t=' + run.name + url_extra); await pg.wait_for_timeout(800 if det else 1200)
  if det:
    await pg.add_style_tag(content='*,*::before,*::after{transition:none!important;animation:none!important}')
    await pg.evaluate("window.__step(5)")
  return ctx, pg
async def dismiss(pg): await pg.evaluate("(()=>{for(let i=0;i<3;i++){const b=[...document.querySelectorAll('#modal-btns .btn')].filter(e=>e.offsetParent); if(!b.length) break; b[0].click();}})()")
async def techs(pg): return await pg.evaluate("async () => (await import('/js/data.js')).TECH.map(t=>t.id)")
async def late(pg): await dismiss(pg); await pg.evaluate(LATE, await techs(pg))
async def vt(pg): await pg.evaluate("window.__vton()")
async def step(pg, n=1, dt=1000/60):
  await pg.wait_for_timeout(40)      # let the browser lay out and fire resize observers (real rAF is held)
  return await pg.evaluate(f"window.__step({n},{dt})")
async def ev(pg, js, *a): return await pg.evaluate(js, *a)
def browser_launch(p, **kw): return p.chromium.launch(**kw)
def save_report(run):
  json.dump(dict(name=run.name, findings=run.findings, notes=run.notes, errs=run.errs[:50]), open(f'/tmp/gf-test/{run.name}.json','w'), indent=1)
  print(f'== {run.name}: {len(run.findings)} findings, {len(run.errs)} errs', flush=True)
  for e in run.errs[:5]: print('   ERR', e[:300])

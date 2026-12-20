# Grim Frontier test: visual review (filmstrips). Flies real missions on the test clock and films them frame by frame
# with film.js, while doing the untidy things real players do: flipping between close and map mid-transition, spamming
# the time arrows, switching to another craft and back, opening the fleet list, leaving for another tab, turning the
# phone sideways. Every event (a stage drops, the view switches, a mission step changes, an action) and every anomaly
# (a dark frame, a sudden jump in the picture, the zoom or turn jumping in one frame) is kept as a clip and laid out
# on contact sheets in /tmp/gf-test/film/<scenario>.jpg, with anomalies outlined in red and actions in blue, and each
# event also gets full-screen key frames (the HUD included, at and 10 frames after it) in <scenario>_keys.jpg.
# Anomalies are findings; the sheets are also for looking at (by eye, against the checklist in the README).
# Usage: python3 tools/test/filmstrip.py [scenario ...]        (no names: all of them)
import asyncio, os, sys, json, base64, io, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from h import *
from t6 import ROLL, GO
GO_JS = GO
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); FILM = '/tmp/gf-test/film'; os.makedirs(FILM, exist_ok=True)

# actions: what a player does (real buttons where there are some)
CLICK = "(id) => { const e = document.getElementById(id); if (e && e.offsetParent !== null) { e.click(); return true } return false }"
async def pick_in_fleet(pg, nm):
  await pg.evaluate("() => __gf.UI.openVessels()"); await pg.evaluate("window.__film.step(3)")
  ok = await pg.evaluate('''(nm) => { const m = document.getElementById('modal') || document.querySelector('.modal'); if (!m) return false;
    for (const all of [false, true]) {
      if (all) { const t = [...m.querySelectorAll('button')].find(b => /^all/i.test(b.textContent.trim())); if (t) t.click(); }
      const hit = [...m.querySelectorAll('*')].filter(e => e.children.length === 0 && e.textContent.trim() === nm);
      for (const h of hit) { let e = h; while (e && e !== m) { if (getComputedStyle(e).cursor === 'pointer' || e.onclick) { e.click(); return true } e = e.parentElement } h.click(); return true }
    } return false }''', nm)
  if not ok: await pg.evaluate("() => { const b = [...document.querySelectorAll('#modal button, .modal button')].find(b => /close/i.test(b.textContent)); b && b.click() }")

async def act(pg, name, ctx):
  await _act(pg, name, ctx)
  # (then the browser gets a turn, as after a real tap: layout and resize observers run before the next frame, which
  # they can't while the bot steps frames inside one script call)
  await pg.wait_for_timeout(40)

async def _act(pg, name, ctx):
  await pg.evaluate("(m) => window.__film.act(m)", name)
  if name == 'toggle view': await pg.evaluate(CLICK, 'hud-cam')
  elif name == 'warp up x3':
    for _ in range(3): await pg.evaluate(CLICK, 'hud-warp-up'); await pg.evaluate("window.__film.step(2)")
  elif name == 'warp down x3':
    for _ in range(3): await pg.evaluate(CLICK, 'hud-warp-dn'); await pg.evaluate("window.__film.step(2)")
  elif name == 'warp spam':
    for k in range(10): await pg.evaluate(CLICK, 'hud-warp-up' if k % 3 != 2 else 'hud-warp-dn'); await pg.evaluate("window.__film.step(1)")
  elif name == 'auto time on':
    if not await pg.evaluate("__gf.G.S.autoWarp"): await pg.evaluate(CLICK, 'hud-warp')
  elif name == 'focus button': await pg.evaluate(CLICK, 'hud-focus')
  elif name == 'system button': await pg.evaluate(CLICK, 'hud-sys')
  elif name == 'open fleet': await pg.evaluate("() => __gf.UI.openVessels()")
  elif name == 'close fleet': await pg.evaluate("() => { const b = [...document.querySelectorAll('#modal button, .modal button')].find(b => /close/i.test(b.textContent)); b && b.click() }")
  elif name == 'switch to another craft':          # through the fleet list, the way a player does it
    ctx['home'] = await pg.evaluate("__gf.G.S.active")
    other = await pg.evaluate("(h) => { const o = __gf.G.S.vessels.find(v => v.id !== h && !v.scrap && (v.kind === 'station' || v.kind === 'sat')); return o && o.name }", ctx['home'])
    if other: await pick_in_fleet(pg, other)
  elif name == 'switch back':
    nm = await pg.evaluate("(h) => { const v = __gf.St.byId(h); return v && v.name }", ctx.get('home'))
    if nm: await pick_in_fleet(pg, nm)
  elif name == 'switch to a random flight':
    ids = await pg.evaluate("__gf.G.S.vessels.filter(v => v.kind === 'ship' && v.mission && !v.scrap).map(v => v.name)")
    if ids: await pick_in_fleet(pg, ctx['rnd'].choice(ids))
  elif name.startswith('answer '): await pick_in_fleet(pg, name[7:]); await pg.evaluate("window.__film.step(2)"); await pg.evaluate(GO_JS)
  elif name.startswith('launch '):
    d, pl = name[7:].split(' / ')
    await pg.evaluate(f"()=>{{__gf.G.S.pick={{dest:'{d}',payload:{json.dumps(None if pl == '-' else pl)}}}; __gf.UI.setTab('launch');}}"); await pg.evaluate("window.__film.step(2)")
    ok = await pg.evaluate(ROLL); await pg.evaluate("()=>__gf.UI.setTab('flight')"); await pg.wait_for_timeout(40); await pg.evaluate("window.__film.step(20)")
    if ok: await pg.evaluate(GO_JS)
    ctx['launched'] = ok
  elif name == 'go to base tab': await pg.evaluate("() => __gf.UI.setTab('base')")
  elif name == 'back to flight tab': await pg.evaluate("() => __gf.UI.setTab('flight')")
  elif name == 'turn sideways': await pg.set_viewport_size({'width': 860, 'height': 412})
  elif name == 'turn upright': await pg.set_viewport_size({'width': 412, 'height': 860})
  elif name == 'pinch zoom out':
    await pg.mouse.move(206, 430)
    for _ in range(6): await pg.mouse.wheel(0, 240); await pg.evaluate("window.__film.step(1)")
  elif name == 'pinch zoom in':
    await pg.mouse.move(206, 430)
    for _ in range(6): await pg.mouse.wheel(0, -240); await pg.evaluate("window.__film.step(1)")
  else: raise ValueError(name)

# triggers on the watched craft's state (s), the frame (f) and what has happened so far (ctx)
def alt_over(a): return lambda s, f, c: s['alt'] > a and s['vmode'] == 'flight'
def step_is(*st): return lambda s, f, c: s['step'] in st
def after(name, frames): return lambda s, f, c: name in c['done_at'] and f >= c['done_at'][name] + frames
def landed_at(a): return lambda s, f, c: s['step'] in ('land_descent', 'land_burn', 'land', 'land_coast') and 0 < s['alt'] < a
def staged(n): return lambda s, f, c: c['stages'] >= n
def done_for(n):              # the mission done, and n frames since (to see what the view does after a landing)
  def t(s, f, c):
    if s['step'] in ('done', None): c.setdefault('done_f', f); return f - c['done_f'] >= n
    return False
  return t

SCEN = {
  # a plain launch to orbit, nothing touched: the baseline every rocket should match
  'pathfinder_orbit': dict(dest='leo', payload='sat1', until=lambda s, f, c: s['step'] in ('done', None) and f > 300, frames=40000, acts=[]),
  # the Colossus climb with the view flipped during the pull-back into the map, then time spammed
  'colossus_pullback': dict(dest='rubra_surface', payload='freighter', frames=40000, until=lambda s, f, c: s['step'] not in ('launch', 'ascent') and f > 300, acts=[
    ('toggle view', alt_over(38000)), ('toggle view', after('toggle view', 40)), ('warp spam', alt_over(52000))]),
  # pinching right out in the first kilometre of a climb, over the pad and the town behind it (the scenery has to
  # shrink with the rocket, not tower over it)
  'pad_zoomout': dict(dest='rubra_surface', payload='freighter', frames=9000, until=lambda s, f, c: s['alt'] > 3500, acts=[
    ('pinch zoom out', alt_over(200)), ('pinch zoom out', alt_over(400)), ('pinch zoom out', alt_over(700)), ('pinch zoom out', alt_over(1000))]),
  # a heavy climb with the phone turned sideways and back, and a pinch zoom
  'workhorse_sideways': dict(dest='station', payload='mhab', frames=60000, until=lambda s, f, c: s['step'] == 'done', acts=[
    ('turn sideways', alt_over(8000)), ('pinch zoom out', alt_over(14000)), ('turn upright', alt_over(24000)), ('pinch zoom in', after('turn upright', 30)),
    ('toggle view', step_is('final')), ('open fleet', after('toggle view', 60)), ('close fleet', after('open fleet', 30)), ('toggle view', after('close fleet', 20))]),
  # a Selene landing: away to another craft during the trip, the view flipped low in the descent, the base tab at touchdown
  'selene_landing': dict(dest='selene_surface', payload='lhab', frames=80000, until=lambda s, f, c: 'back to flight tab' in c['done_at'] and f > c['done_at']['back to flight tab'] + 200, acts=[
    ('switch to another craft', step_is('transfer', 'coast', 'cruise')), ('switch back', after('switch to another craft', 90)),
    ('toggle view', landed_at(3000)), ('toggle view', after('toggle view', 25)),
    ('go to base tab', lambda s, f, c: s['vmode'] == 'landed' or s['kind'] == 'outpost'), ('back to flight tab', after('go to base tab', 40))]),
  # an interplanetary trip with the time arrows spammed around the burns, and the system view
  'voyager_rubra': dict(dest='rubra', payload='sat2', frames=100000, until=lambda s, f, c: s['step'] == 'done' or ('warp down x3' in c['done_at'] and f > c['done_at']['warp down x3'] + 600), acts=[
    ('warp spam', step_is('coast', 'transfer', 'cruise')), ('system button', after('warp spam', 60)), ('focus button', after('system button', 60)),
    ('auto time on', after('focus button', 60)),
    ('warp up x3', step_is('insert', 'capture', 'insert_burn')), ('toggle view', after('warp up x3', 20)), ('warp down x3', after('toggle view', 30))]),
}
# more single missions: a sounding hop, a Rubra landing under parachutes, a supply pod docking at the Ark, an Ignis
# freighter, and a station module with the stage flown home, each with something untidy done along the way
SCEN.update({
  'sounding_hop': dict(dest='sub', payload=None, frames=20000, until=lambda s, f, c: s['step'] in ('done', None) and f > 300, acts=[
    ('toggle view', alt_over(20000)), ('toggle view', after('toggle view', 30)), ('warp up x3', after('toggle view', 60))]),
  'rubra_freighter': dict(dest='rubra_surface', payload='freighter', frames=160000, until=done_for(240), acts=[
    ('auto time on', step_is('coast', 'window', 'cruise')), ('system button', step_is('cruise', 'coast')), ('focus button', after('system button', 50)),
    ('toggle view', landed_at(60000)), ('warp spam', landed_at(20000)), ('toggle view', landed_at(4000)), ('go to base tab', landed_at(800)), ('back to flight tab', after('go to base tab', 25))]),
  'ark_supply': dict(dest='ark', payload='arkpod', frames=80000, until=lambda s, f, c: s['step'] == 'done' and f > 300, acts=[
    ('pinch zoom out', step_is('final')), ('toggle view', after('pinch zoom out', 40)), ('toggle view', after('toggle view', 40)), ('pinch zoom in', after('toggle view', 30)),
    ('open fleet', after('pinch zoom in', 40)), ('close fleet', after('open fleet', 20))]),
  'ignis_freighter': dict(dest='ignis_surface', payload='freighter', frames=160000, until=done_for(240), acts=[
    ('turn sideways', step_is('cruise', 'coast')), ('turn upright', after('turn sideways', 120)), ('warp spam', landed_at(30000)), ('auto time on', after('warp spam', 30))]),
  # the same Ignis delivery flown hands-off: tells a miss caused by the untidy actions from one the landing makes anyway
  'ignis_plain': dict(dest='ignis_surface', payload='freighter', frames=160000, until=done_for(120), acts=[('auto time on', step_is('cruise', 'coast', 'window'))]),
})

# several flights at once: launches go up one after another as the pad frees; a seeded 'player' answers go-prompts by
# switching to the flight that asks (through the fleet list), and every few seconds does something else from the pool
POOL = ['switch to a random flight', 'switch to a random flight', 'toggle view', 'warp spam', 'warp up x3', 'warp down x3', 'open fleet',
        'system button', 'focus button', 'go to base tab', 'pinch zoom out', 'pinch zoom in', 'auto time on']
MULTI = {
  'multi_inner': dict(launches=[('selene_surface', 'lhab'), ('station', 'mlab'), ('ark', 'arkpod'), ('leo', 'comm1')], frames=60000, seed=11),
  'multi_planets': dict(launches=[('rubra', 'sat2'), ('aurelia', 'sat1'), ('ignis_surface', 'freighter'), ('jovus_base', 'freighter'), ('selene', 'sat2')], frames=90000, seed=23),
  'multi_busy': dict(launches=[('leo', 'sat1'), ('selene_surface', 'lmine'), ('rubra_surface', 'freighter'), ('station', 'mhab'), ('aurelia_base', 'freighter'), ('leo', 'sat2')], frames=90000, seed=37, sideways=True),
}

# looking about without flying: the Ark and Station Alpha close up, under warp and flipped
LOOK = {
  'ark_look': ("() => { const {G,UI,St}=__gf; G.S.ark.sec = 6; St.recalc && St.recalc(); G.S.active = St.arkVessel().id; UI.setTab('flight'); UI.setCamMode('close') }",
               ['warp up x3', 'pinch zoom out', 'toggle view', 'toggle view', 'warp down x3', 'pinch zoom in', 'turn sideways', 'turn upright']),
  'station_look': ("() => { const {G,UI}=__gf; G.S.active = G.S.vessels.find(v => v.kind==='station').id; UI.setTab('flight'); UI.setCamMode('close') }",
                   ['warp up x3', 'toggle view', 'warp down x3', 'toggle view', 'switch to another craft', 'switch back', 'pinch zoom out', 'pinch zoom in']),
  'colony_look': ("() => { const {G,UI}=__gf; G.S.active = G.S.vessels.find(v => v.kind==='outpost'&&v.body==='selene').id; UI.setTab('flight'); UI.setCamMode('close') }",
                  ['warp up x3', 'toggle view', 'toggle view', 'go to base tab', 'back to flight tab', 'warp down x3', 'turn sideways', 'turn upright']),
}

def sheet(name, clips):
  # pages of at most 40 rows (a JPEG can't be taller than 65535 px): name.jpg, name_p2.jpg, ...
  if not clips: return None
  for f in os.listdir(FILM):
    if f.startswith(name + '_p') and f[len(name) + 2:].split('.')[0].split('_')[0].isdigit(): os.remove(os.path.join(FILM, f))
  out = None
  for n, i in enumerate(range(0, len(clips), 40)):
    p = _sheet_page(name if n == 0 else f'{name}_p{n + 1}', clips[i:i + 40]); out = out or p
  return out

def _sheet_page(name, clips):
  # one row per clip: the frames around each mark (all of them up to 18, otherwise spread out)
  if not clips: return None
  TW, LAB = 128, 28
  TH = max(Image.open(io.BytesIO(base64.b64decode(x['img'].split(',')[1]))).height for c in clips for x in c['frames'][:1])
  rows = []
  for c in clips:
    fr = c['frames']; mf = {m['f'] for m in c['marks']}
    if len(fr) > 18:
      keep = set()
      for m in mf: keep |= {x['f'] for x in fr if m - 4 <= x['f'] <= m + 6}
      rest = [x for x in fr if x['f'] not in keep]; step_ = max(1, len(rest) // max(1, 18 - len(keep)))
      keep |= {x['f'] for x in rest[::step_]}
      fr = [x for x in fr if x['f'] in keep][:20]
    rows.append((c, fr))
  W = max(len(fr) for _, fr in rows) * TW; H = sum(TH + LAB + 16 for _ in rows)
  im = Image.new('RGB', (W, H), (20, 20, 24)); d = ImageDraw.Draw(im); y = 0; index = []
  for c, fr in rows:
    index.append(dict(y=y, frames=[x['f'] for x in fr], marks=[m['msg'] for m in c['marks']]))
    head = ' | '.join(f"f{m['f']} {m['kind'][0].upper()}: {m['msg']}" for m in c['marks'])[:230]
    d.text((4, y + 2), head, fill=(255, 220, 120)); y += 16
    for i, x in enumerate(fr):
      t = Image.open(io.BytesIO(base64.b64decode(x['img'].split(',')[1]))); im.paste(t, (i * TW, y + (TH - t.height) // 2))
      ms = [m for m in c['marks'] if m['f'] == x['f']]
      col = (255, 60, 60) if any(m['kind'] == 'anomaly' for m in ms) else (90, 150, 255) if any(m['kind'] == 'action' for m in ms) else (255, 200, 60) if ms else None
      if col: d.rectangle([i * TW, y, i * TW + TW - 1, y + TH - 1], outline=col, width=3)
      s = x['s']; d.text((i * TW + 3, y + TH + 1), f"{x['f']} {s['cam'] or ''} x{s['rate']:g}", fill=(200, 200, 200))
      d.text((i * TW + 3, y + TH + 13), f"{(s['step'] or '')[:9]} {s['alt'] / 1000:.0f}k", fill=(150, 150, 150))
    y += TH + LAB
  p = os.path.join(FILM, name + '.jpg'); im.save(p, quality=80)
  json.dump(index, open(os.path.join(FILM, name + '_rows.json'), 'w'))          # (which frames each row of the sheet holds, and where)
  return p

async def keyshot(pg, keys, seen):
  n = await pg.evaluate("window.__film.events.length + window.__film.anomalies.length")
  if n > seen[0]:
    m = await pg.evaluate("(k) => window.__film.events.concat(window.__film.anomalies).sort((a, b) => a.f - b.f).slice(k)", seen[0]); seen[0] = n
    await pg.evaluate("window.__film.step(1)")          # (one frame drawn first: a tap changes the HTML at once, the canvas on the next frame)
    png = await pg.screenshot(type='jpeg', quality=75)
    keys.append(dict(marks=m, img=png))
    if len(m) and m[-1]['kind'] in ('action', 'anomaly') or any(x['msg'].startswith(('view', 'stage', 'step')) for x in m):
      await pg.evaluate("window.__film.step(10)"); keys.append(dict(marks=[dict(f=m[-1]['f'] + 10, kind='later', msg='10 frames later')], img=await pg.screenshot(type='jpeg', quality=75)))

def _keysheet_page(name, keys, kd=None):
  if not keys: return None
  cols, w = 6, 247; ims = [Image.open(io.BytesIO(k['img'])) for k in keys]; h = round(w * ims[0].height / ims[0].width)
  rows = (len(ims) + cols - 1) // cols; im = Image.new('RGB', (cols * w, rows * (h + 30)), (20, 20, 24)); d = ImageDraw.Draw(im)
  for i, (k, t) in enumerate(zip(keys, ims)):
    x, y = (i % cols) * w, (i // cols) * (h + 30); im.paste(t.resize((w, round(w * t.height / t.width))), (x, y + 30))
    txt = '; '.join(f"{m['f']} {m['msg']}" for m in k['marks'])[:80]
    col = (255, 90, 90) if any(m['kind'] == 'anomaly' for m in k['marks']) else (120, 170, 255) if any(m['kind'] == 'action' for m in k['marks']) else (255, 210, 110)
    d.text((x + 3, y + 2), txt[:40], fill=col); d.text((x + 3, y + 15), txt[40:], fill=col)
  p = os.path.join(FILM, name + '.jpg'); im.save(p, quality=80)
  return p

def keysheet(name, keys):
  if not keys: return None
  kd = os.path.join(FILM, name); os.makedirs(kd, exist_ok=True)              # each key frame full size, for a close look
  for f in os.listdir(kd): os.remove(os.path.join(kd, f))
  for k in keys: open(os.path.join(kd, f"{k['marks'][0]['f']:06d}.jpg"), 'wb').write(k['img'])
  out = None
  for n, i in enumerate(range(0, len(keys), 72)):                            # pages of 12 rows of 6
    p = _keysheet_page(f'{name}_keys' if n == 0 else f'{name}_keys_p{n + 1}', keys[i:i + 72]); out = out or p
  return out

async def film(b, name):
  run = Run('film_' + name); ctx_ = {'done_at': {}, 'stages': 0, 'fired': set()}; clips = []; keys = []; seen = [0]
  ctx, pg = await page(b, run, det=True); await late(pg)
  await pg.add_script_tag(path=os.path.join(HERE, 'film.js'))
  await ev(pg, "() => { const S = __gf.G.S; S.tech.colonial = true; S.pad = Math.max(S.pad || 0, 5); S.res.metal = 1e7; S.res.fuel = 1e6; S.autoWarp = true; }")
  STATE = "window.__film.step(%d)"
  if os.environ.get('CAMLOG'):
    await ev(pg, '''() => { const c = __gf.App.cam; let m = c.mode; window.__camLog = [];
      Object.defineProperty(c, 'mode', { get: () => m, set: x => { if (x !== m) __camLog.push([window.__film && __film.events.length, m, x, new Error().stack.split('\\n').slice(2, 5).join(' | ')]); m = x; } }); }''')
  if name in SCEN:
    sc = SCEN[name]
    await ev(pg, f"()=>{{__gf.G.S.pick={{dest:'{sc['dest']}',payload:{json.dumps(sc['payload'])}}}; __gf.UI.setTab('launch');}}"); await step(pg, 2)
    if not await ev(pg, ROLL): run.find('high', 'could not roll out', dest=sc['dest'], payload=sc['payload']); await ctx.close(); save_report(run); return run, None
    await ev(pg, "()=>__gf.UI.setTab('flight')"); await pg.evaluate(STATE % 20); await ev(pg, GO)
    vid = await ev(pg, "__gf.G.S.active"); prevparts = None; f = 0
    while f < sc['frames']:
      s = await pg.evaluate(STATE % 4); f += 4
      ws = await ev(pg, f"(()=>{{const v=__gf.St.byId({vid}); if(!v) return null; return {{step: v.mission?v.mission.step:null, alt: Math.round(__gf.V.altitude(v,__gf.G.S.ut)), vmode: v.mode, parts: v.parts?v.parts.length:0, kind: v.kind, gate: !!(v.mission&&v.mission.gate)}}}})()")
      if ws is None: ws = {'step': 'done', 'alt': 0, 'vmode': 'gone', 'parts': 0, 'kind': None, 'gate': False}
      if prevparts is not None and ws['parts'] < prevparts: ctx_['stages'] += 1
      prevparts = ws['parts']
      if ws['gate'] and s['id'] == vid: await ev(pg, GO)
      elif ws['gate'] and f % 120 == 0: await ev(pg, f"()=>{{__gf.G.S.active={vid}; __gf.UI.setTab('flight')}}"); await pg.evaluate(STATE % 2); await ev(pg, GO)
      for i, (a, trig) in enumerate(sc['acts']):
        if i in ctx_['fired']: continue
        if all(j in ctx_['fired'] for j in range(i)) and trig(ws, f, ctx_):
          await act(pg, a, ctx_); ctx_['fired'].add(i); ctx_['done_at'][a] = f
        break
      if sc['until'](ws, f, ctx_) and len(ctx_['fired']) == len(sc['acts']): await pg.evaluate(STATE % 30); break
      await keyshot(pg, keys, seen)
      if f % 200 == 0: clips += await pg.evaluate("window.__film.take()")
    else:
      run.find('med', f"scenario didn't finish in {sc['frames']} frames", acts_done=len(ctx_['fired']), of=len(sc['acts']), at=ws)
  elif name in MULTI:
    import random
    M = MULTI[name]; rnd = random.Random(M['seed']); ctx_['rnd'] = rnd; todo = list(M['launches']); f = 0; next_act = 600; next_try = 0; flown = []
    async def do(a):
      await act(pg, a, ctx_); await keyshot(pg, keys, seen)
    while f < M['frames']:
      s = await pg.evaluate(STATE % 4); f += 4
      if todo and f >= next_try:
        d, pl = todo[0]; await do(f'launch {d} / {pl or "-"}')
        if ctx_.get('launched'): flown.append(todo.pop(0)); next_try = f + rnd.randint(500, 1500)
        else: next_try = f + 300                           # (the pad is still busy)
      gates = await pg.evaluate("__gf.G.S.vessels.filter(v => v.mission && v.mission.gate && !v.scrap).map(v => [v.id, v.name])")
      for gid, gname in gates:
        if gid == s['id']: await do(f'answer {gname}')
        elif rnd.random() < 0.05: await do(f'answer {gname}')
      if f >= next_act:
        a = rnd.choice(POOL)
        if a == 'open fleet': await do(a); await pg.evaluate(STATE % rnd.randint(10, 40)); await do('close fleet')
        elif a == 'go to base tab': await do(a); await pg.evaluate(STATE % rnd.randint(20, 90)); await do('back to flight tab')
        else: await do(a)
        if M.get('sideways') and rnd.random() < 0.15: await do('turn sideways'); await pg.evaluate(STATE % 120); await do('turn upright')
        next_act = f + rnd.randint(150, 500)
      await keyshot(pg, keys, seen)
      if f % 200 == 0: clips += await pg.evaluate("window.__film.take()")
      if not todo and f > 3000:
        live = await pg.evaluate("__gf.G.S.vessels.filter(v => v.kind === 'ship' && v.mission && v.mission.step !== 'done').length")
        if live == 0: break
    left = await pg.evaluate("__gf.G.S.vessels.filter(v => v.kind === 'ship' && v.mission && v.mission.step !== 'done').map(v => [v.name, v.mission.dest, v.mission.step])")
    run.note(f'launched {len(flown)}/{len(M["launches"])}, still flying at the end: {left}')
    if todo: run.find('med', 'some launches never got off the pad', left=todo)
  else:
    js, acts = LOOK[name]; await ev(pg, js); await pg.evaluate(STATE % 60)
    for a in acts:
      await act(pg, a, ctx_); await pg.evaluate(STATE % 4); await keyshot(pg, keys, seen); await pg.evaluate(STATE % 46); await keyshot(pg, keys, seen)
  clips += await pg.evaluate("window.__film.flush()")
  if os.environ.get('CAMLOG'): json.dump(await pg.evaluate("window.__camLog"), open(os.path.join(FILM, name + '_camlog.json'), 'w'), indent=0)
  json.dump(await pg.evaluate("window.__film.events.concat(window.__film.anomalies).sort((a, b) => a.f - b.f)"), open(os.path.join(FILM, name + '_events.json'), 'w'), indent=0)
  F = await pg.evaluate("({anomalies: window.__film.anomalies, events: window.__film.events.length})")
  for a in F['anomalies']: run.find('med', f"{a['msg']}", frame=a['f'], step=a['step'], alt=a['alt'], view=a['cam'])
  run.note(f"{F['events']} events/actions, {len(F['anomalies'])} anomalies, {len(clips)} clips")
  p = sheet(name, clips); kp = keysheet(name, keys); run.note(f'sheets: {p} {kp}')
  await ctx.close(); save_report(run); return run, p

async def main():
  # --quick: a representative set for everyday runs (about a quarter of an hour): a climb into the map, a landing at a
  # colony, a hop through the clouds, several flights at once, and looking about a station and a colony
  QUICK = ['colossus_pullback', 'selene_landing', 'sounding_hop', 'multi_inner', 'station_look', 'colony_look']
  names = [a for a in sys.argv[1:] if not a.startswith('-')] or (QUICK if '--quick' in sys.argv else list(SCEN) + list(MULTI) + list(LOOK)); t0 = time.time()
  async with async_playwright() as p:
    b = await browser_launch(p)
    for n in names:
      t1 = time.time(); run, path = await film(b, n)
      print(f'FILM {n}: {len(run.findings)} findings, {len(run.errs)} errors, {time.time() - t1:.0f}s -> {path}', flush=True)
    await b.close()
  print(f'FILMSTRIP done in {(time.time() - t0) / 60:.1f} min', flush=True)
asyncio.run(main())

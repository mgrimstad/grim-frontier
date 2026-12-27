# Grim Frontier test suite: botkit.py, shared pieces for the newer bots (sizes, attach, motion, clutter, newplayer,
# nightall, numbers, upgrade, memory). Opens a save on a phone-sized page with the deterministic clock, lists the
# panels and pages a player can reach, and keeps findings in one shape (see h.Run).
import os, sys, json, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from h import *
HERE = os.path.dirname(os.path.abspath(__file__))
KEY = 'grimFrontier.save.v3-sandbox'

def player_saves(n=2, late=True):
  s = sorted(glob.glob(os.path.join(HERE, 'saves', 'player_*.json')))[-n:]
  if late: s += sorted(glob.glob(os.path.join(HERE, 'saves', '*_late*.json')))[-1:]
  return s

async def open_save(b, save_path, w=412, h=860, dpr=1, url=None, tag='bot', mobile=True):
  """A page with the save loaded and the clock held (window.__step moves it). Returns (ctx, pg, errs)."""
  data = open(save_path).read() if save_path else None
  t_save = ((json.loads(data) or {}).get('t') or 0) if data else 0
  ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, is_mobile=mobile, has_touch=mobile)
  seed = ("\nif (!sessionStorage.getItem('seeded')) { localStorage.setItem(%s, %s); sessionStorage.setItem('seeded', '1'); }" % (json.dumps(KEY), json.dumps(data))) if data else ''
  await ctx.add_init_script('window.__DET=true;' + INIT + (f"\nwindow.__vt.d0 = {t_save} + 60000;" if data else '') + seed)
  pg = await ctx.new_page(); errs = []
  pg.on('pageerror', lambda e: errs.append('PE ' + str(e)[:240]))
  pg.on('console', lambda m: errs.append(m.type + ': ' + m.text[:240]) if m.type == 'error' else None)
  await pg.goto((url or URL) + '?sandbox&t=' + tag); await pg.wait_for_timeout(800); await pg.evaluate("window.__step(5)"); await dismiss(pg)
  return ctx, pg, errs

CLOSE_MODAL = "() => { const m = document.getElementById('modal'); if (m && !m.hidden) { const b = [...m.querySelectorAll('button')].find(x => /resume|close|got it|ok|cancel|later/i.test(x.textContent)); if (b) b.click(); else m.hidden = true; } }"

# every panel and page a player can reach in a save (as in layout.py), plus the Fleet sheet
STATES = """(() => { const {G, St} = __gf, S = G.S, out = [];
  const nSlots = 3 + S.plots.length;
  for (let i = 0; i < nSlots; i++) out.push({ name: 'base slot ' + i, js: `__gf.UI.setTab('base'); __gf.App.baseSel = ${i};`, area: 'panel' });
  if (St.complexOpen && St.complexOpen()) out.push({ name: 'launch complex', js: `__gf.UI.setTab('base'); __gf.App.baseSel = ${nSlots};`, area: 'panel' });
  const kinds = new Set();
  for (const v of S.vessels) { if (v.gone) continue; const k = v.kind + (v.kind === 'outpost' ? v.body : ''); if (v.kind === 'sat' && kinds.has('sat')) continue; kinds.add(k);
    out.push({ name: 'flight ' + v.name, js: `const S = __gf.G.S; S.active = ${JSON.stringify(v.id)}; __gf.App.cam.focus = null; __gf.UI.setTab('flight');`, area: 'panel', vid: v.id, kind: v.kind }); }
  for (const t of ['launch', 'tech', 'goals']) out.push({ name: 'page ' + t, js: `__gf.UI.setTab('${t}')`, area: 'page' });
  out.push({ name: 'fleet', js: `__gf.UI.setTab('flight'); __gf.UI.openVessels();`, area: 'modal' });
  out.push({ name: 'menu', js: `__gf.UI.setTab('base'); __gf.UI.openMenu();`, area: 'modal' });
  return out; })()"""

async def visit(pg, st, frames=20):
  await pg.evaluate(CLOSE_MODAL)
  await pg.evaluate("(js) => { eval(js) }", st['js']); await pg.evaluate(f"window.__step({frames}, 1000/30)"); await pg.wait_for_timeout(450)

def safe(s): return ''.join(ch if ch.isalnum() else '_' for ch in s)[:60]

def finish(run, tag, summary):
  print(f'{tag}: {summary}', flush=True)
  save_report(run)

async def to_vesper(pg, point='worlds', launches=120):
  """Send the game to a Vesper jump point and wait for the Vesper screen (the held clock is stepped while it boots)."""
  await pg.evaluate("async (a) => { const m = await import('/js/vesper/go.js'); m.goVesper(a[0], {launches: a[1]}); }", [point, launches])
  await pg.reload()
  for _ in range(120):
    await pg.wait_for_timeout(250)
    try:
      if await pg.evaluate("() => { window.__step && window.__step(3, 1000/30); return !!window.__vf; }"): break
    except Exception: pass
  else: raise RuntimeError('Vesper did not start')
  await pg.evaluate("() => { const {V} = __vf; if (!V.arrived) V.clk = V.trip.t0 + V.trip.dur + 1; window.__step(10, 1000/30); }")

# the visible text of the open panel, page or sheet, line by line (one line per block element with its own text)
TEXT = """(area) => { const root = area === 'modal' ? document.getElementById('modal') : area === 'page' ? document.getElementById('page') : document.getElementById('panel');
  if (!root || root.hidden || !root.offsetParent && area !== 'modal') return { lines: [], tips: [] };
  const lines = [], tips = [];
  const walk = el => { if (el.hidden || getComputedStyle(el).display === 'none') return;
    let own = ''; for (const n of el.childNodes) if (n.nodeType === 3) own += n.textContent; else if (n.nodeType === 1 && /^(B|I|SPAN|EM|STRONG|SMALL|SUB|SUP|A)$/.test(n.tagName) && !n.children.length) own += n.textContent;
    own = own.replace(/\\s+/g, ' ').trim(); if (own) lines.push(own);
    if (el.classList.contains('tip')) tips.push(el.textContent.replace(/\\s+/g, ' ').trim());
    for (const c of el.children) if (!/^(B|I|SPAN|EM|STRONG|SMALL|SUB|SUP|A)$/.test(c.tagName) || c.children.length) walk(c); };
  walk(root); return { lines, tips }; }"""

async def crawl(pg, area_filter=None):
  """Every STATES screen of the loaded save: yields (state, {lines, tips})."""
  states = await pg.evaluate(STATES)
  for st in states:
    if area_filter and st['area'] not in area_filter: continue
    try: await visit(pg, st)
    except Exception as e: yield st, {'lines': [], 'tips': [], 'err': str(e)[:160]}; continue
    yield st, await pg.evaluate(TEXT, st['area'])

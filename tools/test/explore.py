# Grim Frontier test: the explorer. Where the other bots play forward and watch for broken frames, this one works
# through a real, grown-up game methodically and checks that what is on screen is RIGHT:
#   * every entry in the Fleet list (Overview and All) is tapped in turn; after each tap the view must show what was
#     tapped (its name in the header or the panel) with the craft actually on screen
#   * then every camera button (MAP/CLOSE, focus, solar system) is pressed in turn, checking the same each time
#   * then the view is zoomed all the way out and all the way in, close-up and map: a colony or station must still be
#     more than a speck at the far limit, and zoomed out the sky must not show long hard straight edges (a box drawn
#     with ends). (Only zoomed out: close up, craft are all straight edges.) Some of these only show on a phone's
#     graphics chip, not in the test browser, so the contact sheets are worth a look too.
#   * and no console errors anywhere along the way
# It starts from the saves in tools/test/saves/: the player's own (player_*.json, taken from in-game reports, so the
# bots see the same fleet, colonies and parked freighters he has) plus the late-game preset.
# Output: /tmp/gf-test/explore/<save>_N.jpg contact sheets (one labelled frame per step) and explore.json findings.
# Usage: python3 tools/test/explore.py [save-name-substring ...] [--url http://localhost:PORT/] [--max N]
import asyncio, os, sys, json, glob, io, re
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import h
from h import *
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = '/tmp/gf-test/explore'
KEY = 'grimFrontier.save.v3-sandbox'
W, H = 412, 860

STATE = """(() => { const {G, App, St} = __gf, S = G.S, v = S.vessels.find(x => x.id === S.active);
  const cv = document.getElementById('cv').getBoundingClientRect(), hits = (App.hits || []).filter(h => v && h.id === v.id && (h.type === 'vessel' || h.type === 'module'));
  const on = hits.filter(h => h.sx >= -h.r && h.sx <= cv.width + h.r && h.sy >= -h.r && h.sy <= cv.height + h.r);
  let span = 0; for (const a of on) for (const b of on) span = Math.max(span, Math.hypot(a.sx - b.sx, a.sy - b.sy));
  const modal = !document.getElementById('modal').hidden;
  return { tab: App.tab, mode: App.cam.mode, focus: App.cam.focus ? (App.cam.focus.type + ':' + (App.cam.focus.id || (App.cam.focus.run && App.cam.focus.run.name) || '')) : '',
    closeMul: App.cam.closeMul, active: v ? v.name : null, kind: v ? v.kind : null, vmode: v ? v.mode : null,
    head: (document.getElementById('hud-name').textContent || '').trim(), panel: (document.getElementById('panel').innerText || '').slice(0, 600),
    nHits: hits.length, nOn: on.length, span, modal, cv: [cv.left, cv.top, cv.width, cv.height] }; })()"""
# screen rects of the HUD controls over the flight view (left out of the edge check: buttons have edges)
# (and every other panel laid over the view: the toast, the warp card, the countdown - their edges are not the scene's)
HUDR = "(() => [...document.querySelectorAll('#hud *, #app *')].filter(e => e.id !== 'cv' && e.offsetParent && (e.closest('#hud') ? (e.children.length === 0 || e.tagName === 'BUTTON') : ['absolute', 'fixed'].includes(getComputedStyle(e).position))).map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }))()"
norm = lambda t: re.sub(r'\s+', ' ', (t or '')).strip().lower()

def edges(png, cvr, hud):
  """long, clean vertical edges in otherwise smooth sky: the sign of a box drawn with ends. [(x, length)]"""
  im = np.asarray(Image.open(io.BytesIO(png)).convert('L'), dtype=np.float32)
  x0, y0, w, hh = [int(round(v)) for v in cvr]; im = im[y0:y0 + hh, x0:x0 + w]
  if im.size == 0: return []
  k = np.ones(3) / 3; b = np.apply_along_axis(lambda r: np.convolve(r, k, 'same'), 0, im)          # (smooth down each column)
  dx = np.abs(b[:, 2:] - b[:, :-2]); dy = np.abs(np.diff(b, axis=0, prepend=b[:1]))
  mask = np.ones_like(dx, bool)
  for l, t, r, bt in hud:
    l, r, t, bt = int(l - x0) - 4, int(r - x0) + 4, int(t - y0) - 4, int(bt - y0) + 4
    mask[max(0, t):max(0, bt), max(0, l):max(0, r)] = False
  out = []
  for x in range(12, dx.shape[1] - 12):          # (not the screen's own edges)
    col = (dx[:, x] > 2.0) & mask[:, x]
    # longest run of edge pixels down this column
    best, run, start, bs = 0, 0, 0, 0
    for y, e in enumerate(col):
      if e: run += 1; start = start if run > 1 else y
      else: run = 0
      if run > best: best, bs = run, start
    if best < 0.15 * hh: continue
    seg = slice(bs, bs + best)
    # a clean edge between two smooth areas (not a truss, a cliff or a module's outline)
    # ... and a step from one shade to another, not a thin line (an orbit or a flight path drawn straight)
    if dy[seg, x - 3].mean() < 1.2 and dy[seg, x + 5].mean() < 1.2 and np.std(dx[seg, x + 1]) < 6 and abs(b[seg, x - 3].mean() - b[seg, x + 5].mean()) > 1.5:
      out.append((x, best))
  # one entry per edge (neighbouring columns of the same edge merged)
  merged = []
  for x, n in out:
    if merged and x - merged[-1][0] <= 3: merged[-1] = (x, max(n, merged[-1][1]))
    else: merged.append((x, n))
  return merged

async def load(b, save):
  ctx = await b.new_context(viewport={'width': W, 'height': H}, is_mobile=True, has_touch=True)
  await ctx.add_init_script('window.__DET=true;' + INIT + f"\nwindow.__vt.d0 = {save.get('t') or 0} + 50;" + "\nif (!sessionStorage.getItem('seeded')) { localStorage.setItem(%s, %s); sessionStorage.setItem('seeded', '1'); }" % (json.dumps(KEY), json.dumps(json.dumps(save))))
  pg = await ctx.new_page(); errs = []
  pg.on('pageerror', lambda e: errs.append('PE ' + str(e)))
  pg.on('console', lambda m: errs.append(m.type + ': ' + m.text) if m.type == 'error' else None)
  await pg.goto(h.URL + '?sandbox&t=explore'); await pg.wait_for_timeout(900)
  await pg.evaluate("window.__step(5)"); await dismiss(pg)
  return ctx, pg, errs

async def fleet_items(pg, all_):
  await pg.evaluate("__gf.UI.openVessels()"); await pg.wait_for_timeout(120)
  if all_: await pg.evaluate("[...document.querySelectorAll('#modal .fleet .chip')].find(b => /^All/.test(b.textContent)).click()"); await pg.wait_for_timeout(80)
  return await ev(pg, "[...document.querySelectorAll('#modal .fleet .vrow, #modal .fleet .ctile')].map(e => ({label: (e.querySelector('b') || e).textContent.trim(), sub: (e.querySelector('small') || {}).textContent || '', cls: (e.querySelector('.vi') || {}).className || ''}))")

async def run_save(b, name, save, run, maxn):
  ctx, pg, errs = await load(b, save)
  frames = []                 # (label, png)
  nerr = [0]
  os.makedirs(os.path.join(OUT, name), exist_ok=True)
  async def snap(label):
    png = await pg.screenshot(); frames.append((label, png))
    open(os.path.join(OUT, name, f'{len(frames):03d}.png'), 'wb').write(png); return png
  def new_errs(where):
    if len(errs) > nerr[0]:
      for e in errs[nerr[0]:]: run.find('BAD', f'console error after {where}: {e[:160]}', save=name)
      nerr[0] = len(errs)
  async def look(where, expect=None, need_on=True, sev_off='BAD'):
    st = await ev(pg, STATE)
    if st['tab'] == 'flight' and not st['modal']:
      exps = expect if isinstance(expect, tuple) else (expect,)
      if expect and not any(norm(e) in norm(st['head']) or norm(e) in norm(st['panel']) for e in exps):
        run.find('BAD', f'{where}: tapped "{expect}" but the view shows "{st["head"] or st["active"]}"', save=name, state={k: st[k] for k in ('mode', 'focus', 'active')})
      # (following a freighter, CLOSE is the freighter's own close-up: the selected craft isn't what is shown)
      if need_on and st['mode'] == 'close' and st['active'] and st['nHits'] and not st['nOn'] and not str(st['focus']).startswith('run'):
        run.find(sev_off, f'{where}: {st["active"]} is not on screen', save=name)
    new_errs(where)
    return st
  async def stepf(n=40): await pg.evaluate(f"window.__step({n}, 1000/60)")
  async def press(id_):
    vis = await ev(pg, f"(() => {{ const e = document.getElementById('{id_}'); return !!(e && e.offsetParent && getComputedStyle(e).visibility !== 'hidden'); }})()")
    if vis: await pg.click('#' + id_); await stepf()
    return vis
  async def wheel(n, dy):
    for _ in range(n):
      await pg.mouse.move(W / 2, 330); await pg.mouse.wheel(0, dy); await pg.evaluate("window.__step(2, 1000/60)")
    await stepf(30)
  async def check_edges(where):
    png = frames[-1][1]; st = await ev(pg, STATE); hud = await ev(pg, HUDR)
    es = edges(png, st['cv'], hud)
    for x, n in es: run.find('LOOK', f'frame {len(frames)}: {where}: a long straight vertical edge in the view at x={x} ({n} px tall): a box with ends?', save=name)
  seen = set()
  for all_ in (False, True):
    items = await fleet_items(pg, all_)
    await pg.evaluate("__gf.UI.closeModal()")
    for i, it in enumerate(items):
      key = (it['label'], it['sub'][:20])
      if key in seen or (maxn and len(seen) >= maxn): continue
      seen.add(key)
      lab = it['label']
      # (picked by its name, not its place: a flight that lands while the explorer works shifts the rows)
      await fleet_items(pg, all_)
      found = await pg.evaluate("(lab) => { const r = [...document.querySelectorAll('#modal .fleet .vrow, #modal .fleet .ctile')].find(e => ((e.querySelector('b') || e).textContent.trim()) === lab); if (r) r.click(); return !!r; }", lab)
      if not found: await pg.evaluate("__gf.UI.closeModal()"); continue
      await stepf()
      # (a freighter parked at its colony opens the colony, where it stands on its pad: by design since v0.25)
      parked = 'freighter' in it['cls'] and ' · ' in it['sub'] and not re.search(r'climb|coming|flying|landing|lifting|under way|out to|home', it['sub'], re.I)
      st = await look(f'Fleet > {lab}', expect=(lab, it['sub'].split(' · ')[0]) if parked else lab)
      await snap(f'{lab}: tapped ({st["tab"]} {st["mode"]})')
      if st['tab'] != 'flight': continue
      name0 = st['head']
      # the camera buttons, each in turn
      for bid, what in (('hud-cam', 'MAP/CLOSE'), ('hud-cam', 'MAP/CLOSE again'), ('hud-focus', 'focus'), ('hud-sys', 'solar system'), ('hud-focus', 'focus'), ('hud-cam', 'MAP/CLOSE')):
        if not await press(bid): continue
        s2 = await look(f'{lab} > {what}', need_on=True)
        # (following a freighter in flight, CLOSE shows the freighter itself, and MAP goes back to following it)
        if bid != 'hud-sys' and s2['head'] and name0 and s2['head'] != name0 and not s2['focus'].startswith('run') and not st['focus'].startswith('run'):
          run.find('BAD', f'{lab} > {what}: the view switched from "{name0}" to "{s2["head"]}" on its own', save=name)
        await snap(f'{lab} > {what} ({s2["mode"]})')
      # the zoom limits, close-up and on the map
      if st['active']:
        await pg.evaluate("__gf.UI.setCamMode('close')"); await stepf(20)
        await wheel(40, 120); s3 = await look(f'{lab} zoomed all the way out (close)')
        await snap(f'{lab}: close, zoomed out ({s3["closeMul"]:.2f}x)'); await check_edges(f'{lab} close zoomed out')
        # (a station or colony this small has no module positions left to measure: that is a speck too)
        # (only in the close-up: under heavy warp the game shows the map instead, where everything is small)
        if s3['mode'] == 'close' and (s3['kind'] == 'station' or (s3['kind'] == 'outpost' and s3['vmode'] == 'landed')) and (s3['nOn'] <= 1 or s3['span'] < 20):
          run.find('LOOK', f'frame {len(frames)}: {lab} zoomed all the way out: only {s3["span"]:.0f} px across, a speck', save=name)
        await wheel(70, -120); s4 = await look(f'{lab} zoomed all the way in (close)', sev_off='LOOK')
        await snap(f'{lab}: close, zoomed in ({s4["closeMul"]:.2f}x)')
        await pg.evaluate("__gf.UI.setCamMode('map')"); await stepf(20)
        await wheel(40, 120); await look(f'{lab} map zoomed out'); await snap(f'{lab}: map, zoomed out'); await check_edges(f'{lab} map zoomed out')
        await wheel(80, -120); await look(f'{lab} map zoomed in'); await snap(f'{lab}: map, zoomed in')
        await pg.evaluate("__gf.UI.setCamMode('close'); __gf.App.cam.closeMul = 1"); await stepf(10)
  await ctx.close()
  return frames

def sheets(name, frames):
  paths = []; tw, th, cols, per = 206, 430, 6, 24
  for p0 in range(0, len(frames), per):
    fr = frames[p0:p0 + per]; rows = (len(fr) + cols - 1) // cols
    S = Image.new('RGB', (cols * (tw + 4), rows * (th + 30)), (14, 14, 18)); d = ImageDraw.Draw(S)
    for i, (lab, png) in enumerate(fr):
      x, y = (i % cols) * (tw + 4), (i // cols) * (th + 30)
      S.paste(Image.open(io.BytesIO(png)).convert('RGB').resize((tw, th)), (x, y + 28))
      d.text((x + 3, y + 3), f'{p0 + i + 1}. {lab[:34]}', fill=(255, 210, 120)); d.text((x + 3, y + 15), lab[34:68], fill=(255, 210, 120))
    pth = os.path.join(OUT, f'{name}_{p0 // per + 1}.jpg'); S.save(pth, quality=82); paths.append(pth)
  return paths

async def main():
  args = sys.argv[1:]; maxn = 0
  if '--url' in args: i = args.index('--url'); h.URL = args[i + 1]; del args[i:i + 2]
  if '--max' in args: i = args.index('--max'); maxn = int(args[i + 1]); del args[i:i + 2]
  os.makedirs(OUT, exist_ok=True)
  files = sorted(glob.glob(os.path.join(HERE, 'saves', 'player_*.json')))
  nat = lambda f: [int(x) if x.isdigit() else x for x in re.split(r'(\d+)', os.path.basename(f))]
  files += sorted(glob.glob(os.path.join(HERE, 'saves', '*_late.json')), key=nat)[-1:]          # (the newest late-game preset too)
  if args: files = [f for f in files if any(a in os.path.basename(f) for a in args)]
  run = Run('explore')
  async with async_playwright() as p:
    b = await browser_launch(p)
    for f in files:
      save = json.load(open(f)); save.pop('_made', None); name = os.path.basename(f)[:-5]
      print('==', name, flush=True)
      frames = await run_save(b, name, save, run, maxn)
      for pth in sheets(name, frames): print('  sheet:', pth)
    await b.close()
  json.dump(dict(findings=run.findings), open(os.path.join(OUT, 'explore.json'), 'w'), indent=1)
  bad = [f for f in run.findings if f['sev'] == 'BAD']
  print(f'EXPLORE: {len(bad)} bad, {len(run.findings) - len(bad)} to look at')
  save_report(run)
  sys.exit(1 if bad else 0)

if __name__ == '__main__': asyncio.run(main())

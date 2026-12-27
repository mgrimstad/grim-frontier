# Grim Frontier: open an in-game report (gf-report-<time>.txt (JSON inside; older ones .json), with its .png beside it) for review.
# Writes /tmp/gf-test/reports/<id>/:
#   summary.txt      the note, version, device, what was on screen, the flights in the air, and the log of what led up
#   sheet.jpg        the player's screenshot, the stills of the seconds before it, and the moment replayed here
#   replay_0.png ... the moment replayed: the report's save loaded into the test browser (412 x 860, the phone's
#                    aspect), the same tab, craft and camera, then a few seconds run on, a picture every second
# Usage: python3 tools/test/report.py <report.json> [seconds to run on, default 4]
import asyncio, os, sys, json, base64, io
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from h import *
from PIL import Image, ImageDraw

KEY = SAVE_KEY

def summary(d):
  s = d.get('situation') or {}; w = s.get('watching') or {}; L = []
  L.append(f"{(d.get('type') or 'bug').upper()}  {d.get('at')}  v{d.get('version')}")
  L.append(f"note: {d.get('note') or '(none)'}")
  dv = d.get('device') or {}
  L.append(f"device: {dv.get('view')} @{dv.get('dpr')}x {'installed' if dv.get('standalone') else 'browser'}  {dv.get('ua', '')[:90]}")
  L.append(f"screen: tab {s.get('tab')}, camera {((s.get('camera') or {}).get('mode'))}, time {s.get('rate')}x (auto {s.get('autoWarp')}), modal open {s.get('modalOpen')}")
  if w: L.append(f"watching: {w.get('name')} ({w.get('kind')}, {w.get('mode')} at {w.get('body')}) mission {json.dumps(w.get('mission'))}")
  for f in s.get('flying') or []: L.append(f"  flying: {f.get('name')} -> {f.get('dest')} step {f.get('step')}{' WAITING' if f.get('gate') else ''}")
  L.append('log (oldest first):')
  t0 = d['log'][-1]['t'] if d.get('log') else 0
  for e in d.get('log') or []: L.append(f"  {(e['t'] - t0) / 1000:7.1f}s  ut {e.get('ut')}  {e['kind']:6s} {e['msg']}")
  return '\n'.join(L)

async def replay(d, out, secs, zooms=None, away=0):
  run = Run('report_' + d['id'])
  async with async_playwright() as p:
    b = await browser_launch(p)
    ctx = await b.new_context(viewport={'width': 412, 'height': 860}, is_mobile=True, has_touch=True, device_scale_factor=2)
    # (the test clock starts at the moment the save was made: otherwise the game takes the gap as time away and plays it
    # through, and the replay shows a later moment than the player saw)
    t_save = (json.loads(d['save']) or {}).get('t') or 0
    ves = (d.get('situation') or {}).get('system') == 'vesper'          # (a Vesper report: the same game, Vesper's save key)
    key = 'grimFrontier.vesper.v2-sandbox' if ves else KEY
    await ctx.add_init_script('window.__DET=true;' + INIT + f"\nwindow.__vt.d0 = {t_save} + 50;" + "\nif (!sessionStorage.getItem('seeded')) { localStorage.setItem(%s, %s); sessionStorage.setItem('seeded', '1'); }" % (json.dumps(key), json.dumps(d['save'])))
    pg = await ctx.new_page()
    pg.on('pageerror', lambda e: run.errs.append('PE ' + str(e)))
    pg.on('console', lambda m: run.errs.append(m.type + ': ' + m.text) if m.type in ('error', 'warning') else None)
    await pg.goto(URL + '?sandbox' + SYSQ + '&t=report' + ('&sys=vesper' if ves else '')); await pg.wait_for_timeout(900)
    await pg.evaluate("window.__step(5)"); await dismiss(pg)
    s = d.get('situation') or {}; w = s.get('watching') or {}; cam = s.get('camera') or {}
    await pg.evaluate("""(s) => { const {G, UI, App} = __gf; const S = G.S;
      if (s.w && S.vessels.some(v => v.id === s.w.id)) S.active = s.w.id;
      if (s.tab) UI.setTab(s.tab);
      if (s.tab === 'flight' && s.cam && s.cam.mode) { UI.setCamMode(s.cam.mode); if (s.cam.closeMul) App.cam.closeMul = s.cam.closeMul; if (s.cam.focus) App.cam.focus = s.cam.focus; }
      S.autoWarp = !!s.auto; }""", dict(w=w, tab=s.get('tab'), cam=cam, auto=s.get('autoWarp')))
    await pg.wait_for_timeout(100)
    shots = []
    for z in zooms or []:            # (--zooms: the same moment at several close-view zooms)
      await pg.evaluate(f"__gf.App.cam.closeMul = {z}"); await pg.evaluate("window.__step(20, 1000/60)")
      pth = os.path.join(out, f'zoom_{z}.png'); await pg.screenshot(path=pth); shots.append(pth)
    if away:                       # (--away N: the app closed for N seconds, then opened again; frames every 1/4 s after)
      await pg.evaluate("window.__step(30, 1000/60)")
      await pg.evaluate(f"(() => {{ window.__vt.d0 += {away} * 1000; document.dispatchEvent(new Event('visibilitychange')); }})()")
    for i in range(0 if zooms else (secs * 4 + 1 if away else secs + 1)):
      pth = os.path.join(out, f'replay_{i}.png'); await pg.screenshot(path=pth); shots.append(pth)
      await pg.evaluate("window.__step(15, 1000/60)" if away else "window.__step(60, 1000/60)")
    await b.close()
  return shots, run.errs

def sheet(d, png, shots, out, away=0):
  ims = []
  if png and os.path.exists(png): ims.append(('player', Image.open(png).convert('RGB')))
  for st in d.get('stills') or []: ims.append((f"{(st['t'] - d['stills'][-1]['t']) / 1000:.0f}s before", Image.open(io.BytesIO(base64.b64decode(st['img'].split(',')[1]))).convert('RGB')))
  for i, s in enumerate(shots): ims.append((os.path.basename(s)[:-4] if 'zoom_' in s else (f'reopened +{i / 4:.2f}s' if away else f'replay +{i}s'), Image.open(s).convert('RGB')))
  h = 520; row = []
  for lab, im in ims: row.append((lab, im.resize((round(im.width * h / im.height), h))))
  W = sum(im.width for _, im in row) + 6 * len(row); S = Image.new('RGB', (W, h + 22), (18, 18, 22)); dr = ImageDraw.Draw(S); x = 0
  for lab, im in row: S.paste(im, (x, 22)); dr.text((x + 4, 5), lab, fill=(255, 210, 120)); x += im.width + 6
  p = os.path.join(out, 'sheet.jpg'); S.save(p, quality=85); return p

async def main():
  zooms = None; away = 0
  if '--away' in sys.argv: i = sys.argv.index('--away'); away = float(sys.argv[i + 1]); del sys.argv[i:i + 2]
  if '--zooms' in sys.argv: i = sys.argv.index('--zooms'); zooms = [float(x) for x in sys.argv[i + 1].split(',')]; del sys.argv[i:i + 2]
  src = sys.argv[1]; secs = int(sys.argv[2]) if len(sys.argv) > 2 else 4
  d = json.load(open(src)); out = os.path.join('/tmp/gf-test/reports', d['id']); os.makedirs(out, exist_ok=True)
  png = os.path.splitext(src)[0] + '.png'
  open(os.path.join(out, 'summary.txt'), 'w').write(summary(d))
  shots, errs = await replay(d, out, secs, zooms, away) if d.get('save') else ([], ['no save in the report'])
  p = sheet(d, png, shots, out, away)
  print(summary(d)); print('replay errors:', errs[:5]); print('sheet:', p)
if __name__ == "__main__": asyncio.run(main())

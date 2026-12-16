# Grim Frontier test suite: builds the corpus of saves from past releases that oldsaves.py loads into the current
# build. Each release gets three saves written by THAT release's own code:
#   early: a fresh game after the intro, a minute in
#   mid:   the playtime simulator (dev/tests/playtime.js) run for a few game days on a fresh game
#   late:  the late-game test preset plus flights launched to Selene and Aurelia and left mid-trip
# Usage:
#   python3 tools/test/make_saves.py v0.15.7 v0.15.12 ...   # those releases (checked out with git worktree)
#   python3 tools/test/make_saves.py current                 # the working tree (run this for each new release)
# Saves go to tools/test/saves/<version>_<kind>.json. A release whose code can't make a kind is skipped for that kind.
import asyncio, os, sys, json, subprocess, shutil, socket, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import h
from h import *
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); SAVES = os.path.join(HERE, 'saves')
PORT = 8790
KEY = 'grimFrontier.save.v3-sandbox'
os.makedirs(SAVES, exist_ok=True)

def commit_of(ver):
  r = subprocess.run(['git', 'log', '--format=%h', f'--grep=^{ver}$'], cwd=ROOT, capture_output=True, text=True).stdout.split()
  return r[0] if r else None

async def make(b, ver, root):
  h.URL = f'http://localhost:{PORT}/'
  srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--directory', root], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
  made = []
  try:
    run = Run(f'mk_{ver}')
    async def grab(pg, kind):
      await pg.evaluate("__gf.St.save()")
      raw = await pg.evaluate(f"localStorage.getItem('{KEY}')")
      if not raw: return
      d = json.loads(raw); d['_made'] = dict(version=ver, kind=kind)
      open(os.path.join(SAVES, f'{ver}_{kind}.json'), 'w').write(json.dumps(d)); made.append(kind)
    # early
    try:
      ctx, pg = await page(b, run, det=True); await dismiss(pg)
      for _ in range(30): await pg.evaluate("window.__step(60, 1000/60)")
      await grab(pg, 'early'); await ctx.close()
    except Exception as e: print('  early failed:', str(e)[:120])
    # mid
    try:
      ctx, pg = await page(b, run, det=True); await dismiss(pg)
      pt = os.path.join(root, 'dev/tests/playtime.js'); await pg.add_script_tag(path=pt if os.path.exists(pt) else os.path.join(ROOT, 'dev/tests/playtime.js'))
      await pg.evaluate("() => window.__seed && window.__seed(777)")
      r = await pg.evaluate("(p)=>window.__playtime(p)", dict(firstDay=[[18, 50], [21.5, 20]], sessions=[[7.5, 8], [12.5, 12], [21.5, 20]], maxDays=4, seed=1))
      await grab(pg, 'mid'); await ctx.close()
    except Exception as e: print('  mid failed:', str(e)[:120])
    # late, with flights in the air
    try:
      from t6 import rollout, GO
      ctx, pg = await page(b, run, det=True); await late(pg)
      for dest in ['selene', 'aurelia']:
        try:
          await rollout(pg, dest, 'sat1'); await pg.evaluate(GO)
          for _ in range(300):
            await pg.evaluate("window.__step(5, 100)")
            st = await pg.evaluate("(()=>{const v=__gf.St.active(); return v&&v.mission ? [v.mode, v.mission.step, !!v.mission.gate] : null})()")
            if st and st[2]: await pg.evaluate(GO)
            if st and st[0] == 'rails' and st[1] not in ('ascent', 'insert_burn'): break
        except Exception as e: print('  late flight failed:', str(e)[:100])
      for _ in range(20): await pg.evaluate("window.__step(5, 100)")
      await grab(pg, 'late'); await ctx.close()
    except Exception as e: print('  late failed:', str(e)[:120])
  finally:
    srv.terminate(); srv.wait()
  return made

async def main():
  vers = sys.argv[1:]
  async with async_playwright() as p:
    b = await browser_launch(p)
    for ver in vers:
      if ver == 'current':
        v = open(os.path.join(ROOT, 'js/data.js')).read().split("VERSION = '")[1].split("'")[0]
        print(f'v{v} (working tree):', await make(b, 'v' + v, ROOT), flush=True); continue
      c = commit_of(ver)
      if not c: print(ver, 'not found'); continue
      wt = f'/tmp/gf-old/{ver}'; shutil.rmtree(wt, ignore_errors=True)
      subprocess.run(['git', 'worktree', 'add', '-f', '-q', '--detach', wt, c], cwd=ROOT, check=True)
      try: print(f'{ver} ({c}):', await make(b, ver, wt), flush=True)
      finally: subprocess.run(['git', 'worktree', 'remove', '--force', wt], cwd=ROOT); subprocess.run(['git', 'worktree', 'prune'], cwd=ROOT)
    await b.close()
asyncio.run(main())

#!/usr/bin/env python3
# Grim Frontier test suite: one command runs every bot against a local copy of the game and prints a pass/fail table.
#
#   python3 tools/test/run.py            # the full suite (about 25-40 minutes on two cores)
#   python3 tools/test/run.py quick      # the fast subset (about 6 minutes): load, robust, buttons, saves, missions
#   python3 tools/test/run.py multi mtime   # just the named tests
#   python3 tools/test/run.py --accept-golden   # after reviewing image changes, make the new images the baseline
#
# Needs Python 3, Playwright for Python with Chromium (pip install playwright; playwright install chromium), numpy and
# Pillow. It serves the repo on http://localhost:8765 itself. Output (logs, screenshots, reports) goes to /tmp/gf-test.
# Golden images: the baseline lives in ~/.cache/gf-golden (made on the first run); changed scenes are listed for review
# and do not fail the run.
import os, re, subprocess, sys, time, shutil, socket, concurrent.futures as cf

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.environ.get('GF_ROOT') or os.path.dirname(os.path.dirname(HERE))   # GF_ROOT: test another checkout
OUT = '/tmp/gf-test'; GOLD = os.path.expanduser('~/.cache/gf-golden')
os.makedirs(OUT, exist_ok=True)
PY = sys.executable

def ok_lines(pat):                      # every line matching `pat` must also match the pass test
  return pat

# name: (args, timeout s, pass check on stdout, quick?)
def chaos2_ok(o): r = re.findall(r'== chaos2_\w+: (\d+) findings, (\d+) errs', o); return bool(r) and all(a == '0' and b == '0' for a, b in r)
def mtime_ok(o): r = re.findall(r"'ok': (True|False)", o); return bool(r) and all(x == 'True' for x in r)
def ws_ok(o): return 'errs []' in o and "'failed'" not in o and re.search(r"steps \[.*('done'|'return'|'gone')", o) is not None
def sweep_ok(o): after = o.split('actions', 1)[1] if 'actions' in o else 'x'; return after.strip() == ''
def multi_ok(o): return re.search(r'== multi\d+: 0 findings, 0 errs', o) is not None
def scrap_ok(o): r = re.findall(r'scrapped after (\d+) s real', o); return len(r) == 3 and all(40 <= int(x) <= 55 for x in r)
def name_ok(o): r = re.findall(r'name shown (\d+) toggles (\d+)', o); return bool(r) and all(t == '0' and int(s) > 0 for s, t in r)
def offline_ok(o): return 'errs []' in o and 'failed' not in o.lower()
TESTS = {
  'load':       (['load.py'], 120, lambda o: o.strip().splitlines()[-1].startswith('[]'), True),
  'robust':     (['robust.py'], 600, lambda o: 'ERRS []' in o, True),
  'buttons':    (['sweepbtn.py'], 600, sweep_ok, True),
  'saves':      (['chaos2.py', 'A', 'D', 'G'], 900, chaos2_ok, True),
  'missions':   (['mtime.py'], 1200, mtime_ok, True),
  'chaos':      (['chaos.py', '3', '120', 'suite'], 900, lambda o: re.search(r'errs 0\b', o) is not None, False),
  'chaos2':     (['chaos2.py'], 2400, chaos2_ok, False),
  'multi-1':    (['multi.py', '1', '700'], 1700, multi_ok, False),
  'multi-4':    (['multi.py', '4', '700'], 1700, multi_ok, False),
  'warp-leo':   (['warpspam.py', 'leo', 'sat1', '1'], 900, ws_ok, False),
  'warp-selene': (['warpspam.py', 'selene_surface', 'lander', '2'], 900, ws_ok, False),
  'warp-rubra': (['warpspam.py', 'rubra', 'sat1', '3'], 900, ws_ok, False),
  'colony':     (['colland.py', 'suite'], 900, lambda o: re.search(r"errs \[\]", o) is not None, False),
  'offline':    (['offline.py', 'selene', 'sat1', '21600'], 600, offline_ok, False),
  'names':      (['nameflick.py', 'leo', 'selene'], 900, name_ok, False),
  'scrapping':  (['scrapt.py'], 600, scrap_ok, False),
}

def serve():
  s = socket.socket(); up = s.connect_ex(('localhost', 8765)) == 0; s.close()
  if up: print('note: something is already serving port 8765; testing whatever it serves'); return None
  p = subprocess.Popen([PY, '-m', 'http.server', '8765', '--directory', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
  time.sleep(1); return p

def run(name):
  args, to, check, _ = TESTS[name]; t0 = time.time()
  try:
    r = subprocess.run([PY, os.path.join(HERE, args[0])] + args[1:], cwd=HERE, capture_output=True, text=True, timeout=to)
    out = r.stdout + ('\n' + r.stderr[-3000:] if r.returncode else '')
    ok = r.returncode == 0 and check(r.stdout)
  except subprocess.TimeoutExpired as e:
    out, ok = (e.stdout or b'').decode(errors='replace') if isinstance(e.stdout, bytes) else (e.stdout or ''), False; out += f'\nTIMED OUT after {to}s'
  open(os.path.join(OUT, f'suite_{name}.log'), 'w').write(out)
  return name, ok, time.time() - t0, out

def golden(accept):
  new = os.path.join(OUT, 'golden_new'); shutil.rmtree(new, ignore_errors=True)
  r = subprocess.run([PY, os.path.join(HERE, 'golden.py'), new], cwd=HERE, capture_output=True, text=True, timeout=1200)
  if not os.path.isdir(GOLD) or accept:
    shutil.rmtree(GOLD, ignore_errors=True); shutil.copytree(new, GOLD); return 'baseline saved (%d scenes)' % len(os.listdir(GOLD)), []
  d = subprocess.run([PY, os.path.join(HERE, 'diff.py'), GOLD, new, os.path.join(OUT, 'golden_diff')], capture_output=True, text=True)
  changed = [l.strip() for l in d.stdout.splitlines() if l.strip() and not l.strip().startswith('0.000%')]
  return f'{len(changed)} scene(s) changed', changed

def main():
  argv = sys.argv[1:]; accept = '--accept-golden' in argv; argv = [a for a in argv if not a.startswith('--')]
  names = [n for n in TESTS if TESTS[n][3]] if argv == ['quick'] else (argv or list(TESTS))
  bad = [n for n in names if n not in TESTS]
  if bad: print('unknown tests:', bad, '· known:', ', '.join(TESTS)); return 2
  srv = serve(); t0 = time.time(); res = []
  print(f'running {len(names)} test(s) against {ROOT} ...', flush=True)
  with cf.ThreadPoolExecutor(max_workers=3) as ex:
    for name, ok, dt, out in ex.map(run, names):
      res.append((name, ok, dt)); print(f"  {'PASS' if ok else 'FAIL'}  {name:<12} {dt:6.0f}s" + ('' if ok else f'   → {OUT}/suite_{name}.log'), flush=True)
  gmsg, changed = ('skipped', [])
  if not argv or accept: gmsg, changed = golden(accept)
  print(f'golden images: {gmsg}'); [print('   ', c) for c in changed[:30]]
  if changed: print(f'    (side-by-side diffs in {OUT}/golden_diff; if they are intended: run.py --accept-golden)')
  fails = [n for n, ok, _ in res if not ok]
  print(f"\n{len(res) - len(fails)}/{len(res)} passed in {(time.time() - t0) / 60:.1f} min" + (f" · FAILED: {', '.join(fails)}" if fails else ''))
  if srv: srv.terminate()
  return 1 if fails else 0

if __name__ == '__main__': sys.exit(main())

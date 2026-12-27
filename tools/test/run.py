#!/usr/bin/env python3
# Grim Frontier test suite: one command runs the bots against a local copy of the game and prints a pass/fail table.
#
#   python3 tools/test/run.py            # only the tests that matter for what changed since the last release commit
#   python3 tools/test/run.py --changed HEAD~3   # same, against another git ref
#   python3 tools/test/run.py quick      # the fast subset (about 6 minutes): load, robust, buttons, saves, missions, playthrough
#   python3 tools/test/run.py full       # everything, including the long-session bot (before big
#                                        # releases, or weekly)
#   python3 tools/test/run.py multi-1 perf     # just the named tests
#   python3 tools/test/run.py --accept-golden  # after reviewing image changes, make the new images the baseline
#   python3 tools/test/run.py names --golden   # named tests plus the golden-image comparison
#   python3 tools/test/run.py --dry       # show what would run, and why, without running it
#   python3 tools/test/run.py --accept-perf    # after an intended speed change, make the new timings the baseline
#
# Needs Python 3, Playwright for Python with Chromium (pip install playwright; playwright install chromium), numpy and
# Pillow. It serves the repo on http://localhost:8765 itself. Output (logs, screenshots, reports) goes to /tmp/gf-test.
# Golden images: the baseline lives in ~/.cache/gf-golden (made on the first run); changed scenes are listed for review
# and do not fail the run. Perf timings: baseline in ~/.cache/gf-perf.json, per machine. Tests marked solo (perf) run
# on their own after the others, so the timings aren't disturbed.
import os, re, subprocess, sys, time, shutil, socket, concurrent.futures as cf

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.environ.get('GF_ROOT') or os.path.dirname(os.path.dirname(HERE))   # GF_ROOT: test another checkout
OUT = '/tmp/gf-test'; GOLD = os.path.expanduser('~/.cache/gf-golden')
os.makedirs(OUT, exist_ok=True)
PY = sys.executable

def ok_lines(pat):                      # every line matching `pat` must also match the pass test
  return pat

# name: (args, timeout s, pass check on stdout, quick?)   heavy tests run only in `full` or by name
def chaos2_ok(o): r = re.findall(r'== chaos2_\w+: (\d+) findings, (\d+) errs', o); return bool(r) and all(a == '0' and b == '0' for a, b in r)
def mtime_ok(o): r = re.findall(r"'ok': (True|False)", o); return bool(r) and all(x == 'True' for x in r)
def ws_ok(o): return 'errs []' in o and "'failed'" not in o and re.search(r"steps \[.*('done'|'return'|'gone')", o) is not None
def sweep_ok(o): after = o.split('actions', 1)[1] if 'actions' in o else 'x'; return after.strip() == ''
def multi_ok(o): return re.search(r'== multi\d+: 0 findings, 0 errs', o) is not None
def scrap_ok(o): r = re.findall(r'scrapped after (\d+) s real', o); return len(r) == 3 and all(40 <= int(x) <= 55 for x in r)
def name_ok(o): r = re.findall(r'name shown (\d+) toggles (\d+)', o); return bool(r) and all(t == '0' and int(s) > 0 for s, t in r)
def offline_ok(o): return 'errs []' in o and 'failed' not in o.lower()
def report_ok(o): return re.search(r'== \w+: \d+ findings', o) is not None and re.search(r'== \w+: [1-9]|== \w+: 0 findings, [1-9]', o) is None
def oldsaves_ok(o): m = re.search(r'OLDSAVES (\d+) saves, (\d+) with problems', o); return bool(m) and int(m.group(1)) > 0 and m.group(2) == '0'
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
  'playlog':    (['playlog.py'], 600, lambda o: re.search(r'== playlog: 0 findings, 0 errs', o) is not None, True),
  'transport':  (['transport.py'], 900, lambda o: re.search(r'== transport: 0 findings, 0 errs', o) is not None, False),
  'offline':    (['offline.py', 'selene', 'sat1', '21600'], 600, offline_ok, False),
  'names':      (['nameflick.py', 'leo', 'selene'], 900, name_ok, False),
  'scrapping':  (['scrapt.py'], 600, scrap_ok, False),
  'oldsaves':   (['oldsaves.py'], 2400, oldsaves_ok, False),
  'perf':       (['perf.py'], 600, report_ok, False),
  'playthrough': (['playthrough.py'], 900, report_ok, True),
  'longsession': (['longsession.py'], 2400, report_ok, False),
  'film':       (['filmstrip.py', '--quick'], 1800, report_ok, False),
  'film-all':   (['filmstrip.py'], 4800, report_ok, False),
  'explore':    (['explore.py'], 7200, lambda o: re.search(r'EXPLORE: 0 bad', o) is not None, False),
  # bots made from player reports: the view following things under warp, flicker and ghosts in motion, night lighting
  'steady':     (['steady.py'], 2400, lambda o: re.search(r'STEADY: \d+ problems \(0 serious\)', o) is not None, False),
  'flicker':    (['flicker.py'], 1200, lambda o: re.search(r'FLICKER: 0 ghosts', o) is not None, False),
  'night':      (['night.py'], 900, lambda o: re.search(r'NIGHT: 0 lit', o) is not None, False),
  'layout':     (['layout.py'], 900, lambda o: re.search(r'LAYOUT: 0 problems', o) is not None, False),
  'arkbot':     (['arkbot.py'], 900, lambda o: re.search(r'ARKBOT: 0 problems', o) is not None, False),
  # Vesper: the playtime bot (Node), every screen at each jump point (layout, night, frame time), a whole game in the page
  'stationgeo': (['stationgeo.py'], 600, lambda o: re.search(r'STATIONGEO: \d+ layouts, 0 with overlaps, 0 kinds of module moving, 0 errors', o) is not None, True),
  # the second wave (botkit.py): what a phone, a long session, a new player and an update see
  'sizes':      (['sizes.py'], 1500, lambda o: re.search(r'SIZES: \d+ problems \(0 serious\)', o) is not None and 'self test' not in o, False),
  'attach':     (['attach.py'], 900, lambda o: re.search(r'ATTACH: 0 floating', o) is not None and re.search(r'== attach: 0 findings', o) is not None, False),
  'motion':     (['motion.py'], 1200, lambda o: re.search(r'MOTION: 0 pops', o) is not None and re.search(r'== motion: 0 findings', o) is not None, False),
  'clutter':    (['clutter.py'], 1500, lambda o: re.search(r'CLUTTER: \d+ problems \(0 wordy or spammy\)', o) is not None, False),
  'nightall':   (['nightall.py'], 900, lambda o: re.search(r'NIGHTALL: 0 problems', o) is not None, False),
  'badnums':    (['badnums.py'], 1200, lambda o: re.search(r'BADNUMS: 0 bad numbers', o) is not None and re.search(r'== badnums: 0 findings', o) is not None, False),
  'upgrade':    (['upgrade.py'], 900, lambda o: re.search(r'UPGRADE: 0 losses', o) is not None and re.search(r'== upgrade: 0 findings', o) is not None, False),
  'memory':     (['memory.py'], 900, lambda o: re.search(r'== memory: 0 findings', o) is not None, False),
  'crossing':   (['crossing.py'], 300, lambda o: re.search(r'== crossing: 0 findings', o) is not None, True),
  'newplayer':  (['newplayer.py', '--turns', '700'], 3600, lambda o: re.search(r'NEWPLAYER: ', o) is not None and 'page errors' not in o, False),
}
SOLO = {'perf', 'film', 'film-all', 'explore'}                              # run alone, after the rest
HEAVY = {'longsession', 'film-all', 'newplayer'}                     # only in `full`, or when named

# what changed -> which tests. First matching rule per file; a file matching nothing falls back to the quick set.
RULES = [
  (r'^(README|LICENSE|\.gitignore|\.github/|tools/test/(README|saves/|run\.py|make_saves\.py|\w+_base\.json))', 'none',   []),
  (r'^tools/test/(\w+)\.py$',                         'test',   []),     # an edited bot runs itself (see below)
  (r'^(dev/gallery|dev/tests/(?!playtime))',            'dev',    []),
  (r'^(sw\.js|manifest|icons?/)',                       'shell',  ['load']),
  (r'^(dev/designs/|dev/kit\.js|js/art|assets/|img/)',   'art',    ['load', 'perf', 'explore', 'night', 'attach', 'nightall', '*golden']),
  (r'^js/render\.js$',                                  'render', ['load', 'stationgeo', 'perf', 'names', 'film', 'explore', 'steady', 'flicker', 'night', 'attach', 'nightall', 'motion', '*golden']),
  (r'^(js/ui\.js|style\.css|index\.html)$',             'ui',     ['load', 'robust', 'buttons', 'transport', 'playlog', 'chaos', 'film', 'explore', 'layout', 'sizes', 'clutter', 'badnums', 'memory', '*golden']),
  (r'^js/(main|vessel|orbit|physics|mission|runs)\w*\.js$',  'flight', ['load', 'missions', 'multi-1', 'warp-leo', 'offline', 'names', 'film', 'explore', 'steady', 'flicker']),
  (r'^js/state\.js$',                                   'save',   ['load', 'oldsaves', 'saves', 'offline', 'transport', 'upgrade', 'badnums']),
  (r'^(js/data\.js|dev/tests/playtime\.js)$',           'balance', ['load', 'missions', 'oldsaves', 'playthrough', 'transport', 'upgrade', 'badnums']),
  (r'^js/(playlog|report)\.js$',                       'log',    ['load', 'robust', 'playlog']),
  (r'^js/audio\.js$',                                   'audio',  ['load', 'robust']),
  (r'^js/(vesper/|crossing\.js$|systems\.js$)',          'vesper', ['load', 'v:load', 'v:layout', 'crossing', 'playlog', 'sizes']),
  (r'^js/keys\.js$',                             'shell',  ['load', 'saves', 'v:load']),
]

def changed_tests(ref):
  r = subprocess.run(['git', 'diff', '--name-only', ref], cwd=ROOT, capture_output=True, text=True)
  if r.returncode: print('git diff failed:', r.stderr.strip()); return None, False, []
  files = [f for f in r.stdout.split() if f]
  files += [f for f in subprocess.run(['git', 'ls-files', '--others', '--exclude-standard'], cwd=ROOT, capture_output=True, text=True).stdout.split() if f]
  names, gold, why = [], False, []
  def add(ts):
    nonlocal gold
    for t in ts:
      if t == '*golden': gold = True
      elif t not in names: names.append(t)
  def version_only(f):                       # a VERSION bump alone isn't a balance change
    d = subprocess.run(['git', 'diff', '-U0', ref, '--', f], cwd=ROOT, capture_output=True, text=True).stdout
    return not [l for l in d.splitlines() if l[:1] in '+-' and not l.startswith(('+++', '---')) and 'VERSION' not in l]
  for f in files:
    if f == 'js/data.js' and version_only(f): add(['load']); why.append(f'{f} -> version bump'); continue
    for pat, grp, ts in RULES:
      m = re.match(pat, f)
      if m:
        if grp == 'test' and m.group(1) in [TESTS[n][0][0][:-3] for n in TESTS]: add([n for n in TESTS if TESTS[n][0][0][:-3] == m.group(1)][:1])
        add(ts); why.append(f'{f} -> {grp}'); break
    else:
      add([n for n in TESTS if TESTS[n][3]]); why.append(f'{f} -> unknown, quick set')
  return names, gold, why

def serve():
  s = socket.socket(); up = s.connect_ex(('localhost', 8765)) == 0; s.close()
  if up: print('note: something is already serving port 8765; testing whatever it serves'); return None
  p = subprocess.Popen([PY, '-m', 'http.server', '8765', '--directory', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
  time.sleep(1); return p

def run(name):
  # 'v:name' runs that test on Vesper (the same game on Vesper's worlds: GF_SYS=vesper, see h.py)
  ves = name.startswith('v:'); base = name[2:] if ves else name
  args, to, check, _ = TESTS[base]; t0 = time.time()
  try:
    r = subprocess.run([PY, os.path.join(HERE, args[0])] + args[1:], cwd=HERE, capture_output=True, text=True, timeout=to, env=dict(os.environ, GF_SYS='vesper') if ves else None)
    out = r.stdout + ('\n' + r.stderr[-3000:] if r.returncode else '')
    ok = r.returncode == 0 and check(r.stdout)
  except subprocess.TimeoutExpired as e:
    out, ok = (e.stdout or b'').decode(errors='replace') if isinstance(e.stdout, bytes) else (e.stdout or ''), False; out += f'\nTIMED OUT after {to}s'
  open(os.path.join(OUT, f"suite_{name.replace(':', '_')}.log"), 'w').write(out)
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
  argv = sys.argv[1:]; accept = '--accept-golden' in argv; accept_perf = '--accept-perf' in argv
  ref = None
  if '--changed' in argv:
    i = argv.index('--changed')
    if i + 1 < len(argv) and not argv[i + 1].startswith('--') and argv[i + 1] not in TESTS and argv[i + 1] not in ('quick', 'full'): ref = argv[i + 1]; argv.pop(i + 1)
  args = [a for a in argv if not a.startswith('--')]
  gold = False
  if args == ['quick']: names = [n for n in TESTS if TESTS[n][3]]
  elif args == ['full']: names = [n for n in TESTS if n != 'film']; gold = True          # (film-all covers film)
  elif args: names = args
  else:
    if not ref:                              # default: the last release commit (subject 'v0.x.y'), i.e. what's live
      ref = subprocess.run(['git', 'log', '-1', '--format=%h', '--grep=^v[0-9][0-9.]*$'], cwd=ROOT, capture_output=True, text=True).stdout.strip() or 'HEAD'
    names, gold, why = changed_tests(ref)
    if names is None: return 2
    print(f'changed since {ref}:')
    groups = {}
    for w in why: f, g = w.rsplit(' -> ', 1); groups.setdefault(g, []).append(f)
    for g, fs in groups.items(): print(f"    {g:<20} {', '.join(fs[:4])}" + (f' +{len(fs) - 4} more' if len(fs) > 4 else ''))
    if not why: print('    nothing')
  bad = [n for n in names if (n[2:] if n.startswith('v:') else n) not in TESTS]
  if bad: print('unknown tests:', bad, '· known:', ', '.join(TESTS)); return 2
  gold = gold or accept or '--golden' in argv
  if accept_perf and 'perf' not in names: names.append('perf')
  if not names and not gold: print('nothing to test'); return 0
  if '--dry' in argv: print('would run:', ', '.join(names) + (' + golden images' if gold else '')); return 0
  srv = serve(); t0 = time.time(); res = []
  print(f"running {', '.join(names) or 'no bots'}{' + golden images' if gold else ''} against {ROOT} ...", flush=True)
  pool = [n for n in names if n not in SOLO]; solo = [n for n in names if n in SOLO]
  def show(name, ok, dt): res.append((name, ok, dt)); print(f"  {'PASS' if ok else 'FAIL'}  {name:<12} {dt:6.0f}s" + ('' if ok else f'   → {OUT}/suite_{name}.log'), flush=True)
  with cf.ThreadPoolExecutor(max_workers=3) as ex:
    for name, ok, dt, out in ex.map(run, pool): show(name, ok, dt)
  for n in solo:
    if n == 'perf' and accept_perf: TESTS['perf'] = (['perf.py', '--accept'],) + TESTS['perf'][1:]
    name, ok, dt, out = run(n); show(name, ok, dt)
    if n == 'perf': print('\n'.join('      ' + l for l in out.splitlines() if l.startswith('  ') and '/' in l))
    if n.startswith('film'): print('      contact sheets and key frames to review: /tmp/gf-test/film/')
    if n == 'explore': print('      contact sheets (one frame per step) to review: /tmp/gf-test/explore/')
  gmsg, changed = ('skipped', [])
  if gold: gmsg, changed = golden(accept)
  print(f'golden images: {gmsg}'); [print('   ', c) for c in changed[:30]]
  if changed: print(f'    (side-by-side diffs in {OUT}/golden_diff; if they are intended: run.py --accept-golden)')
  fails = [n for n, ok, _ in res if not ok]
  print(f"\n{len(res) - len(fails)}/{len(res)} passed in {(time.time() - t0) / 60:.1f} min" + (f" · FAILED: {', '.join(fails)}" if fails else ''))
  if srv: srv.terminate()
  return 1 if fails else 0

if __name__ == '__main__': sys.exit(main())

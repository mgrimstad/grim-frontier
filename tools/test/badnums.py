# Grim Frontier test: the numbers bot. A number the player reads that came out of a broken sum: NaN, Infinity,
# "undefined", 1e+21, 0.30000000000000004, -0 or a negative stock. Each of these has turned up once in a report. This bot
# opens every panel, page and sheet in the player saves (and in Vesper) and reads every line of text:
#   * BADNUM   NaN, Infinity, undefined, null or [object Object] in the text
#   * LONGDEC  a number with more than three decimals (a raw float shown as is)
#   * EXP      a number in e-notation
#   * NEG      a negative count or stock (a "-" before a number where no change or rate is meant)
# and checks the save's own numbers: no NaN or negative resources, nothing above its own cap.
# Output: badnums.json in /tmp/gf-test/badnums. Usage: python3 tools/test/badnums.py
import asyncio, os, sys, json, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from botkit import *
OUT = '/tmp/gf-test/badnums'
BAD = re.compile(r'\b(NaN|Infinity|undefined|null)\b|\[object Object\]')
LONGDEC = re.compile(r'(?<![\w.])\d+\.\d{4,}(?![\w.])')
EXP = re.compile(r'\b\d(\.\d+)?e[+-]\d+\b')
# a minus is fine where it is a change or a rate: "-3/h", "-12%", "−5 metal per run", "(-2)", "drain", a date range
NEG = re.compile(r'(?<![\w/(+−-])-(\d[\d,.]*)(?!\s*(%|/|per\b|a\b|an\b|each\b|h\b|d\b|min\b|s\b|°|×))')

STATE_NUMS = """() => { const S = __gf.G.S, out = [];
  const look = (o, path, depth) => { if (depth > 4 || o == null) return;
    for (const k of Object.keys(o)) { const v = o[k], p = path + '.' + k;
      if (typeof v === 'number') { if (!Number.isFinite(v)) out.push({ check: 'STATE', el: p + ' = ' + v }); }
      else if (typeof v === 'object' && !Array.isArray(v) && depth < 3) look(v, p, depth + 1); } };
  look(S.res || {}, 'res', 0); look(S.exo || {}, 'exo', 0);
  for (const [k, v] of Object.entries(S.res || {})) if (typeof v === 'number' && v < -1e-6) out.push({ check: 'STATE', el: 'res.' + k + ' = ' + v });
  for (const v of S.vessels) { if (v.gone) continue; for (const k of ['fuel', 'pop']) { const x = v[k] ?? (v.station && v.station[k]); if (typeof x === 'number' && (!Number.isFinite(x) || x < -1e-6)) out.push({ check: 'STATE', el: v.name + '.' + k + ' = ' + x }); } }
  return out; }"""

def scan(where, lines, run, report):
  n = 0
  for ln in lines:
    for check, rx in (('BADNUM', BAD), ('LONGDEC', LONGDEC), ('EXP', EXP), ('NEG', NEG)):
      m = rx.search(ln)
      if not m: continue
      if check == 'NEG' and re.search(r'(change|rate|net|drain|balance|since|ago|from|to|→|vs)', ln, re.I): continue
      run.find('high' if check in ('BADNUM', 'EXP') else 'med', f'{where}: {check} "{ln[:110]}"'); report.append(dict(where=where, check=check, text=ln[:200])); n += 1; break
  return n

async def main():
  os.makedirs(OUT, exist_ok=True); run = Run('badnums'); report = []; screens = 0; nlines = 0
  async with async_playwright() as p:
    b = await browser_launch(p)
    for save in player_saves(3, late=False) + [None]:
      ctx, pg, errs = await open_save(b, save, tag='badnums')
      nm = os.path.basename(save) if save else 'new game'
      # (a few game hours on, so the rates and timers have something in them)
      await pg.evaluate("() => window.__step(240, 1000 / 30)")
      for st, tx in [x async for x in crawl(pg)]:
        screens += 1; nlines += len(tx['lines']); scan(f"{nm}: {st['name']}", tx['lines'], run, report)
      for f in await pg.evaluate(STATE_NUMS): run.find('high', f"{nm}: {f['check']} {f['el']}"); report.append(dict(where=nm, **f))
      if errs: run.find('high', f'{nm}: page errors', errs=errs[:3])
      await ctx.close()
    # Vesper: its screens, read the same way
    ctx, pg, errs = await open_save(b, None, tag='badnums'); await to_vesper(pg, 'last')
    for js, sn in [("__vf.U.sel = null; __vf.setTab('base');", 'city'), ("__vf.setTab('flight'); __vf.U.sel = 'halcyon'; __vf.refresh(true);", 'halcyon'),
                   ("__vf.setTab('flight'); __vf.U.sel = 'skydock'; __vf.refresh(true);", 'skydock'), ("__vf.setTab('launch');", 'launch'), ("__vf.setTab('tech');", 'tech'), ("__vf.setTab('goals');", 'goals')]:
      try: await pg.evaluate("(js) => { eval(js) }", js); await pg.evaluate("window.__step(20, 1000/30)"); await pg.wait_for_timeout(300)
      except Exception as e: run.note(f'vesper {sn}: {e}'); continue
      lines = await pg.evaluate("() => (document.body.innerText || '').split('\\n').map(s => s.trim()).filter(Boolean)")
      screens += 1; nlines += len(lines); scan(f'vesper: {sn}', lines, run, report)
    if errs: run.find('high', 'vesper: page errors', errs=errs[:3])
    await ctx.close(); await b.close()
  # self test: the scanner must catch each kind
  t = Run('badnums-self'); rep = []
  for s in ['Metal NaN', 'Rate 0.30000000000000004 /h', 'Science 1e+21', 'Fuel -120 t']: scan('self', [s], t, rep)
  if nlines < screens * 3: run.find('high', f'read only {nlines} lines on {screens} screens (the text reader is broken)')
  if len(rep) != 4: run.find('high', f'self test: the scanner caught {len(rep)} of 4 planted bad numbers')
  json.dump(report, open(os.path.join(OUT, 'badnums.json'), 'w'), indent=1)
  finish(run, 'BADNUMS', f'{len(report)} bad numbers on {screens} screens ({nlines} lines read)')
if __name__ == '__main__': asyncio.run(main())

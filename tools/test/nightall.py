# Grim Frontier test: the night-everywhere bot. The night bot checks craft in orbit. Reports also found the surface
# colonies half-lit at night: a lander standing white on Selene's dark pad, freighters lit on Rubra. This bot draws each
# surface colony in the saves (and a made-up one on each world, small and big) in full day and deep night, and checks:
#   * LIT      bright plain hull or ground left at night (over a third of what shows by day)
#   * DARK     no lamps or windows at night (a colony with people goes dark as if empty)
# Output: /tmp/gf-test/nightall/<colony>.jpg (day | night) for flagged colonies, nightall.json. Usage: python3 tools/test/nightall.py
import asyncio, os, sys, json, io, base64
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from botkit import *
OUT = '/tmp/gf-test/nightall'
W, H = 1400, 700

JS = r"""async ({ mods, world, pop, night, k }) => {
  const R = await import('/js/render.js');
  const c = document.createElement('canvas'); c.width = 1400; c.height = 700; const g = c.getContext('2d');
  g.fillStyle = '#05070b'; g.fillRect(0, 0, c.width, c.height);
  g.save(); g.translate(c.width / 2, c.height * 0.62);
  try { R.drawLunarBase(g, mods, k, 30.5, -1, null, c.width / 2, c.height * 0.62, 0, { world, pop, night, calm: 1 }); } catch (e) { g.restore(); return { err: String(e).slice(0, 200) + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' ').replace(/https?:\/\/[^/]+/g, '') }; }
  g.restore(); return { pic: c.toDataURL('image/png') };
}"""

def img(d): return Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGB')
def plain_bright(a): mx, mn = a.max(-1), a.min(-1); return (mx > 90) & (mx - mn < 36)
def warm(a): r, g, b = a[..., 0], a[..., 1], a[..., 2]; return (r > 150) & (r > b + 50) & (g > 90)

async def main():
  os.makedirs(OUT, exist_ok=True); run = Run('nightall'); report = []; seen = set(); subjects = []
  async with async_playwright() as p:
    b = await browser_launch(p)
    ctx, pg, errs = await open_save(b, player_saves(1, late=True)[-1], tag='nightall')
    # colonies in the latest saves
    for save in player_saves(2, late=True):
      s = json.load(open(save)); s = s.get('save', s)
      for v in s.get('vessels', []):
        if v.get('gone') or v.get('kind') != 'outpost' or not v.get('base') or v['body'] in ('jovus', 'aurelia'): continue      # (the orbital ones are the night bot's)
        key = (v['body'], len(v['base'].get('modules', [])))
        if key in seen or not v['base'].get('modules'): continue
        seen.add(key); subjects.append(dict(name=f"{v['name']} ({v['body']}, {os.path.basename(save)})", world=v['body'], mods=v['base']['modules'], pop=v['base'].get('pop', 0) or 0))
    for world in ('selene', 'rubra', 'ignis'):
      subjects.append(dict(name=f'{world} small', world=world, mods=['hub', 'hab', 'solar'], pop=4))
      subjects.append(dict(name=f'{world} big', world=world, mods=['hub', 'hab', 'solar', 'lab', 'hab', 'mine', 'farm', 'hab', 'solar', 'lab', 'pad'], pop=60))
    for s in subjects:
      out = []
      for night in (0, 1):
        r = await pg.evaluate(JS, dict(mods=s['mods'], world=s['world'], pop=s['pop'], night=night, k=6))
        if r.get('err'): out = None; run.find('high', f"{s['name']}: drawing failed: {r['err']}"); break
        out.append(img(r['pic']))
      if not out: continue
      d, n = np.asarray(out[0], dtype=np.int16), np.asarray(out[1], dtype=np.int16)
      # (pale surfaces in a lamp's pool are lit on purpose: floodlit pads, a lit dome's glow; only what's far from any lamp counts)
      wm = warm(n); near = np.asarray(Image.fromarray((wm * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(25))) > 0
      dp, np_ = int(plain_bright(d).sum()), int((plain_bright(n) & ~near).sum()); wl = int(wm.sum())
      ratio = np_ / max(1, dp); flags = []
      if dp > 2000 and ratio > 0.45:      # (floodlight beams are pale too: a small colony's two beams are a third of its pale pixels)
        flags.append(('LIT', f'{np_} px of bright plain hull or ground at night ({ratio:.0%} of day)'))
      if s['pop'] > 0 and wl < 40: flags.append(('DARK', f'only {wl} px of lamp or window light at night with {s["pop"]} people'))
      print(f"  {s['name']:44s} day {dp:7d}  night {np_:6d} ({ratio:4.0%})  lights {wl:6d}", flush=True)
      for chk, msg in flags: run.find('med', f"{s['name']}: {chk} {msg}"); report.append(dict(subject=s['name'], check=chk, msg=msg))
      if flags:
        both = Image.new('RGB', (W, H * 2)); both.paste(out[0], (0, 0)); both.paste(out[1], (0, H)); both.save(os.path.join(OUT, safe(s['name']) + '.jpg'), quality=80)
    if errs: run.find('high', 'page errors', errs=errs[:3])
    await ctx.close(); await b.close()
  json.dump(report, open(os.path.join(OUT, 'nightall.json'), 'w'), indent=1)
  finish(run, 'NIGHTALL', f'{len(report)} problems on {len(subjects)} colonies')
if __name__ == '__main__': asyncio.run(main())

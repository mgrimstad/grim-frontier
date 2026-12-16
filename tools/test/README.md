# Grim Frontier test suite

Bots that play the game in a headless browser and try to break it. Run them before every release:

```
python3 tools/test/run.py           # everything (about 30-40 minutes on two cores)
python3 tools/test/run.py quick     # the fast subset (about 6 minutes)
python3 tools/test/run.py multi-1 missions   # just the named tests
```

It serves the repo on `http://localhost:8765` itself, prints a PASS/FAIL table, and writes logs, screenshots and
reports to `/tmp/gf-test` (`suite_<test>.log` for each test). Set `GF_ROOT=/path/to/checkout` to test another copy
(for a before/after comparison, check the old version out with `git worktree add`).

Needs Python 3 with Playwright (`pip install playwright && playwright install chromium`), numpy and Pillow.

## The tests

| name | what it does | passes when |
|---|---|---|
| load | opens the game fresh | no errors |
| robust | reloads mid-flight, hides the app, comes back after time away, resizes | no errors |
| buttons | presses every button and menu item it can find | no errors |
| saves | damaged saves, frame stalls (chaos2 attacks A, D, G) | no findings |
| missions | flies LEO, Selene landing and Rubra start to finish and times them | all succeed |
| chaos | random taps, launches and tab switches for 120 steps | no errors |
| chaos2 | ten attacks: damaged saves, device clock changes, two tabs, full storage, multi-touch, back button, frame stalls, odd screens, three months of game time, taps during the catch-up | no findings |
| multi-1, multi-4 | five flights at once (2 Aurelia, 2 Rubra, Selene) while clicking around like a player | no failed flight, no camera spin |
| warp-leo, warp-selene, warp-rubra | spams the time-warp arrows through a whole mission | it completes, no errors |
| colony | lands ships at a colony and builds it out | no errors |
| offline | launches to Selene, leaves for six hours, comes back | catches up, no errors |
| names | orbit insertions on the map | the ship's name never blinks |
| scrapping | scraps a lander at a colony at three warp speeds | it takes ~45 real seconds each time |

The full run also renders about 30 fixed scenes and compares them with a saved baseline (`~/.cache/gf-golden`,
made on the first run). Changed scenes are listed for review with side-by-side diffs in `/tmp/gf-test/golden_diff`;
they don't fail the run. When the changes are intended: `python3 tools/test/run.py --accept-golden`.

## Writing a test

Use `h.py`: `page(browser, run, det=True)` opens the game with a deterministic clock (`window.__step(frames, ms)`
advances it), `late(pg)` loads a late-game save, `ev(pg, js)` evaluates in the page, and `run.find(severity, message)`
records a finding. The game exposes its internals on `window.__gf` (`G`, `St`, `V`, `UI`, `App`, `O`, `BODIES`) in the
test build. Add the test to `TESTS` in `run.py` with its arguments, a timeout and a pass check on its output.

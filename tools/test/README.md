# Grim Frontier test suite

Bots that play the game in a headless browser and try to break it.

```
python3 tools/test/run.py           # only what's relevant to the changes since the last release (the everyday run)
python3 tools/test/run.py --dry     # show what that would run, and why
python3 tools/test/run.py quick     # the fast subset (about 6 minutes)
python3 tools/test/run.py full      # everything, including the long-session bot (before big releases, or weekly; ~50 min)
python3 tools/test/run.py multi-1 missions   # just the named tests
```

### Which tests run for a change

With no test named, `run.py` looks at `git diff` against the last release commit (or `--changed <ref>`) and picks:

| what changed | tests |
|---|---|
| docs, `.gitignore`, saved test data | nothing |
| `sw.js`, icons, or only the VERSION line in `js/data.js` | load |
| art: `dev/designs/`, `dev/kit.js`, `js/art*.js` | load, perf, golden images |
| `js/render.js` | load, perf, names, golden images |
| UI: `js/ui.js`, `style.css`, `index.html` | load, robust, buttons, chaos, golden images |
| flight and time: `js/main.js`, `vessel.js`, `orbit.js` | load, missions, multi-1, warp-leo, offline, names |
| saves: `js/state.js` | load, oldsaves, saves, offline |
| balance: the rest of `js/data.js`, `dev/tests/playtime.js` | load, missions, oldsaves, playthrough |
| a bot's own file | that bot |
| anything else | the quick set |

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
| oldsaves | loads 32 saves made by past releases (`saves/`, early, mid and late game with flights in the air) | nothing lost, every view opens, a minute of play stays finite, saves and reloads |
| playthrough | the playtime simulator plays casual, regular and hooked players from a fresh start to Exodus (seconds) | all launch the Ark, no stall over 3-4 game days, pacing within 25% of `playthrough_base.json` |
| perf | times frames with the CPU slowed 4x: base, station, colony, Ark, map, launch (runs alone) | no scene over 25% slower than this machine's baseline (`~/.cache/gf-perf.json`) |
| film | (everyday: 6 representative scenarios, ~15 min; `film-all` in `full`: 16 scenarios, ~50 min, including three with 4 to 6 flights at once and a seeded player hopping between them) flies missions and looks around the Ark, station and a colony while doing what players do: flipping close/map mid-transition, spamming the time arrows, switching craft through the fleet list, leaving for another tab, turning the phone sideways, pinch zoom (~10 min, runs alone) | no dark frames, sudden jumps, or zoom/turn leaps in one frame; and the sheets get looked at (below) |
| longsession | 150 rounds of switching views, warping and launching, heap measured after GC (`full` only) | heap, DOM nodes, canvases and listeners don't keep growing |
| explore | works through the player's saves: every Fleet entry, every camera button, zoomed all the way in and out (runs alone) | what was tapped is on screen; no specks, no boxes in the sky |
| steady | follows every craft and freighter on the map and close up at 1x, 100x, 10,000x, 100,000x (from player reports: a view circling, spinning, zooming out by itself) | nothing serious: no spinning, circling, constant cuts or switching to another craft; LOST / JUMPS / ZOOM are listed to look at |
| flicker | films 14 frames in a row in each kind of view (from reports: city lights flickering, a freighter "four times") | no name drawn in two places or hopping about; views with lots of flickering pixels are listed with heat maps to look at |
| night | every station, orbital base, a satellite and the Ark close up in sun and in shadow (from reports: parts left bright at night) | no big patch of pale hull left at night |
| layout | opens every panel and page in the player's saves (each building, the Launch Complex, each craft, Launch, Research, Missions, the menu) on a phone-sized screen (from reports: "UI cut off", a list that wouldn't scroll) | nothing sticking out or cut off, no text over text, nothing that can't be scrolled to |
| arkbot | the Ark endgame: draws the Ark at every build stage, stockpile level and tender phase (close and far) and the station's tenders; hauls the departure load by hand through the Haul buttons; Keep hauling through a night away, then launches the Exodus; empty and part loads, a dock undocked mid-run, a reload with tenders out, an old save | no errors, no drawing falls back to old art, loads arrive whole at half the run, buttons lock with every tender out, the Exodus launches |

After each release, add its saves to the corpus: `python3 tools/test/make_saves.py current` (it can also rebuild
saves for old releases: `make_saves.py v0.15.40`). After an intended speed or balance change, take the new numbers as
the baseline with `run.py --accept-perf` or `playthrough.py --accept`. The perf and leak bots have self-checks:
`THROTTLE=6 perf.py` should flag slower scenes and `LEAKTEST=1 longsession.py 40` should flag a leak.

Art and UI changes (and `full`) also render about 30 fixed scenes and compares them with a saved baseline (`~/.cache/gf-golden`,
made on the first run). Changed scenes are listed for review with side-by-side diffs in `/tmp/gf-test/golden_diff`;
they don't fail the run. When the changes are intended: `python3 tools/test/run.py --accept-golden`.

## Writing a test

Use `h.py`: `page(browser, run, det=True)` opens the game with a deterministic clock (`window.__step(frames, ms)`
advances it), `late(pg)` loads a late-game save, `ev(pg, js)` evaluates in the page, and `run.find(severity, message)`
records a finding. The game exposes its internals on `window.__gf` (`G`, `St`, `V`, `UI`, `App`, `O`, `BODIES`) in the
test build. Add the test to `TESTS` in `run.py` with its arguments, a timeout and a pass check on its output.

## Visual review (film)

`filmstrip.py` writes, per scenario, to `/tmp/gf-test/film/`:
- `<scenario>.jpg`: contact sheets, one row per moment (an event, an action, an anomaly), every frame around it.
  Red outline: anomaly; blue: a player action; yellow: an event.
- `<scenario>_keys.jpg`: full-screen key frames (HUD included) at each moment and 10 frames later.
- `<scenario>/NNNNNN.jpg`: each key frame full size, for a close look.

The numbers catch dark frames and jumps. Everything else needs eyes, against this checklist:
1. Anything popping, jumping or vanishing between neighbouring frames (sizes, positions, labels)
2. Flashes of black or a long dim fade
3. Text on top of text or markers (craft names, AP/PE readouts, planet names, the impact mark, toasts and cards)
4. A craft drawn too big or too small for the scene around it, or cut off by the screen edge or the top bar
5. The view not matching what the player asked for (a tap undone a frame later, the wrong craft framed)
6. The panel, top pill and HUD saying the same thing as the picture (names, the view button, time speed)
7. Odd messages (wording that doesn't fit the moment)

`CAMLOG=1 filmstrip.py <scenario>` also logs every change of camera mode with the code that made it.

Each scenario also writes `<scenario>_events.json` (every event, action and anomaly by frame; anomalies carry the
watched craft's position and its colony's) and `<scenario>_rows.json` (which frames each sheet row holds). A "jump in
the picture" anomaly says what changed that frame (clock, zoom, camera position, turn, offset, canvas size, or "the
scene itself"), and the game's own warnings land as anomalies at their frame. The view moving to another craft with no
tap behind it is an anomaly too (a background flight taking the view away).

## Player reports (report.py)

The flag button in the game (top bar, next to the menu) makes a report: a screenshot, the player's note (Bug or Idea), the last ~220 log lines (taps, tabs, toasts, mission events, console errors), what the game was doing (tab, camera, watched craft, flights in the air, warp), six small stills from the last 12 s, device info and the whole save. **Send** opens the phone's share sheet with `gf-report-YYYYMMDD-HHMMSS.png` + `.json`. Mike saves them to the Drive folder **Grim Frontier Reports**. Reports also stay on the phone under Menu > Reports until deleted. Menu > "Report button" hides the flag.

To review: search Drive for `title contains 'gf-report'`, download the .txt (JSON inside) and .png into one folder, then

    python3 tools/test/report.py /path/gf-report-....txt [--secs 6]

which writes /tmp/gf-test/reports/<id>/summary.txt (note, situation, log tail), sheet.jpg (screenshot + stills) and replay_N.png. The replay loads the save into the sandbox, puts the camera and watched craft back as they were, and runs on from that moment, so you can watch the bug happen again and test a fix the same way.

## Bots from player reports (steady.py, flicker.py, night.py, layout.py)

Each grew out of a class of bug the player kept finding by hand. They play from the same saves as the explorer (the
newest player saves and the late preset) and take `--url` to test another copy (an older release served elsewhere:
`git worktree add /tmp/old <ref>` and serve it on another port). Each was checked against the release before the fix
it stands for: steady flags the freighter circling of v0.15.67 (11 to 36 turns in 2.5 s), flicker its label hopping
and ~27,000 flickering pixels, night its unshaded radiators (44% of the daytime pale hull still showing).
* `steady.py [save] [--v]`: per craft, reloads the save so following the others at 100,000x hasn't moved the game on.
  Output `/tmp/gf-test/steady/` (a sheet of the flagged moments) and `steady.json`.
* `flicker.py [save] [--limit PX]`: undoes the camera's pan before counting, so a dashed line or text sliding past
  doesn't count; only pixels flipping 3+ times in 14 frames do. Output: frame | heat map, and an enlarged strip of the
  hottest spot (`*_zoom.jpg`).
* `night.py [save] [--all]`: pale, colourless pixels around the craft at night against in the sun. `--all` saves the
  day | night | marked sheets for every craft, not only flagged ones.
* `layout.py [save]`: the problems are outlined in magenta on a screenshot of the panel (`/tmp/gf-test/layout/`).
  Text overlap is checked line by line, and a badge laid over things by its whole pill; content scrolling under a
  sticky bar doesn't count. (It found the "on the way" badge running into "Rubra surface" on the Launch page.)
* `playthrough.py` also checks launch prices (no big rocket costing only seconds of the metal income of the time) and
  that freighters don't fly constantly with part loads.

When a new kind of report comes in, ask whether one of these (or a new one) could have caught it, and extend it.

## The explorer (explore.py)

The other bots play forward and catch broken frames. The explorer checks that what is on screen is *right*, working methodically through a real, grown-up game: the player's own saves (`saves/player_*.json`, taken from in-game reports) and the newest late-game preset.

* Every entry in Fleet (Overview, then All) is tapped in turn. The view must show what was tapped (its name in the header or the panel), with the craft on screen. **BAD** if not.
* Then each camera button (MAP/CLOSE, focus, solar system) is pressed in turn. The view must not switch to a different craft by itself. **BAD** if it does.
* Then the close view and the map are zoomed all the way out and all the way in. **LOOK** if a station or surface colony is a speck (under 20 px) at the far limit, or a zoomed-out view shows a long, clean vertical step in the sky (a box drawn with ends).
* Any console error is **BAD**.

Output: `/tmp/gf-test/explore/<save>_N.jpg` contact sheets (one labelled frame per step), single frames in `/tmp/gf-test/explore/<save>/NNN.png` (findings quote the frame number), and `explore.json`. Run `python3 tools/test/explore.py [save-substring] [--url ...] [--max N]`. Takes ~10 min per save.

When reviewing player reports, add the report's save as a fixture so the explorer plays that game from then on: `saves/player_<yyyymmdd>.json`, holding the report's `save` field (one per play session is plenty). Some problems only show on a phone's graphics chip (not in the test browser), so the contact sheets are worth a look as well as the findings.

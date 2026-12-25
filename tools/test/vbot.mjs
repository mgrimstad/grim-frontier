// Vesper playtime bot: plays the real Vesper economy (js/vesper/vsim.js) on the daily schedules of Sol's playtime bot.
//   node tools/test/vbot.mjs            all profiles, plus the mistake runs
//   node tools/test/vbot.mjs regular -v milestones in detail
// Pass: every player leaves Vesper, nobody gets stuck, the longest quiet stretch for the first three is under a day.
import * as S from '../../js/vesper/vsim.js';
import { play } from '../../js/vesper/vbot.js';
const args = process.argv.slice(2), only = args.filter(a => !a.startsWith('-')), verbose = args.includes('-v');
const runs = [['hooked'], ['regular'], ['casual'], ['twice'], ['once'], ['regular', { noExp: 1 }, 'no expeditions'], ['regular', { noCommons: 1 }, 'no Commons or Workshop'], ['regular', { fewHaulers: 1 }, 'few Haulers']];
let bad = 0;
for (const [p, o = {}, label = p] of runs) {
  if (only.length && !only.includes(p)) continue;
  const V = S.newGame({}, 0); V.trip.dur = 1; S.tick(V, 2, true);
  const r = play(V, p, o, 140);
  const stuck = r.days == null, quiet = ['hooked', 'regular', 'casual'].includes(p) && !o.noExp && !o.noCommons && !o.fewHaulers && r.gapDays > 1;
  if (stuck || quiet) bad++;
  const m = r.mile, k = ['fornax', 'nerea', 'halcyon', 'umbra', 'Slipway', 'open sky', 'The Frame', 'The Glass', 'Sea and Sky', 'Land and City', 'Heart and Engine', 'cord'].map(x => `${x} ${m[x] ?? '-'}`).join(' · ');
  console.log(`${label.padEnd(22)} ${stuck ? 'STUCK' : r.days + ' days'} | quiet ${r.gapDays} at day ${r.gapAt} | launches ${r.launches} | research ${r.tech} | people ${r.people}`);
  if (verbose || stuck) console.log('   ', k, '\n    things a day', (r.things || []).map(x => x || 0).join(' '));
}
console.log(`VBOT: ${bad} problems`);

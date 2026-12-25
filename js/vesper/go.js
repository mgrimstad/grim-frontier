// Leaving Sol for Vesper: a new Vesper save (the trip starts now), or a Developer jump point played by the bot.
// Sol is never opened again afterwards: there is no way back.
import * as Keys from '../keys.js';
import * as S from './vsim.js';
import { jump } from './vbot.js';
export function goVesper(point, carry, settings) {
  const now = Date.now(), V = point && point !== 'trip' ? jump(point, carry, now) : S.newGame(carry, now);
  V.dev = false; if (settings) V.settings = Object.assign(V.settings, settings);
  localStorage.setItem(Keys.VES_KEY, JSON.stringify(V, (k, v) => k[0] === '_' ? undefined : v));
  Keys.setOpen('vesper');
}

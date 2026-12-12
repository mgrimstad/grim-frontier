// Tiny synthesized sound: engine rumble + UI blips. Starts only after the first tap.
let ctx = null, noiseGain = null, noiseFilter = null;
export const audio = { enabled: true };
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  noiseFilter = ctx.createBiquadFilter(); noiseFilter.type = 'lowpass'; noiseFilter.frequency.value = 400;
  noiseGain = ctx.createGain(); noiseGain.gain.value = 0;
  src.connect(noiseFilter).connect(noiseGain).connect(ctx.destination); src.start();
}
export function engine(level, air) {
  if (!ctx || !noiseGain) return;
  const g = audio.enabled ? Math.min(0.5, level * (0.15 + 0.35 * air)) : 0;
  noiseGain.gain.setTargetAtTime(g, ctx.currentTime, 0.08);
  noiseFilter.frequency.setTargetAtTime(200 + 600 * air * level, ctx.currentTime, 0.1);
}
function tone(f, dur, type = 'sine', vol = 0.1, slide = 0, delay = 0) {
  if (!ctx || !audio.enabled) return;
  const t0 = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
export const sfx = {
  click: () => tone(720, 0.04, 'sine', 0.05),
  stage: () => { tone(160, 0.25, 'square', 0.08, -100); tone(90, 0.3, 'sawtooth', 0.05, -40, 0.03); },
  deploy: () => { tone(500, 0.1, 'triangle', 0.07); tone(800, 0.12, 'triangle', 0.06, 0, 0.08); },
  build: () => { tone(200, 0.15, 'square', 0.06, -60); tone(400, 0.15, 'triangle', 0.06, 0, 0.07); },
  done: () => { tone(660, 0.1, 'sine', 0.07); tone(990, 0.15, 'sine', 0.07, 0, 0.09); },
  goal: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'sine', 0.07, 0, i * 0.09)),
  no: () => tone(140, 0.15, 'sawtooth', 0.05, -40),
  boom: () => { tone(120, 0.6, 'sawtooth', 0.12, -90); tone(60, 0.8, 'square', 0.08, -30, 0.05); },
};

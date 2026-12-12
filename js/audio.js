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
  beep: () => { tone(880, 0.07, 'sine', 0.06); tone(880, 0.07, 'sine', 0.06, 0, 0.14); },
  tick: () => tone(1200, 0.03, 'sine', 0.04),
  no: () => tone(140, 0.15, 'sawtooth', 0.05, -40),
  boom: () => { tone(120, 0.6, 'sawtooth', 0.12, -90); tone(60, 0.8, 'square', 0.08, -30, 0.05); },
};

// ---------------------------------------------------------------- ambient music: slow generative pads and distant chimes
let mus = null;
const CHORDS = [[50, 57, 62, 65, 69], [46, 53, 58, 62, 65], [41, 48, 53, 57, 64], [48, 55, 60, 62, 67], [45, 52, 57, 60, 64]];
const BELLS = [74, 76, 79, 81, 84, 86, 88];
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
export function music(on) {
  if (!ctx) return;
  if (!on) { if (mus) { mus.out.gain.setTargetAtTime(0, ctx.currentTime, 1.5); clearInterval(mus.timer); const m = mus; setTimeout(() => m.out.disconnect(), 6000); mus = null; } return; }
  if (mus) return;
  const out = ctx.createGain(); out.gain.value = 0; out.gain.setTargetAtTime(0.9, ctx.currentTime, 3);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = 0.3;
  // a long feedback echo stands in for a big reverb
  const dl = ctx.createDelay(2), fb = ctx.createGain(), wet = ctx.createGain();
  dl.delayTime.value = 0.61; fb.gain.value = 0.55; wet.gain.value = 0.45;
  lp.connect(out); lp.connect(dl); dl.connect(fb).connect(dl); dl.connect(wet).connect(out);
  out.connect(ctx.destination);
  mus = { out, lp, i: 0, next: ctx.currentTime + 0.5, timer: 0 };
  const pad = (f, t0, dur, vol) => {
    for (const det of [-4, 4]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = det < 0 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = det;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + dur * 0.35); g.gain.linearRampToValueAtTime(0, t0 + dur);
      o.connect(g).connect(lp); o.start(t0); o.stop(t0 + dur + 0.1);
    }
  };
  const bell = (f, t0) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.018, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 4);
    o.connect(g).connect(lp); o.start(t0); o.stop(t0 + 4.2);
  };
  const step = () => {
    if (!mus || !audio.enabled) return;
    while (mus.next < ctx.currentTime + 1) {
      const t0 = mus.next, ch = CHORDS[mus.i % CHORDS.length], dur = 14;
      ch.forEach((m, k) => pad(hz(m - 12 * (k === 0 ? 1 : 0)), t0 + k * 0.4, dur, k === 0 ? 0.03 : 0.014));
      for (let j = 0; j < 3; j++) if (Math.random() < 0.6) bell(hz(BELLS[(Math.random() * BELLS.length) | 0]), t0 + 2 + Math.random() * 9);
      mus.i += Math.random() < 0.8 ? 1 : 2;
      mus.next += 11;
    }
  };
  step(); mus.timer = setInterval(step, 1000);
}

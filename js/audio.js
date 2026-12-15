// Tiny synthesized sound: engine rumble + UI blips. Starts only after the first tap.
let ctx = null, noiseGain = null, noiseFilter = null, noiseBuf = null, subOsc = null, subGain = null;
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
  noiseBuf = buf;
  // a sub-bass layer under the roar gives a big engine its weight
  subOsc = ctx.createOscillator(); subOsc.type = 'sine'; subOsc.frequency.value = 42;
  subGain = ctx.createGain(); subGain.gain.value = 0; subOsc.connect(subGain).connect(ctx.destination); subOsc.start();
}
// a one-shot burst of filtered noise (hiss, thud, clank)
function noise(dur, freq, q = 1, vol = 0.1, type = 'bandpass', delay = 0, attack = 0.005) {
  if (!ctx || !audio.enabled || !noiseBuf) return;
  const t0 = ctx.currentTime + delay, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(ctx.destination); src.start(t0, Math.random() * 1.5); src.stop(t0 + dur + 0.05);
}
export function engine(level, air) {
  if (!ctx || !noiseGain) return;
  const g = audio.enabled ? Math.min(0.5, level * (0.15 + 0.35 * air)) : 0;
  noiseGain.gain.setTargetAtTime(g, ctx.currentTime, 0.08);
  noiseFilter.frequency.setTargetAtTime(200 + 600 * air * level, ctx.currentTime, 0.1);
  if (subGain) subGain.gain.setTargetAtTime(audio.enabled ? Math.min(0.22, level * 0.25 * (0.3 + 0.7 * air)) : 0, ctx.currentTime, 0.12);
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
  // a crash: a sharp crack, a deep sine thump falling away, a long low rumble and a scatter of debris crackle
  // (no sawtooth or square waves: those read as a buzzer, not an explosion)
  boom: () => { noise(0.18, 3000, 0.5, 0.16, 'lowpass', 0, 0.002); tone(95, 0.9, 'sine', 0.32, -60);
    noise(2.4, 220, 0.6, 0.3, 'lowpass', 0.02, 0.03); noise(1.4, 700, 0.5, 0.08, 'lowpass', 0.05, 0.02);
    for (let i = 0; i < 7; i++) noise(0.06 + Math.random() * 0.08, 1500 + Math.random() * 2500, 1.5, 0.03 + Math.random() * 0.03, 'bandpass', 0.15 + Math.random() * 1.1, 0.002); },
  count: () => tone(1000, 0.06, 'sine', 0.05),
  ignition: () => { noise(2.2, 120, 0.6, 0.18, 'lowpass', 0, 0.6); tone(55, 2.2, 'sine', 0.12, 20); },
  // stage separation: a muffled pyro thump with a short low-passed burst, a faint metallic ring from the interstage,
  // then the soft hiss of the pushers (no buzzy square wave)
  sep: () => { tone(72, 0.22, 'sine', 0.2, -34); noise(0.14, 260, 0.7, 0.13, 'lowpass', 0, 0.003);
    tone(523, 0.28, 'sine', 0.018, -20, 0.015); tone(1312, 0.18, 'sine', 0.009, -60, 0.015);
    noise(0.55, 2400, 0.6, 0.022, 'bandpass', 0.06, 0.06); },
  rcs: () => noise(0.18, 3800, 1.2, 0.035, 'bandpass', 0, 0.01),
  touchdown: () => { noise(0.4, 140, 0.8, 0.2, 'lowpass'); tone(70, 0.3, 'sine', 0.08, -20); },
  dock: () => { noise(0.12, 1600, 2, 0.12, 'bandpass'); tone(240, 0.12, 'square', 0.05, -80, 0.02); noise(0.6, 2600, 0.8, 0.04, 'bandpass', 0.15, 0.05); },
  arrive: () => [784, 988, 1175].forEach((f, i) => tone(f, 0.22, 'triangle', 0.05, 0, i * 0.08)),
  gate: () => { tone(660, 0.09, 'sine', 0.06); tone(880, 0.14, 'sine', 0.06, 0, 0.11); },
  section: () => { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.45, 'triangle', 0.06, 0, i * 0.12)); tone(98, 1.6, 'sine', 0.08, 0, 0.1); },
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

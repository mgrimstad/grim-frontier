// Tiny synthesized sound: engine rumble + UI blips. Starts only after the first tap.
let ctx = null, noiseGain = null, noiseFilter = null, noiseBuf = null, subOsc = null, subGain = null;
export const audio = { enabled: true };
// the sound engine stops altogether while the app is out of sight (its loops kept the phone's audio thread running in
// the background even at zero volume), and starts again on return
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  try { if (document.hidden) ctx.suspend(); else if (ctx.state === 'suspended') ctx.resume(); } catch (e) { /* no audio */ }
});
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
// rain: a soft hiss of drops (filtered white noise, a little different in each ear) and a quieter, lower patter under
// it, faded in and out with how hard it is raining. Subtle: it sits well under everything else
let rainG = null;
export function rain(level, tc = 0.8) {
  if (!ctx) return;
  if (!rainG) {
    if (!level) return;
    rainG = ctx.createGain(); rainG.gain.value = 0; rainG.connect(ctx.destination);
    const len = ctx.sampleRate * 3, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); let b = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = 0.97 * b + 0.03 * w; d[i] = w * 0.7 + b * 2.2 + (Math.random() < 0.0009 ? (Math.random() - 0.5) * 3 : 0); } }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 420;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500;
    const low = ctx.createBiquadFilter(); low.type = 'bandpass'; low.frequency.value = 520; low.Q.value = 0.7; const lg = ctx.createGain(); lg.gain.value = 0.5;
    src.connect(hp).connect(lp).connect(rainG); src.connect(low).connect(lg).connect(rainG); src.start();
  }
  rainG.gain.setTargetAtTime(audio.enabled ? Math.min(1, level) * 0.035 : 0, ctx.currentTime, tc);
}
function tone(f, dur, type = 'sine', vol = 0.1, slide = 0, delay = 0) {
  if (!ctx || !audio.enabled) return;
  const t0 = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
// ---- one-shot effects bus: a dry path plus a short generated room/space reverb, so hits have a tail instead of
// stopping dead; white noise for cracks and hiss (the brown buffer above is for rumble)
let fx = null, whiteBuf = null;
function bus() {
  if (fx && fx.ctx === ctx) return fx.in;
  const inp = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain(), cv = ctx.createConvolver();
  const n = Math.floor(ctx.sampleRate * 1.8), ir = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate; d[i] = (Math.random() * 2 - 1) * Math.exp(-t * 3.2) * (t < 0.01 ? t / 0.01 : 1); } }
  cv.buffer = ir; dry.gain.value = 0.85; wet.gain.value = 0.32;
  inp.connect(dry).connect(ctx.destination); inp.connect(cv).connect(wet).connect(ctx.destination);
  const len = ctx.sampleRate * 2; whiteBuf = ctx.createBuffer(1, len, ctx.sampleRate); const w = whiteBuf.getChannelData(0); for (let i = 0; i < len; i++) w[i] = Math.random() * 2 - 1;
  fx = { ctx, in: inp }; return inp;
}
// soft clipping for weight on low hits
let clipCurve = null;
function clipper() { const ws = ctx.createWaveShaper(); if (!clipCurve) { clipCurve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; clipCurve[i] = Math.tanh(x * 2.2) / Math.tanh(2.2); } } ws.curve = clipCurve; return ws; }
// filtered noise whose filter sweeps from f0 to f1 (a burst that closes down, a hiss that fades out)
function sweep(dur, f0, f1, vol, type = 'lowpass', delay = 0, attack = 0.004, q = 0.7, white = true) {
  if (!ctx || !audio.enabled) return;
  const out = bus(), t0 = ctx.currentTime + delay, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = white ? whiteBuf : noiseBuf; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(out); src.start(t0, Math.random() * 1.2); src.stop(t0 + dur + 0.05);
}
// a pitched thump falling in pitch, through a soft clipper
function thump(f0, f1, dur, vol, delay = 0) {
  if (!ctx || !audio.enabled) return;
  const out = bus(), t0 = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain(), c = clipper();
  o.type = 'sine'; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur * 0.7);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(c).connect(g).connect(out); o.start(t0); o.stop(t0 + dur + 0.05);
}
// struck metal: inharmonic partials, the high ones dying first
function ring(base, dur, vol, delay = 0, ratios = [1, 2.32, 4.25, 6.63, 9.38]) {
  if (!ctx || !audio.enabled) return;
  const out = bus(), t0 = ctx.currentTime + delay;
  ratios.forEach((r, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), d = dur / (1 + i * 0.7);
    o.type = 'sine'; o.frequency.value = base * r * (1 + (Math.random() - 0.5) * 0.004);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol / (1 + i * 0.6), t0 + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g).connect(out); o.start(t0); o.stop(t0 + d + 0.05);
  });
}
// render one effect offline (for listening to it outside the game: dev tools)
export async function renderSfx(name, secs = 3) {
  const sr = 44100, off = new OfflineAudioContext(2, sr * secs, sr), save = { ctx, noiseBuf, fx, whiteBuf, en: audio.enabled };
  ctx = off; fx = null; audio.enabled = true;
  const len = sr * 2, buf = off.createBuffer(1, len, sr), d = buf.getChannelData(0); let last = 0;
  for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
  noiseBuf = buf;
  try { sfx[name](); } finally { ctx = save.ctx; noiseBuf = save.noiseBuf; fx = save.fx; whiteBuf = save.whiteBuf; audio.enabled = save.en; }
  return off.startRendering();
}
export const sfx = {
  click: () => tone(720, 0.04, 'sine', 0.05),
  stage: () => sfx.sep(),
  deploy: () => { tone(500, 0.1, 'triangle', 0.07); tone(800, 0.12, 'triangle', 0.06, 0, 0.08); },
  // build / upgrade: a solid clank of something set in place, then a bright rising chime (a major sixth up), warm
  // and positive, with a little shimmer on top
  build: () => { thump(110, 60, 0.16, 0.2); ring(300, 0.4, 0.022, 0.002);
    for (const [f, d] of [[392, 0.05], [659.3, 0.13]]) { tone(f, 0.6, 'sine', 0.065, 0, d); tone(f / 2, 0.5, 'sine', 0.03, 0, d); tone(f * 2, 0.25, 'triangle', 0.008, 0, d); }
    sweep(0.35, 7000, 4000, 0.012, 'bandpass', 0.12, 0.02, 1.5); },
  done: () => { tone(660, 0.1, 'sine', 0.07); tone(990, 0.15, 'sine', 0.07, 0, 0.09); },
  goal: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'sine', 0.07, 0, i * 0.09)),
  beep: () => { tone(880, 0.07, 'sine', 0.06); tone(880, 0.07, 'sine', 0.06, 0, 0.14); },
  tick: () => tone(1200, 0.03, 'sine', 0.04),
  no: () => { tone(220, 0.09, 'triangle', 0.05, -30); tone(165, 0.14, 'triangle', 0.05, -20, 0.08); },
  // a crash, built the way film explosions are: a fast transient crack on the moment of impact, then the low body that
  // carries size (a clipped sub thump around 40-90 Hz), the fireball's roar closing down from bright to dull, a short
  // flame whoosh, two soft echoes off the hills, and debris coming down at a slowing pace with fire crackling under it.
  // Size comes from the layers, not loudness: the peak stays modest
  boom: () => {
    sweep(0.045, 9000, 2500, 0.11, 'highpass', 0, 0.001); sweep(0.08, 3000, 900, 0.09, 'lowpass', 0.004, 0.002, 0.7);     // crack
    thump(92, 36, 0.9, 0.26, 0.006); thump(46, 30, 1.8, 0.12, 0.02);                                                          // body
    sweep(1.9, 1800, 150, 0.14, 'lowpass', 0.02, 0.04, 0.5);                                                                    // fireball
    sweep(2.9, 170, 42, 0.18, 'lowpass', 0.08, 0.15, 0.6, false);                                                              // rolling rumble
    sweep(0.75, 520, 1500, 0.045, 'bandpass', 0.05, 0.12, 0.8);                                                                 // flame whoosh
    thump(70, 34, 0.6, 0.07, 0.34); thump(64, 32, 0.7, 0.04, 0.78);                                                          // echoes
    let d = 0.25;
    for (let i = 0; i < 12; i++) {                                                                                             // debris
      d += 0.06 + i * 0.03 + Math.random() * 0.08; const v = 0.035 * Math.pow(0.86, i);
      if (Math.random() < 0.45) ring(380 + Math.random() * 900, 0.18 + Math.random() * 0.2, v * 0.45, d, [1, 2.7, 5.1]);
      else sweep(0.03 + Math.random() * 0.05, 2600 + Math.random() * 2400, 700, v, 'bandpass', d, 0.001, 1.4);
      if (i === 3 || i === 7) thump(130, 70, 0.18, 0.09 * Math.pow(0.8, i / 3), d + 0.02);                                   // heavier pieces landing
    }
    for (let i = 0; i < 16; i++) sweep(0.012, 6000, 3000, 0.012 + Math.random() * 0.012, 'highpass', 0.5 + Math.random() * 2.4, 0.001);   // crackle
  },
  count: () => tone(1000, 0.06, 'sine', 0.05),
  ignition: () => { noise(2.2, 120, 0.6, 0.18, 'lowpass', 0, 0.6); tone(55, 2.2, 'sine', 0.12, 20); },
  // stage separation, as heard through the structure: the pyro nuts fire as a tight double "tock" with a muffled crack,
  // the joint lets go with a deep clunk and the interstage rings like a struck drum of metal, then a burst of venting
  // gas from the pushers hisses away while the latches rattle loose
  sep: () => {
    sweep(0.014, 3200, 2200, 0.15, 'bandpass', 0, 0.0008, 1.6); sweep(0.014, 2900, 2000, 0.12, 'bandpass', 0.028, 0.0008, 1.6);
    sweep(0.07, 1400, 350, 0.1, 'lowpass', 0.004, 0.002, 0.7);
    thump(150, 62, 0.26, 0.24, 0.035); thump(58, 40, 0.5, 0.08, 0.04);
    ring(176, 0.9, 0.045, 0.04, [1, 1.59, 2.14, 2.92, 3.6, 4.53]); ring(612, 0.22, 0.02, 0.045, [1, 1.73, 2.6]);
    sweep(0.8, 4200, 1600, 0.055, 'bandpass', 0.07, 0.025, 0.9); sweep(0.5, 8000, 5000, 0.018, 'highpass', 0.08, 0.02);
    for (let i = 0; i < 4; i++) sweep(0.018, 3800, 2200, 0.028 * (1 - i * 0.18), 'bandpass', 0.18 + i * 0.05 + Math.random() * 0.02, 0.001, 2);
  },
  fairing: () => { for (let i = 0; i < 4; i++) sweep(0.04, 6000, 2000, 0.09, 'lowpass', i * 0.05, 0.001); thump(140, 60, 0.25, 0.18); ring(150, 1.1, 0.018, 0.05, [1, 1.53, 2.71, 3.9]); sweep(1.2, 3500, 1200, 0.025, 'bandpass', 0.15, 0.2, 0.7); },
  rcs: () => noise(0.18, 3800, 1.2, 0.035, 'bandpass', 0, 0.01),
  touchdown: () => { noise(0.4, 140, 0.8, 0.2, 'lowpass'); tone(70, 0.3, 'sine', 0.08, -20); },
  // docking: the capture latches clunk home, the ring rings briefly, then the seal's hiss
  dock: () => { thump(160, 70, 0.22, 0.25); sweep(0.04, 5000, 1500, 0.12, 'lowpass', 0, 0.001); ring(240, 0.6, 0.025, 0.005);
    thump(150, 70, 0.18, 0.16, 0.22); sweep(0.03, 5000, 1500, 0.08, 'lowpass', 0.22, 0.001); sweep(0.8, 4000, 1800, 0.03, 'bandpass', 0.35, 0.08); },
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

// ---------------------------------------------------------------- Vesper: a sound for each place, crossfaded
// solace: soft piano and wind on glass (birds once the sky is open); fornax: low rumble and ringing glass; nerea: slow
// swell, wind and creaking steel; halcyon: thin air, cables, far thunder; umbra: wind, near silence, cracking ice;
// perpetua: all five together, quieter; trip: the Ark's hum
const PLACES = {
  solace: { bed: [['bandpass', 900, 6, 0.012, 0.07]], ev: ['piano', 'piano', 'glasswind'], every: 2.6 },
  birds: { bed: [['bandpass', 700, 4, 0.008, 0.05]], ev: ['piano', 'bird', 'bird', 'piano'], every: 2.2 },
  fornax: { bed: [['lowpass', 110, 0.7, 0.08, 0.02], ['bandpass', 300, 2, 0.01, 0.05]], ev: ['ring', 'rumble'], every: 3.5 },
  nerea: { bed: [['lowpass', 380, 0.5, 0.05, 0.1], ['bandpass', 1200, 3, 0.008, 0.08]], ev: ['creak', 'swell'], every: 3 },
  halcyon: { bed: [['highpass', 2600, 0.5, 0.006, 0.04]], ev: ['cable', 'thunder', 'cable'], every: 3.2 },
  umbra: { bed: [['bandpass', 520, 3, 0.02, 0.12]], ev: ['ice', null, null], every: 4 },
  perpetua: { bed: [['lowpass', 140, 0.6, 0.03, 0.03], ['bandpass', 800, 4, 0.006, 0.06]], ev: ['piano', 'ring', 'creak', 'cable', 'ice', 'bird'], every: 2.4 },
  trip: { bed: [['lowpass', 90, 0.6, 0.05, 0.01]], ev: [null], every: 6 },
};
let plc = null;
export function place(name) {
  if (!ctx) return false;
  if (plc && plc.name === name) return;
  if (plc) { const p = plc; p.out.gain.setTargetAtTime(0, ctx.currentTime, 1.2); clearInterval(p.timer); setTimeout(() => { try { p.out.disconnect(); p.srcs.forEach(s => s.stop()); } catch (e) {} }, 5000); plc = null; }
  const P = PLACES[name]; if (!P || !noiseBuf) return;
  const out = ctx.createGain(); out.gain.value = 0; out.gain.setTargetAtTime(audio.enabled ? 1 : 0, ctx.currentTime, 2); out.connect(ctx.destination);
  const srcs = [];
  for (const [type, f, q, vol, lfo] of P.bed) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); g.gain.value = vol; const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = lfo; lg.gain.value = vol * 0.8; l.connect(lg).connect(g.gain); l.start();
    s.connect(fl).connect(g).connect(out); s.start(0, Math.random() * 1.5); srcs.push(s, l);
  }
  const ping = (f, t0, dur, vol, type = 'sine') => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(g).connect(out); o.start(t0); o.stop(t0 + dur + 0.05); };
  const burst = (dur, f, q, vol, type = 'bandpass', at = 0.01) => { const t0 = ctx.currentTime, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + at); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); s.connect(fl).connect(g).connect(out); s.start(t0, Math.random()); s.stop(t0 + dur + 0.1); };
  const PIANO = [57, 60, 62, 64, 67, 69, 72, 74];
  const EV = {
    piano: () => { const t = ctx.currentTime; for (let i = 0; i < 1 + (Math.random() * 3 | 0); i++) { const f = hz(PIANO[Math.random() * PIANO.length | 0]); ping(f, t + i * 0.45, 3.5, 0.025, 'triangle'); ping(f * 2, t + i * 0.45, 1.2, 0.006); } },
    glasswind: () => burst(3.5, 2400 + Math.random() * 800, 18, 0.01, 'bandpass', 1.2),
    bird: () => { const t = ctx.currentTime; for (let i = 0; i < 3; i++) { const o = ctx.createOscillator(), g = ctx.createGain(), t0 = t + i * 0.12; o.frequency.setValueAtTime(2800 + Math.random() * 900, t0); o.frequency.exponentialRampToValueAtTime(1900 + Math.random() * 500, t0 + 0.09); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.012, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.1); o.connect(g).connect(out); o.start(t0); o.stop(t0 + 0.12); } },
    ring: () => { const f = 1800 + Math.random() * 1600; ping(f, ctx.currentTime, 4, 0.01); ping(f * 1.5, ctx.currentTime, 2.5, 0.004); },
    rumble: () => burst(4, 70, 0.8, 0.06, 'lowpass', 1),
    creak: () => burst(0.9, 160 + Math.random() * 120, 14, 0.03, 'bandpass', 0.2),
    swell: () => burst(6, 300, 0.6, 0.05, 'lowpass', 2.5),
    cable: () => { const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime, f = 150 + Math.random() * 90; o.frequency.setValueAtTime(f, t0); o.frequency.linearRampToValueAtTime(f * 1.04, t0 + 2); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.008, t0 + 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 3); o.connect(g).connect(out); o.start(t0); o.stop(t0 + 3.1); },
    thunder: () => burst(5, 90, 0.7, 0.05, 'lowpass', 0.6),
    ice: () => burst(0.12, 3200, 3, 0.04, 'highpass', 0.002),
  };
  plc = { name, out, srcs, timer: setInterval(() => { if (!audio.enabled || !plc || Math.random() > 0.7) return; const e = P.ev[Math.random() * P.ev.length | 0]; if (e) EV[e](); }, P.every * 1000) };
}
export function placeVolume(on) { if (plc && ctx) plc.out.gain.setTargetAtTime(on && audio.enabled ? 1 : 0, ctx.currentTime, 0.8); }

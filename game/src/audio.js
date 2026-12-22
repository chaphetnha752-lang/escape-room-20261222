// audio.js — every sound is synthesised with WebAudio; no audio files ship.
// Clicks have weight: wood knocks, metal clinks, a bell for the ninth hour,
// water draining, a generator hum that stays under the room once power is on.

let ctx = null, hum = null;

export function ensureAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}
function noise(dur, gain = 0.08, freq = 900, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  click(state)   { if (!state.muted) { tone(660, 0.06, "triangle", 0.06); noise(0.03, 0.03, 2400); } },
  wood(state)    { if (!state.muted) { tone(140, 0.14, "sine", 0.16, 80); noise(0.08, 0.06, 500); } },
  pickup(state)  { if (!state.muted) { tone(880, 0.1, "triangle", 0.1); tone(1320, 0.14, "triangle", 0.09, null, 0.07); } },
  clink(state)   { if (!state.muted) { tone(2100, 0.18, "sine", 0.07); tone(2900, 0.12, "sine", 0.05, null, 0.03); } },
  unlock(state)  { if (!state.muted) { noise(0.05, 0.1, 1800); tone(520, 0.12, "square", 0.05, 780, 0.06); tone(1040, 0.22, "triangle", 0.1, null, 0.16); } },
  denied(state)  { if (!state.muted) { tone(180, 0.16, "square", 0.06, 130); tone(160, 0.18, "square", 0.06, 110, 0.14); } },
  beep(state, n) { if (!state.muted) tone(700 + n * 60, 0.08, "sine", 0.09); },
  bell(state)    { if (!state.muted) for (let i = 0; i < 3; i++) { tone(392, 1.1, "sine", 0.14, null, i * 0.45); tone(1175, 0.7, "sine", 0.05, null, i * 0.45); } },
  water(state)   { if (!state.muted) { noise(1.4, 0.12, 700); noise(1.1, 0.08, 1300, 0.25); } },
  crank(state)   { if (!state.muted) for (let i = 0; i < 5; i++) noise(0.06, 0.09, 900 + i * 160, i * 0.16); },
  chime(state)   { if (!state.muted) [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, "triangle", 0.1, null, i * 0.13)); },
  escape(state)  { if (!state.muted) [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.9, "triangle", 0.11, null, i * 0.16)); },
  startHum(state) {
    if (!ctx || hum || state.muted) return;
    hum = ctx.createOscillator();
    const g = ctx.createGain(); g.gain.value = 0.016;
    hum.type = "sawtooth"; hum.frequency.value = 55;
    hum.connect(g).connect(ctx.destination); hum.start();
  },
};

// All sound is synthesised with WebAudio: no audio files, no network.
// The crowd is filtered noise, the whistle is two detuned square waves,
// kicks and bounces are short filtered thumps. Everything is created lazily
// on the first user gesture, so the page never asks for audio before play.

let ctx = null;
let master = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = value ? 0 : 0.5;
}

export function isMuted() {
  return muted;
}

function noiseBuffer(duration) {
  const c = ensure();
  if (!c) return null;
  const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * duration), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** A short low thump: a kicked or bouncing ball. */
export function playKick(power = 0.5) {
  if (muted) return;
  const c = ensure();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150 + 60 * power, t);
  osc.frequency.exponentialRampToValueAtTime(55, t + 0.12);
  gain.gain.setValueAtTime(0.55 * (0.4 + power), t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + 0.16);
}

/** The referee's whistle: one blast, or two for full time. */
export function playWhistle(blasts = 1) {
  if (muted) return;
  const c = ensure();
  if (!c) return;
  for (let b = 0; b < blasts; b++) {
    const t = c.currentTime + b * 0.45;
    for (const detune of [0, 18]) {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'square';
      osc.frequency.value = 2350;
      osc.detune.value = detune;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.03);
      gain.gain.setValueAtTime(0.12, t + 0.28);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(gain).connect(master);
      osc.start(t);
      osc.stop(t + 0.4);
    }
  }
}

/** The crowd roars: band-passed noise swelling up, then fading. */
export function playCheer(intensity = 1) {
  if (muted) return;
  const c = ensure();
  if (!c) return;
  const buffer = noiseBuffer(2.2);
  if (!buffer) return;
  const t = c.currentTime;
  const source = c.createBufferSource();
  source.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  filter.Q.value = 0.6;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(0.5 * intensity, t + 0.25);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 2.1);
  source.connect(filter).connect(gain).connect(master);
  source.start(t);
  source.stop(t + 2.2);
}

/** A low murmur that swells while the ball is near a goal. */
export function playOoh() {
  if (muted) return;
  const c = ensure();
  if (!c) return;
  const buffer = noiseBuffer(0.9);
  if (!buffer) return;
  const t = c.currentTime;
  const source = c.createBufferSource();
  source.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 620;
  filter.Q.value = 1.2;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(0.22, t + 0.15);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
  source.connect(filter).connect(gain).connect(master);
  source.start(t);
  source.stop(t + 0.9);
}

/** A tiny UI click for menu keys. */
export function playClick() {
  if (muted) return;
  const c = ensure();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'triangle';
  osc.frequency.value = 660;
  gain.gain.setValueAtTime(0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + 0.08);
}

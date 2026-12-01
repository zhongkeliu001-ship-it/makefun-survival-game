// All sound is synthesised with WebAudio — no audio files, no network.
// The context is created lazily on the first user gesture (or the first call that
// follows one), so a silent page load stays silent.

let context = null;
let master = null;

function ensure() {
  if (context) return context;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = 0.22;
    master.connect(context.destination);
  } catch {
    return null;
  }
  return context;
}

function tone(freq, dur, type, vol, slideTo) {
  const ctx = ensure();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function noise(dur, vol, lowFreq) {
  const ctx = ensure();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  const now = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowFreq || 1200;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(now);
}

export function createAudio() {
  return {
    /** Unlock audio on a real user gesture; safe to call any time. */
    unlock() {
      ensure();
    },
    chop() { noise(0.09, 0.5, 900); tone(140, 0.08, 'square', 0.12, 70); },
    pickup() { tone(660, 0.09, 'sine', 0.25, 990); },
    eat() { tone(320, 0.07, 'triangle', 0.25, 220); setTimeout(() => tone(280, 0.07, 'triangle', 0.2, 190), 90); },
    build() { noise(0.16, 0.5, 500); tone(90, 0.18, 'sine', 0.3, 55); },
    cook() { noise(0.25, 0.3, 2400); tone(880, 0.12, 'sine', 0.12, 1320); },
    swing() { noise(0.08, 0.25, 1800); },
    hurt() { tone(220, 0.22, 'sawtooth', 0.25, 90); },
    wolfDie() { tone(300, 0.3, 'sawtooth', 0.2, 60); },
    howl() { tone(520, 0.9, 'sine', 0.14, 780); setTimeout(() => tone(780, 0.7, 'sine', 0.1, 520), 350); },
    dawn() { tone(392, 0.18, 'sine', 0.2); setTimeout(() => tone(523, 0.2, 'sine', 0.2), 160); setTimeout(() => tone(659, 0.3, 'sine', 0.2), 320); },
    rescued() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.25), i * 170));
    },
    denied() { tone(160, 0.14, 'square', 0.15, 120); },
  };
}

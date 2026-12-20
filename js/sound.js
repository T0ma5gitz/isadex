// Tiny synthesised sound kit (Web Audio). No audio files, no network.
let ctx = null, master = null, muted = false;

export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.9; }
export function isMuted() { return muted; }

export function unlock() {
  try {
    if (!ctx) {
      const AC = self.AudioContext || self.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch {}
}

function ready() { return ctx && !muted && ctx.state !== 'closed'; }

function tone({ freq = 440, type = 'sine', dur = 0.15, vol = 0.2, at = 0, slide = 0, attack = 0.006 }) {
  if (!ready()) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}

function noise({ dur = 0.1, vol = 0.3, at = 0, freq = 2000, q = 0.8, type = 'bandpass' }) {
  if (!ready()) return;
  const t = ctx.currentTime + at;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master); src.start(t);
}

export const sfx = {
  tap() { tone({ freq: 660, dur: 0.06, vol: 0.08, type: 'triangle' }); },
  shutter() {
    noise({ dur: 0.045, vol: 0.5, freq: 3500, q: 0.7 });
    noise({ dur: 0.07, vol: 0.35, freq: 1800, q: 1.2, at: 0.07 });
    tone({ freq: 140, dur: 0.05, vol: 0.12, type: 'square', at: 0.07 });
  },
  pick() { tone({ freq: 520, dur: 0.09, vol: 0.12, type: 'triangle' }); tone({ freq: 780, dur: 0.12, vol: 0.1, type: 'triangle', at: 0.07 }); },
  whoosh() { noise({ dur: 0.45, vol: 0.18, freq: 900, q: 0.6, type: 'lowpass' }); },
  slide() { noise({ dur: 0.35, vol: 0.12, freq: 2600, q: 2 }); tone({ freq: 300, dur: 0.35, vol: 0.05, slide: 300 }); },
  clunk() { tone({ freq: 120, dur: 0.18, vol: 0.28, type: 'sine', slide: -60 }); noise({ dur: 0.06, vol: 0.2, freq: 600 }); },
  clink() { tone({ freq: 1900, dur: 0.25, vol: 0.08 }); tone({ freq: 2850, dur: 0.3, vol: 0.05, at: 0.02 }); },
  plop() { tone({ freq: 380, dur: 0.16, vol: 0.2, slide: -220 }); tone({ freq: 1500, dur: 0.12, vol: 0.04, at: 0.12 }); },
  shine() { [1320, 1760, 2350].forEach((f, i) => tone({ freq: f, dur: 0.22, vol: 0.05, at: i * 0.06 })); },
  beep(i = 0) { tone({ freq: [880, 988, 1175, 1047][i % 4], dur: 0.09, vol: 0.07, type: 'sine' }); },
  hum(dur = 1.6) { tone({ freq: 110, dur, vol: 0.05, type: 'sawtooth', attack: 0.2 }); tone({ freq: 220, dur, vol: 0.03, type: 'sine', attack: 0.2, slide: 110 }); },
  tick() { tone({ freq: 1400, dur: 0.025, vol: 0.06, type: 'square' }); },
  count() { tone({ freq: 1000 + Math.random() * 400, dur: 0.03, vol: 0.035, type: 'square' }); },
  lock() { tone({ freq: 740, dur: 0.1, vol: 0.12, type: 'triangle' }); },
  stamp() { tone({ freq: 90, dur: 0.22, vol: 0.4, slide: -40 }); noise({ dur: 0.08, vol: 0.3, freq: 400 }); },
  chime() { [784, 988, 1175, 1568].forEach((f, i) => tone({ freq: f, dur: 0.4, vol: 0.09, type: 'triangle', at: i * 0.08 })); },
  fanfare() {
    const notes = [523, 659, 784, 1047, 784, 1047, 1319];
    notes.forEach((f, i) => tone({ freq: f, dur: i === notes.length - 1 ? 0.9 : 0.16, vol: 0.11, type: 'square', at: i * 0.11 }));
    notes.forEach((f, i) => tone({ freq: f / 2, dur: 0.18, vol: 0.06, type: 'triangle', at: i * 0.11 }));
    noise({ dur: 0.9, vol: 0.06, freq: 6000, q: 0.5, at: 0.66 });
  },
  delete() { tone({ freq: 400, dur: 0.18, vol: 0.1, slide: -250, type: 'triangle' }); },
};

// Tiny synthesised sound kit (Web Audio). No audio files, no network.
let ctx = null, master = null, muted = false;

export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.9; }
export function isMuted() { return muted; }
export function running() { return !!ctx && ctx.state === 'running'; }

// A swept band of noise: the "swoosh" into the app.
function sweep({ dur = 0.8, vol = 0.4, from = 250, to = 4200, peak = 0.55, at = 0 }) {
  if (!ready()) return;
  const t = ctx.currentTime + at;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.1;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur * peak);
  f.frequency.exponentialRampToValueAtTime(to * 0.45, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * peak);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master); src.start(t); src.stop(t + dur + 0.05);
}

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
  // Launch: each letter "laser-etches" in with a zip that climbs a scale, matching the CSS
  // draw delays (I s D e x, then the green a), over a soft riser that leads into the bass hit.
  launchDraw() {
    const letters = [[0.15, 523], [0.25, 587], [0.35, 659], [0.45, 784], [0.5, 880]];
    for (const [at, f] of letters) {
      sweep({ dur: 0.22, vol: 0.07, from: 1400, to: 6000, peak: 0.7, at });
      tone({ freq: f, dur: 0.2, vol: 0.06, type: 'triangle', slide: f * 0.5, at, attack: 0.01 });
    }
    sweep({ dur: 0.3, vol: 0.09, from: 1800, to: 8000, peak: 0.7, at: 0.55 });
    tone({ freq: 1047, dur: 0.45, vol: 0.06, type: 'triangle', slide: 520, at: 0.55, attack: 0.01 });
    tone({ freq: 2093, dur: 0.4, vol: 0.025, at: 0.62, attack: 0.02 });
    sweep({ dur: 0.95, vol: 0.06, from: 150, to: 1800, peak: 0.95, at: 0.12 });
    tone({ freq: 110, dur: 0.92, vol: 0.05, type: 'sawtooth', slide: 110, at: 0.12, attack: 0.5 });
  },
  // Launch: deep "dumm" as the logo lands (with harmonics so phone speakers carry it).
  launchHit() {
    tone({ freq: 62, dur: 1.7, vol: 0.55, slide: -14, attack: 0.008 });
    tone({ freq: 124, dur: 1.0, vol: 0.24, type: 'triangle', slide: -28, attack: 0.008 });
    tone({ freq: 186, dur: 0.55, vol: 0.09, attack: 0.008 });
    noise({ dur: 0.2, vol: 0.4, freq: 170, q: 0.7, type: 'lowpass' });
    tone({ freq: 1568, dur: 1.3, vol: 0.022, at: 0.03, attack: 0.05 });
    tone({ freq: 2349, dur: 1.1, vol: 0.016, at: 0.06, attack: 0.05 });
  },
  // Launch: "swwooosh" as the logo flies towards the viewer.
  launchWhoosh() {
    sweep({ dur: 0.85, vol: 0.42, from: 220, to: 4200, peak: 0.6 });
    sweep({ dur: 0.7, vol: 0.18, from: 600, to: 7000, peak: 0.65, at: 0.05 });
    tone({ freq: 160, dur: 0.6, vol: 0.06, slide: 520, attack: 0.25 });
  },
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
  chirp() { tone({ freq: 2300, dur: 0.07, vol: 0.06, slide: 900 }); tone({ freq: 2500, dur: 0.07, vol: 0.06, slide: 1000, at: 0.1 }); tone({ freq: 2100, dur: 0.12, vol: 0.05, slide: -500, at: 0.26 }); },
  creak() { tone({ freq: 150, dur: 0.45, vol: 0.05, type: 'sawtooth', slide: 90 }); noise({ dur: 0.4, vol: 0.05, freq: 500, q: 3 }); },
  coins() { [2600, 3200, 2900, 3600, 3050].forEach((f, i) => tone({ freq: f, dur: 0.14, vol: 0.045, at: i * 0.065 })); },
  page() { noise({ dur: 0.12, vol: 0.12, freq: 3200, q: 0.8 }); noise({ dur: 0.1, vol: 0.08, freq: 2400, q: 0.8, at: 0.09 }); },
  sticker(i = 0) { tone({ freq: 520 + i * 70, dur: 0.1, vol: 0.12, type: 'triangle', slide: 380 }); tone({ freq: 1560 + i * 140, dur: 0.18, vol: 0.05, at: 0.07 }); },
  rankUp() {
    [392, 523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.14, vol: 0.1, type: 'square', at: i * 0.09 }));
    [1047, 1319, 1568].forEach(f => tone({ freq: f, dur: 1, vol: 0.06, type: 'triangle', at: 0.48 }));
    noise({ dur: 1, vol: 0.05, freq: 7000, q: 0.5, at: 0.48 });
  },
  delete() { tone({ freq: 400, dur: 0.18, vol: 0.1, slide: -250, type: 'triangle' }); },
};

// All sound is synthesized with WebAudio — no audio files, no network, and
// nothing to load. The context is created on the first user gesture (browsers
// refuse audio before that) and every effect is a few oscillators or a burst
// of filtered noise.

export function makeAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let windNodes = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, filterFreq, when = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() {
      return muted;
    },
    jump() {
      tone(320, 0.16, 'square', 0.16, 0, 620);
    },
    doubleJump() {
      tone(520, 0.12, 'square', 0.14, 0, 940);
      tone(780, 0.1, 'sine', 0.12, 0.05, 1180);
    },
    corn() {
      tone(880, 0.09, 'sine', 0.2);
      tone(1320, 0.12, 'sine', 0.16, 0.06);
    },
    feather() {
      [1046, 1318, 1568, 2093].forEach((f, i) => tone(f, 0.12, 'sine', 0.12, i * 0.05));
    },
    pie() {
      [523, 659, 784].forEach((f, i) => tone(f, 0.14, 'triangle', 0.16, i * 0.07));
    },
    hit() {
      noise(0.22, 0.5, 900);
      tone(140, 0.25, 'square', 0.22, 0, 60);
    },
    gobble() {
      // Tom's signature: three low clucks, rising at the end.
      [180, 170, 165, 240].forEach((f, i) => {
        tone(f, 0.09, 'square', 0.14, i * 0.11, f * 0.8);
        noise(0.05, 0.1, 1400, i * 0.11);
      });
    },
    caught() {
      [392, 370, 349, 311].forEach((f, i) => tone(f, 0.32, 'sawtooth', 0.14, i * 0.24, f * 0.94));
    },
    escaped() {
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.22, 'triangle', 0.18, i * 0.09));
      tone(1568, 0.5, 'sine', 0.14, 0.45);
    },
    startWind() {
      if (!ctx || windNodes) return;
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i += 1) {
        last = last * 0.96 + (Math.random() * 2 - 1) * 0.04;
        data[i] = last * 3;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 420;
      filter.Q.value = 0.6;
      const g = ctx.createGain();
      g.gain.value = 0.05;
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start();
      windNodes = { src, g };
    },
  };
}

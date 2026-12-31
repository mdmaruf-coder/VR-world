// Procedural Web Audio API soundscape — zero external files required!
// Soft twilight breeze rustling tulips, delicate celesta star chimes, paper rustle.

export function createAmbientAudio() {
  let ctx = null;
  let masterGain = null;
  let enabled = false;
  let breezeGain = null;

  function ensureContext() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0;
    masterGain.connect(ctx.destination);

    // Warm filtered pink-ish noise for gentle breeze through tulips & canopy
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.01) * 0.35;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.85;

    // Slow gentle LFO modulating breeze swell
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.14;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    breezeGain = ctx.createGain();
    breezeGain.gain.value = 0.16;

    noise.connect(filter);
    filter.connect(breezeGain);
    breezeGain.connect(masterGain);
    noise.start();
  }

  function playNote(freq, delay, duration = 2.4, gainVal = 0.12) {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gainVal, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.1);
  }

  return {
    get isEnabled() {
      return enabled;
    },
    toggle() {
      ensureContext();
      if (!ctx) return false;
      if (ctx.state === 'suspended') ctx.resume();
      enabled = !enabled;
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(enabled ? 0.85 : 0.0, now, 0.25);
      if (enabled) playNote(523.25, 0.05, 1.4, 0.09);
      return enabled;
    },
    playSorryChime() {
      if (!enabled) return;
      [392.0, 493.88, 587.33, 783.99].forEach((f, i) => playNote(f, i * 0.22, 3.2, 0.08));
    },
    playNewYearChime() {
      if (!enabled) return;
      [523.25, 659.25, 783.99, 1046.5, 1174.66, 1318.5].forEach((f, i) =>
        playNote(f, i * 0.14, 3.0, 0.085)
      );
    },
    playBirdArrival() {
      if (!enabled) return;
      [880.0, 1174.66, 1318.51, 1567.98].forEach((f, i) => playNote(f, i * 0.12, 1.3, 0.055));
    },
    playPaperRustle() {
      if (!enabled || !ctx) return;
      const now = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * 0.22);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI) * 0.25;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1600;
      const g = ctx.createGain();
      g.gain.value = 0.28;
      src.connect(hp);
      hp.connect(g);
      g.connect(masterGain);
      src.start(now);
    },
  };
}

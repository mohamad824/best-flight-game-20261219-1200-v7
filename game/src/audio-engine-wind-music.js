// Procedural audio: engine hum tracking throttle, wind rush tracking
// airspeed, cannon/chime/alarm one-shots and a soft coastal chord pad.
// Everything is synthesised; M mutes. Starts on first user gesture.
export function createAudio() {
  let ctx = null, engine = null, engineGain = null, windGain = null, muted = false, chordTimer = 0;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 62;
    const engineFilter = ctx.createBiquadFilter(); engineFilter.type = 'lowpass'; engineFilter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(engineFilter).connect(engineGain).connect(ctx.destination); engine.start();
    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource(); wind.buffer = noiseBuf; wind.loop = true;
    const windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 900;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    wind.connect(windFilter).connect(windGain).connect(ctx.destination); wind.start();
  }
  function tone(freq, dur, type = 'sine', vol = 0.16, slide = 0) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  return {
    unlock: ensure,
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; if (windGain) windGain.gain.value = 0; return muted; },
    get muted() { return muted; },
    update(ac, flying, dt) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      engine.frequency.setTargetAtTime(52 + ac.throttle * 96 + ac.speed * 0.22, t, 0.08);
      engineGain.gain.setTargetAtTime(flying ? 0.028 + ac.throttle * 0.05 : 0.012, t, 0.1);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.075, ac.speed * 0.00042) : 0.008, t, 0.15);
      chordTimer -= dt;
      if (chordTimer <= 0) {
        chordTimer = 7;
        for (const f of [196, 246.9, 293.7, 392]) tone(f, 6.5, 'triangle', 0.018);
      }
    },
    ring() { tone(880, 0.28, 'sine', 0.18); tone(1318, 0.4, 'sine', 0.14); },
    splash() { tone(320, 0.5, 'square', 0.12, -240); tone(90, 0.7, 'sine', 0.22, -40); },
    hit() { tone(140, 0.22, 'sawtooth', 0.2, -70); },
    fire() { tone(720, 0.12, 'square', 0.07, -480); },
    alarm() { tone(1046, 0.16, 'square', 0.08); },
    draft() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.14), i * 95)); },
    victory() { [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.8, 'triangle', 0.16), i * 150)); },
    atc() { tone(1568, 0.07, 'sine', 0.06); },
  };
}

// Sound: a synthesized radial engine, spray hiss, swarm roar and UI chimes.
// WebAudio only, started on first input, no audio files.

export class SteppeAudio {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.noiseGain = null;
    this.swarmGain = null;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return;
    }
    const ctx = this.ctx;
    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 520;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    this.engineOsc.frequency.value = 62;
    const sub = ctx.createOscillator();
    sub.type = "square";
    sub.frequency.value = 31;
    this.engineOsc.connect(filter);
    sub.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(ctx.destination);
    this.engineOsc.start();
    sub.start();
    this.subOsc = sub;

    // Shared noise buffer for spray hiss and swarm roar.
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const makeNoise = (type, freq) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(ctx.destination);
      src.start();
      return g;
    };
    this.noiseGain = makeNoise("highpass", 2600); // spray hiss
    this.swarmGain = makeNoise("bandpass", 900);  // locust roar
  }

  update(throttle, spraying, swarmDensity) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 58 + throttle * 96;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.subOsc.frequency.setTargetAtTime(rpm / 2, t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.015 + throttle * 0.05, t, 0.1);
    this.noiseGain.gain.setTargetAtTime(spraying ? 0.028 : 0, t, 0.12);
    this.swarmGain.gain.setTargetAtTime(Math.min(0.11, swarmDensity * 0.14), t, 0.2);
  }

  chime(freq = 880, seconds = 0.16) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.07, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  stageComplete() { this.chime(784); setTimeout(() => this.chime(1046), 120); }
  warning() { this.chime(392, 0.22); }
  touchdown() { this.chime(196, 0.3); }
}

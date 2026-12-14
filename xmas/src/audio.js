/* Tiny procedural sound world — no audio files, all WebAudio. */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ambient = null;
    this.scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.75;
    this.master.connect(this.ctx.destination);
    this._startAmbient();
  }

  setMuted(muted) {
    this.muted = muted;
    if (!this.master || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(muted ? 0 : 0.75, t, 0.05);
  }

  _noiseBuffer(seconds = 1.5) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  _startAmbient() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(3);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.6;

    const gain = ctx.createGain();
    gain.gain.value = 0.0;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
    lfo.start();
    gain.gain.setTargetAtTime(0.045, ctx.currentTime, 3.5);
    this.ambient = { src, gain };
  }

  _bell(freq, when, opts = {}) {
    if (!this.ctx) return;
    const { gain = 0.16, dur = 1.5, bright = 0.55, pan = 0 } = opts;
    const ctx = this.ctx;
    const t = when;

    const panNode = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (panNode) panNode.pan.value = pan;

    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (panNode) {
      out.connect(panNode);
      panNode.connect(this.master);
    } else {
      out.connect(this.master);
    }

    const carrier = ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(freq, t);

    const mod = ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 2.01, t);
    const modGain = ctx.createGain();
    modGain.gain.setValueAtTime(freq * bright, t);
    modGain.gain.exponentialRampToValueAtTime(0.01, t + dur * 0.45);
    mod.connect(modGain);
    modGain.connect(carrier.frequency);

    const shimmer = ctx.createOscillator();
    shimmer.type = 'triangle';
    shimmer.frequency.setValueAtTime(freq * 3.004, t);
    const shimmerGain = ctx.createGain();
    shimmerGain.gain.setValueAtTime(0.0001, t);
    shimmerGain.gain.exponentialRampToValueAtTime(gain * 0.16, t + 0.008);
    shimmerGain.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.55);
    shimmer.connect(shimmerGain);
    shimmerGain.connect(out);

    carrier.connect(out);
    carrier.start(t);
    carrier.stop(t + dur + 0.05);
    mod.start(t);
    mod.stop(t + dur + 0.05);
    shimmer.start(t);
    shimmer.stop(t + dur * 0.6);
  }

  _sparkle(when, level = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.35);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.05 * level, when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.3);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.master);
    src.start(when);
    src.stop(when + 0.36);
  }

  collect(index) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.01;
    const note = this.scale[index % this.scale.length];
    const octave = 1 + Math.floor(index / this.scale.length) * 0.5;
    this._bell(note * (1 + octave * 0.5), t, { gain: 0.2, dur: 1.8, bright: 0.5, pan: Math.sin(index) * 0.35 });
    this._bell(note * 2, t + 0.02, { gain: 0.05, dur: 1.2, bright: 0.9 });
    this._sparkle(t + 0.01, 0.8);
  }

  gift() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.01;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(620, t);
    o.frequency.exponentialRampToValueAtTime(1240, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.14, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + 0.25);
    this._bell(1046.5, t + 0.03, { gain: 0.1, dur: 0.9 });
    this._sparkle(t, 0.7);
  }

  stocking() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.01;
    [880, 1174.66, 1567.98].forEach((f, i) => {
      this._bell(f, t + i * 0.07, { gain: 0.12, dur: 1.1, bright: 0.7 });
    });
    this._sparkle(t + 0.05, 0.6);
  }

  crack() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.01;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.5);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + 0.5);
    this._bell(1760, t + 0.02, { gain: 0.1, dur: 0.7, bright: 0.9 });
    this._bell(2637, t + 0.09, { gain: 0.045, dur: 0.6, bright: 1.1 });
  }

  gold() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.01;
    [1318.51, 1567.98, 2093.0].forEach((f, i) => {
      this._bell(f, t + i * 0.055, { gain: 0.11, dur: 1.4, bright: 0.8, pan: i % 2 ? 0.2 : -0.2 });
    });
    this._sparkle(t, 0.9);
  }

  maxCombo() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.01;
    [1046.5, 1318.51, 1567.98, 2093.0].forEach((f, i) => {
      this._bell(f, t + i * 0.055, { gain: 0.13, dur: 1.6, bright: 0.75, pan: i % 2 ? 0.22 : -0.22 });
    });
    this._sparkle(t, 1.4);
  }

  aurora() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.03;

    // rising shimmer
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0, 2637.0];
    notes.forEach((f, i) => {
      this._bell(f, t + i * 0.09, {
        gain: 0.08,
        dur: 3.2,
        bright: 0.6,
        pan: Math.sin(i) * 0.4,
      });
    });

    // airy swell
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(3.5);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(600, t);
    bp.frequency.exponentialRampToValueAtTime(4200, t + 2.4);
    bp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + 3.4);

    this._sparkle(t + 0.1, 1.3);
    setTimeout(() => this._sparkle(this.ctx.currentTime, 0.9), 900);
  }

  finale() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.05;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0];
    notes.forEach((f, i) => {
      this._bell(f, t + i * 0.16, { gain: 0.16, dur: 2.8, bright: 0.5, pan: (i % 2 ? 0.25 : -0.25) });
    });
    this._sparkle(t + 0.1, 1.2);
    setTimeout(() => this._sparkle(this.ctx.currentTime, 1.0), 700);
    setTimeout(() => this._sparkle(this.ctx.currentTime, 0.8), 1400);
  }

  tick() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._bell(1318.51, t, { gain: 0.05, dur: 0.5, bright: 0.8 });
  }


}

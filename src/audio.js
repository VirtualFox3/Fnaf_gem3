// All sound is synthesized with WebAudio — no audio files needed.
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.loops = {}; // name -> { stop() }
  }

  ensure() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  _noiseBuffer(seconds = 1) {
    const ctx = this.ensure();
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  // ---- loops ----------------------------------------------------------
  startLoop(name, builder) {
    if (this.loops[name]) return;
    const ctx = this.ensure();
    this.loops[name] = builder(ctx, this.master);
  }

  stopLoop(name) {
    const l = this.loops[name];
    if (l) { l.stop(); delete this.loops[name]; }
  }

  stopAllLoops() {
    for (const name of Object.keys(this.loops)) this.stopLoop(name);
  }

  startFan() {
    this.startLoop('fan', (ctx, out) => {
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer(2);
      src.loop = true;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass'; filt.frequency.value = 320;
      const hum = ctx.createOscillator();
      hum.type = 'triangle'; hum.frequency.value = 78;
      const g = ctx.createGain(); g.gain.value = 0.045;
      const gh = ctx.createGain(); gh.gain.value = 0.02;
      src.connect(filt).connect(g).connect(out);
      hum.connect(gh).connect(out);
      src.start(); hum.start();
      return { stop: () => { src.stop(); hum.stop(); } };
    });
  }

  startAmbience() {
    this.startLoop('amb', (ctx, out) => {
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer(3);
      src.loop = true;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass'; filt.frequency.value = 110;
      const g = ctx.createGain(); g.gain.value = 0.05;
      src.connect(filt).connect(g).connect(out);
      src.start();
      const drone = ctx.createOscillator();
      drone.type = 'sine'; drone.frequency.value = 52;
      const gd = ctx.createGain(); gd.gain.value = 0.015;
      drone.connect(gd).connect(out);
      drone.start();
      return { stop: () => { src.stop(); drone.stop(); } };
    });
  }

  startLightBuzz() {
    this.startLoop('buzz', (ctx, out) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth'; osc.frequency.value = 120;
      const g = ctx.createGain(); g.gain.value = 0.028;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass'; filt.frequency.value = 900; filt.Q.value = 2;
      osc.connect(filt).connect(g).connect(out);
      osc.start();
      return { stop: () => osc.stop() };
    });
  }

  stopLightBuzz() { this.stopLoop('buzz'); }

  startStatic(gainVal = 0.02) {
    this.startLoop('static', (ctx, out) => {
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer(1);
      src.loop = true;
      const filt = ctx.createBiquadFilter();
      filt.type = 'highpass'; filt.frequency.value = 1200;
      const g = ctx.createGain(); g.gain.value = gainVal;
      src.connect(filt).connect(g).connect(out);
      src.start();
      return { stop: () => src.stop() };
    });
  }

  stopStatic() { this.stopLoop('static'); }

  // ---- one-shots ------------------------------------------------------
  blip() {
    const ctx = this.ensure();
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.25, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    src.connect(g).connect(this.master);
    src.start();
  }

  doorThud() {
    const ctx = this.ensure();
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(180, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(45, ctx.currentTime + 0.22);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.4, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    osc.connect(g).connect(this.master);
    osc.start(); osc.stop(ctx.currentTime + 0.32);
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.15);
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(0.18, ctx.currentTime);
    gn.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
    src.connect(f).connect(gn).connect(this.master);
    src.start();
  }

  errorBuzz() {
    const ctx = this.ensure();
    const osc = ctx.createOscillator();
    osc.type = 'square'; osc.frequency.value = 95;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, ctx.currentTime);
    g.gain.setValueAtTime(0, ctx.currentTime + 0.09);
    g.gain.setValueAtTime(0.12, ctx.currentTime + 0.15);
    g.gain.setValueAtTime(0, ctx.currentTime + 0.24);
    osc.connect(g).connect(this.master);
    osc.start(); osc.stop(ctx.currentTime + 0.26);
  }

  knock(times = 3) {
    const ctx = this.ensure();
    for (let i = 0; i < times; i++) {
      const t = ctx.currentTime + i * 0.28;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(90, t);
      osc.frequency.exponentialRampToValueAtTime(50, t + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g).connect(this.master);
      osc.start(t); osc.stop(t + 0.2);
    }
  }

  footsteps(count = 4, interval = 0.32, vol = 0.3) {
    const ctx = this.ensure();
    for (let i = 0; i < count; i++) {
      const t = ctx.currentTime + i * interval;
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer(0.08);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 250;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      src.connect(f).connect(g).connect(this.master);
      src.start(t);
    }
  }

  laugh() {
    // deep slowed-down "ha... ha... ha"
    const ctx = this.ensure();
    for (let i = 0; i < 3; i++) {
      const t = ctx.currentTime + i * 0.5;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150 - i * 12, t);
      osc.frequency.exponentialRampToValueAtTime(70, t + 0.35);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 420;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      osc.connect(f).connect(g).connect(this.master);
      osc.start(t); osc.stop(t + 0.45);
    }
  }

  kitchenClatter() {
    const ctx = this.ensure();
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const t = ctx.currentTime + Math.random() * 0.6;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 900 + Math.random() * 1800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(g).connect(this.master);
      osc.start(t); osc.stop(t + 0.3);
    }
  }

  scream() {
    const ctx = this.ensure();
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(1.2);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.Q.value = 0.7;
    f.frequency.setValueAtTime(2400, t);
    f.frequency.exponentialRampToValueAtTime(500, t + 1.1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    src.connect(f).connect(g).connect(this.master);
    src.start();
    for (const mult of [1, 1.5, 2.2]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(620 * mult, t);
      osc.frequency.exponentialRampToValueAtTime(160 * mult, t + 1.0);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.16, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 1.05);
      osc.connect(og).connect(this.master);
      osc.start(t); osc.stop(t + 1.1);
    }
  }

  // Toreador March (Bizet) — Freddy's power-out jingle. Returns duration (s).
  toreador() {
    const ctx = this.ensure();
    // note, beats (rough music-box phrasing)
    const seq = [
      ['E5', 1], ['D#5', .5], ['E5', .5], ['D5', 1], ['C5', 1],
      ['B4', .5], ['C5', .5], ['D5', .5], ['C5', .5], ['B4', .5], ['A4', .5],
      ['G4', 2], ['A4', .5], ['B4', .5], ['C5', .5], ['D5', .5],
      ['E5', 1], ['D5', 1], ['C5', 1], ['B4', 1], ['C5', 2.5],
    ];
    const freqs = {
      G4: 392.0, A4: 440.0, B4: 493.88, C5: 523.25,
      D5: 587.33, 'D#5': 622.25, E5: 659.25,
    };
    const beat = 0.34;
    let t = ctx.currentTime + 0.05;
    for (const [note, len] of seq) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freqs[note];
      const h = ctx.createOscillator();
      h.type = 'sine';
      h.frequency.value = freqs[note] * 4; // music-box tine sparkle
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + Math.min(len * beat, 0.9));
      const gh = ctx.createGain();
      gh.gain.setValueAtTime(0.04, t);
      gh.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(g).connect(this.master);
      h.connect(gh).connect(this.master);
      osc.start(t); osc.stop(t + len * beat + 1);
      h.start(t); h.stop(t + 0.3);
      t += len * beat;
    }
    return t - ctx.currentTime;
  }

  chime() {
    const ctx = this.ensure();
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * 0.45;
      for (const [mult, vol] of [[1, 0.22], [2.76, 0.06], [5.4, 0.025]]) {
        const osc = ctx.createOscillator();
        osc.type = 'sine'; osc.frequency.value = f * mult;
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
        osc.connect(g).connect(this.master);
        osc.start(t); osc.stop(t + 1.5);
      }
    });
  }

  cheer() {
    const ctx = this.ensure();
    // little crowd "yay" — filtered noise swell with vowel-ish formants
    const t = ctx.currentTime + 0.2;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(1.6);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 800; f.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }
}

export const audio = new AudioEngine();

// WebAudio synth SFX: engine hum, horn, bell, explosion, ding, rain, moo.
// Everything is generated — no assets to load.

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.rainNode = null;
    this.rainGain = null;
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    // Engine: sawtooth through lowpass, pitch follows speed
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 60;
    const engFilter = ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 340;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(engFilter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
    this.enabled = true;

    // Rain: filtered white noise loop
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.rainNode = ctx.createBufferSource();
    this.rainNode.buffer = buf;
    this.rainNode.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 3000;
    rainFilter.Q.value = 0.6;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    this.rainNode.connect(rainFilter).connect(this.rainGain).connect(this.master);
    this.rainNode.start();
    if (this._sirenWanted) this.setSiren(true);
  }

  setEngine(speed01, moving) {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(55 + speed01 * 130, t, 0.08);
    this.engineGain.gain.setTargetAtTime(moving ? 0.05 + speed01 * 0.06 : 0.03, t, 0.1);
  }

  setRain(rain01) {
    if (!this.enabled) return;
    this.rainGain.gain.setTargetAtTime(rain01 * 0.12, this.ctx.currentTime, 0.4);
  }

  _blip(freq, dur, type = 'square', gain = 0.15, slide = 0) {
    if (!this.enabled) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(this.master);
    o.start();
    o.stop(ctx.currentTime + dur);
  }

  horn() {
    this._blip(400, 0.35, 'square', 0.12);
    this._blip(505, 0.35, 'square', 0.1);
  }

  bell() {
    this._blip(1650, 0.4, 'triangle', 0.14, -300);
    setTimeout(() => this._blip(2100, 0.5, 'triangle', 0.1, -500), 90);
  }

  explosion() {
    if (!this.enabled) return;
    const ctx = this.ctx;
    const dur = 0.7;
    const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(900, ctx.currentTime);
    f.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + dur);
    const g = ctx.createGain();
    g.gain.value = 0.5;
    src.connect(f).connect(g).connect(this.master);
    src.start();
  }

  pickupDing() {
    this._blip(880, 0.15, 'sine', 0.15);
    setTimeout(() => this._blip(1320, 0.25, 'sine', 0.15), 110);
  }

  deliverFanfare() {
    const notes = [660, 830, 990, 1320];
    notes.forEach((n, i) => setTimeout(() => this._blip(n, 0.22, 'triangle', 0.14), i * 110));
  }

  crash() {
    this._blip(120, 0.3, 'sawtooth', 0.2, -80);
    this.explosion();
  }

  moo() {
    if (!this.enabled) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(200, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + 0.7);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 500;
    g.gain.setValueAtTime(0.18, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);
    o.connect(f).connect(g).connect(this.master);
    o.start();
    o.stop(ctx.currentTime + 0.75);
  }

  chaosSting() {
    const notes = [520, 660, 520, 780];
    notes.forEach((n, i) => setTimeout(() => this._blip(n, 0.15, 'square', 0.12), i * 90));
  }

  // Police siren: two alternating tones while active.
  setSiren(on) {
    if (!this.enabled) { this._sirenWanted = on; return; }
    if (on === this._sirenOn) return;
    this._sirenOn = on;
    if (on) {
      const ctx = this.ctx;
      this.sirenOsc = ctx.createOscillator();
      this.sirenGain = ctx.createGain();
      this.sirenOsc.type = 'square';
      this.sirenGain.gain.value = 0.0;
      this.sirenOsc.connect(this.sirenGain).connect(this.master);
      this.sirenOsc.start();
      this._sirenTimer = setInterval(() => {
        if (!this.sirenOsc) return;
        const hi = this.sirenOsc.frequency.value < 700;
        this.sirenOsc.frequency.setTargetAtTime(hi ? 880 : 620, ctx.currentTime, 0.05);
        this.sirenGain.gain.setTargetAtTime(0.045, ctx.currentTime, 0.1);
      }, 380);
    } else {
      clearInterval(this._sirenTimer);
      if (this.sirenOsc) {
        this.sirenGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
        const osc = this.sirenOsc;
        setTimeout(() => osc.stop(), 300);
        this.sirenOsc = null;
      }
    }
  }
}

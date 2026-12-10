// WebAudio synth SFX: engine hum, horn, bell, explosion, ding, rain, moo,
// plus a low street-ambience bed (crowd murmur + distant horns/bells).
// Everything is generated — no assets to load.

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.paused = false;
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

    // Engine: sawtooth + sub-octave rumble through lowpass, pitch follows speed
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 60;
    this.engineSub = ctx.createOscillator();
    this.engineSub.type = 'triangle';
    this.engineSub.frequency.value = 30;
    const engFilter = ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 340;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    const engMix = ctx.createGain();
    engMix.gain.value = 0.7;
    this.engineOsc.connect(engFilter);
    this.engineSub.connect(engMix).connect(engFilter);
    engFilter.connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
    this.engineSub.start();
    this.enabled = true;

    // Street ambience: soft low noise bed + occasional distant horns/bells
    const ambLen = ctx.sampleRate * 3;
    const ambBuf = ctx.createBuffer(1, ambLen, ctx.sampleRate);
    const amb = ambBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < ambLen; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) * 0.998; // brown-ish noise
      amb[i] = last * 3;
    }
    const ambSrc = ctx.createBufferSource();
    ambSrc.buffer = ambBuf;
    ambSrc.loop = true;
    const ambFilter = ctx.createBiquadFilter();
    ambFilter.type = 'lowpass';
    ambFilter.frequency.value = 420;
    this.ambGain = ctx.createGain();
    this.ambGain.gain.value = 0.0;
    ambSrc.connect(ambFilter).connect(this.ambGain).connect(this.master);
    ambSrc.start();
    this.ambGain.gain.setTargetAtTime(0.05, ctx.currentTime, 2);
    this._scheduleAmbEvent();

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
    this.engineSub.frequency.setTargetAtTime(27 + speed01 * 60, t, 0.08);
    this.engineGain.gain.setTargetAtTime(moving ? 0.05 + speed01 * 0.06 : 0.03, t, 0.1);
  }

  // ---- Pause support: freeze the whole audio graph ----
  pause() {
    if (!this.enabled || this.paused) return;
    this.paused = true;
    this.ctx.suspend();
    clearInterval(this._ambTimer);
    this._ambTimer = null;
  }

  resume() {
    if (!this.enabled || !this.paused) return;
    this.paused = false;
    this.ctx.resume();
    this._scheduleAmbEvent();
  }

  // ---- Street ambience: distant horns + temple bells drifting past ----
  _scheduleAmbEvent() {
    clearTimeout(this._ambTimer);
    this._ambTimer = setTimeout(() => {
      if (this.enabled && !this.paused) this._playAmbEvent();
      this._scheduleAmbEvent();
    }, 3500 + Math.random() * 9000);
  }

  _playAmbEvent() {
    const roll = Math.random();
    if (roll < 0.45) {
      // Distant horn: dull double beep, quiet and lowpassed
      this._blip(310 + Math.random() * 120, 0.28, 'square', 0.028);
      setTimeout(() => this._blip(260 + Math.random() * 120, 0.32, 'square', 0.024), 260);
    } else if (roll < 0.75) {
      // Temple bell far away
      this._blip(1240, 0.9, 'sine', 0.03, -180);
    } else if (roll < 0.9) {
      // Scooter puttering past
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(70, ctx.currentTime);
      o.frequency.linearRampToValueAtTime(95, ctx.currentTime + 0.8);
      o.frequency.linearRampToValueAtTime(60, ctx.currentTime + 1.6);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 300;
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.04, ctx.currentTime + 0.5);
      g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 1.7);
      o.connect(f).connect(g).connect(this.master);
      o.start();
      o.stop(ctx.currentTime + 1.8);
    } else {
      // Dog bark
      this._blip(480, 0.09, 'sawtooth', 0.035, -160);
      setTimeout(() => this._blip(430, 0.11, 'sawtooth', 0.03, -140), 160);
    }
  }

  setRain(rain01) {
    if (!this.enabled) return;
    this.rainGain.gain.setTargetAtTime(rain01 * 0.12, this.ctx.currentTime, 0.4);
  }

  _blip(freq, dur, type = 'square', gain = 0.15, slide = 0) {
    if (!this.enabled || this.paused) return;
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
    if (!this.enabled || this.paused) return;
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
    if (!this.enabled || this.paused) return;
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

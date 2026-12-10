// In-dash radio: three original stations, all synthesized live with WebAudio.
//   95.2 KTM FM     — filmy pentatonic boppers
//   Radio Kalanki   — distorted garage rock
//   Jatra Trax      — sleepy lo-fi hop for traffic jams
// Press R (or tap the station label) to flip through.

const SCALE_PENTA = [0, 3, 5, 7, 10];
const SCALE_ROCK = [0, 2, 3, 5, 7, 8, 10];

const STATIONS = [
  {
    name: '📻 95.2 KTM FM — Filmy Hits',
    bpm: 112, root: 392, scale: SCALE_PENTA,
    bassWave: 'triangle', leadWave: 'sawtooth', filter: 1800, gain: 0.05,
    drums: true, swing: 0.12, energy: 1,
  },
  {
    name: '📻 Radio Kalanki — Garage Rock',
    bpm: 138, root: 330, scale: SCALE_ROCK,
    bassWave: 'square', leadWave: 'square', filter: 1100, gain: 0.045,
    drums: true, swing: 0, energy: 1.15,
  },
  {
    name: '📻 Jatra Trax — Lo-Fi Hop',
    bpm: 84, root: 262, scale: SCALE_PENTA,
    bassWave: 'sine', leadWave: 'triangle', filter: 900, gain: 0.055,
    drums: true, swing: 0.22, energy: 0.8,
  },
];

export class Radio {
  constructor() {
    this.stationIdx = 0;
    this.on = false;
    this.ctx = null;
    this.master = null;
    this.bus = null;
    this.nextBeat = 0;
    this.beatNum = 0;
    this.timer = null;
  }

  // GameAudio calls this once the context exists
  connect(ctx, master) {
    this.ctx = ctx;
    this.master = master;
    this.bus = ctx.createGain();
    this.bus.gain.value = 0;
    this.bus.connect(master);
  }

  get name() { return STATIONS[this.stationIdx] ? STATIONS[this.stationIdx].name : '📻 Radio off'; }

  cycle() {
    if (!this.ctx) return 1;
    this.stationIdx = (this.stationIdx + 1) % (STATIONS.length + 1); // last slot = OFF
    this.on = this.stationIdx < STATIONS.length;
    if (this.on) {
      this.beatNum = 0;
      this.nextBeat = this.ctx.currentTime + 0.1;
    }
    if (this.bus) this.bus.gain.setTargetAtTime(this.on ? 1 : 0, this.ctx.currentTime, 0.2);
    return this.on ? this.stationIdx + 1 : 0;
  }

  start() {
    if (this.timer || !this.ctx) return;
    this.timer = setInterval(() => this._schedule(), 90);
  }

  _schedule() {
    if (!this.on || !this.ctx) return;
    const st = STATIONS[this.stationIdx];
    const spb = 60 / st.bpm; // seconds per beat (8th notes = spb/2)
    while (this.nextBeat < this.ctx.currentTime + 0.35) {
      this._playBeat(st, this.beatNum, this.nextBeat, spb);
      this.beatNum++;
      this.nextBeat += spb / 2;
    }
  }

  _playBeat(st, n, t, spb) {
    const ctx = this.ctx;
    const e = st.energy;
    const bar = Math.floor(n / 16) % 4;
    const i16 = n % 16;
    const swing = (i16 % 2 === 1 ? st.swing * spb * 0.25 : 0);
    const tt = t + swing;

    // Drums
    if (st.drums) {
      if (i16 % 4 === 0) this._kick(tt, 0.16 * e);
      if (i16 === 4 || i16 === 12 || (i16 === 14 && bar % 2 === 1)) this._snare(tt, 0.09 * e);
      if (i16 % 2 === 0) this._hat(tt, 0.03 * e, 7000);
      else if (Math.random() < 0.3) this._hat(tt, 0.015 * e, 9000);
    }

    // Bass: root-ish walking on 8ths
    const bassSeq = [0, 0, 5, 0, 3, 3, 5, 7];
    if (i16 % 2 === 0) {
      const deg = bassSeq[(i16 / 2 + bar) % bassSeq.length];
      this._tone(st.root / 2 * Math.pow(2, deg / 12), tt, spb * 0.45, st.bassWave, st.gain * 0.8, st.filter * 0.5);
    }

    // Lead: sparse noodling
    const leadChance = st.name.includes('Lo-Fi') ? 0.35 : 0.55;
    if (Math.random() < leadChance && i16 % 2 === 1) {
      const scale = st.scale;
      const deg = scale[Math.floor(Math.random() * scale.length)] + (Math.random() < 0.2 ? 12 : 0);
      const oct = bar % 2 === 1 ? 2 : 4;
      this._tone(st.root * oct * Math.pow(2, deg / 12), tt + 0.02, spb * 0.4, st.leadWave, st.gain * 0.5, st.filter);
    }
  }

  _tone(freq, t, dur, wave, gain, cutoff) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    o.type = wave;
    o.frequency.value = freq;
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(f).connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  _kick(t, gain) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + 0.2);
  }

  _noise(t, dur, gain, freq, type = 'highpass') {
    const ctx = this.ctx;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(this.bus);
    src.start(t);
  }

  _snare(t, gain) {
    this._noise(t, 0.15, gain, 1600, 'bandpass');
  }

  _hat(t, gain, freq) {
    this._noise(t, 0.04, gain, freq);
  }
}

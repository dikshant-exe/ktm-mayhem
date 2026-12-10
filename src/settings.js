// Persisted settings: shadows, volume, camera shake.
const KEY = 'ktm-mayhem-settings';

const DEFAULTS = { shadows: true, volume: 0.5, shake: true };

export class Settings {
  constructor() {
    this.data = { ...DEFAULTS };
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) this.data = { ...DEFAULTS, ...JSON.parse(raw) };
    } catch { /* ignore */ }
  }

  set(k, v) {
    this.data[k] = v;
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* ignore */ }
  }

  get(k) { return this.data[k]; }
}

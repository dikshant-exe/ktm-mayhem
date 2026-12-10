// Input: keyboard + touch buttons. Produces a normalized control state.

export class Input {
  constructor() {
    this.throttle = 0;   // 0..1
    this.brake = 0;      // 0..1
    this.steer = 0;      // -1..1
    this.drift = false;
    this.sprint = false;
    this.hornPressed = false;  // edge-triggered, cleared each frame
    this.fireworkPressed = false; // edge-triggered
    this.enterPressed = false;   // edge-triggered (enter/exit vehicle)
    this._keys = new Set();
    this._touch = { left: false, right: false, gas: false, brake: false, drift: false };
    this._touchEls = {};

    window.addEventListener('keydown', (e) => this._onKey(e, true));
    window.addEventListener('keyup', (e) => this._onKey(e, false));
  }

  bindTouchButtons() {
    const defs = {
      btnLeft: 'left', btnRight: 'right', btnGas: 'gas',
      btnBrake: 'brake', btnDrift: 'drift', btnHorn: 'horn', btnBoom: 'boom',
      btnEnter: 'enter',
    };
    for (const [id, name] of Object.entries(defs)) {
      const el = document.getElementById(id);
      if (!el) continue;
      this._touchEls[name] = el;
      const set = (v) => (e) => {
        e.preventDefault();
        this._touch[name] = v;
        el.classList.toggle('down', v);
        if (name === 'horn' && v) this.hornPressed = true;
        if (name === 'boom' && v) this.fireworkPressed = true;
        if (name === 'enter' && v) this.enterPressed = true;
      };
      el.addEventListener('pointerdown', set(true));
      el.addEventListener('pointerup', set(false));
      el.addEventListener('pointerleave', set(false));
      el.addEventListener('pointercancel', set(false));
    }
    document.getElementById('touch').style.display = 'block';
  }

  _onKey(e, down) {
    const k = e.code;
    if (down) {
      if (this._keys.has(k) && !e.repeat) {
        if (k === 'KeyH') this.hornPressed = true;
        if (k === 'KeyF') this.fireworkPressed = true;
        if (k === 'KeyE') this.enterPressed = true;
        if (k === 'KeyR') this.radioPressed = true;
        return;
      }
      this._keys.add(k);
      if (!e.repeat) {
        if (k === 'KeyH') this.hornPressed = true;
        if (k === 'KeyF') this.fireworkPressed = true;
        if (k === 'KeyE') this.enterPressed = true;
        if (k === 'KeyR') this.radioPressed = true;
      }
    } else {
      this._keys.delete(k);
    }
    // Prevent page scroll on arrows/space
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(k)) {
      e.preventDefault();
    }
  }

  has(code) { return this._keys.has(code); }

  // Call once per frame; returns true if horn was pressed this frame.
  update() {
    const k = this._keys;
    let steer = 0;
    if (k.has('ArrowLeft') || k.has('KeyA') || this._touch.left) steer -= 1;
    if (k.has('ArrowRight') || k.has('KeyD') || this._touch.right) steer += 1;
    this.steer = steer;

    let throttle = 0;
    if (k.has('ArrowUp') || k.has('KeyW') || this._touch.gas) throttle = 1;
    this.throttle = throttle;

    let brake = 0;
    if (k.has('ArrowDown') || k.has('KeyS') || this._touch.brake) brake = 1;
    this.brake = brake;

    this.drift = k.has('Space') || this._touch.drift;
    this.sprint = k.has('ShiftLeft') || k.has('ShiftRight');

    const horn = this.hornPressed;
    const firework = this.fireworkPressed;
    const enter = this.enterPressed;
    const radio = this.radioPressed;
    this.hornPressed = false;
    this.fireworkPressed = false;
    this.enterPressed = false;
    this.radioPressed = false;
    return { horn, firework, enter, radio };
  }
}

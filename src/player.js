import * as THREE from 'three';
import { buildFigure } from './vehicles.js';

// Kiran "Kaju" Adhikari — the hero. Walks, runs, jacks vehicles.
// Tank controls on foot: steer turns, throttle walks, sprint runs.

const WALK_SPEED = 4.2;
const RUN_SPEED = 8.0;
const BACK_SPEED = 1.8;
const TURN_RATE = 3.4;

export class Player {
  constructor(scene, pos = new THREE.Vector3()) {
    const fig = buildFigure({
      shirt: 0xe63946,       // red jacket
      pants: 0x2a2a35,
      skin: 0xd99a6c,
      helmet: 0x1d3557,      // navy cap-ish helmet
    });
    this.model = fig.group;
    this.model.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.arms = fig.arms;
    this.legs = fig.legs;
    this.torso = fig.torso;
    this.head = fig.head;
    this.torsoBaseY = fig.torsoBaseY;
    scene.add(this.model);

    this.pos = pos.clone();
    this.heading = 0;
    this.speed = 0;
    this.vel = new THREE.Vector3();
    this.phase = 0;          // walk cycle phase
    this.onCrash = null;
    this.crashCd = 0;
    this.grip = 1;
    this.drifting = false;
    this.spinTimer = 0;
    this._fwd = new THREE.Vector3();
    this.model.position.copy(this.pos);
  }

  get forward() {
    return this._fwd.set(Math.sin(this.heading), 0, Math.cos(this.heading));
  }

  applyImpact(impulse, spin = 0) {
    this.vel.add(impulse);
    if (this.crashCd <= 0 && this.onCrash) this.onCrash(Math.min(1, impulse.length() / 8));
    this.crashCd = 0.6;
  }

  update(dt, input, bounds) {
    const fwd = this.forward;

    // Knockback velocity decays fast
    this.vel.multiplyScalar(Math.max(0, 1 - 6 * dt));

    let target = 0;
    if (input.throttle > 0) target = input.sprint ? RUN_SPEED : WALK_SPEED;
    else if (input.brake > 0) target = -BACK_SPEED;

    this.heading -= input.steer * TURN_RATE * dt * (target !== 0 || input.throttle > 0 ? 1 : 1);
    this.speed = THREE.MathUtils.lerp(this.speed, target, 1 - Math.pow(0.0005, dt));

    this.pos.addScaledVector(fwd, this.speed * dt);
    this.pos.addScaledVector(this.vel, dt);
    this.crashCd = Math.max(0, this.crashCd - dt);

    if (bounds) {
      this.pos.x = THREE.MathUtils.clamp(this.pos.x, -bounds.x, bounds.x);
      this.pos.z = THREE.MathUtils.clamp(this.pos.z, -bounds.z, bounds.z);
    }

    // --- Animation ---
    const stride = Math.abs(this.speed);
    this.phase += dt * (2 + stride * 1.6);
    const sw = Math.sin(this.phase * 4) * Math.min(1, stride / 4) * 0.6;
    this.legs[0].rotation.x = sw;
    this.legs[1].rotation.x = -sw;
    this.arms[0].rotation.x = -sw * 0.8;
    this.arms[1].rotation.x = sw * 0.8;
    this.torso.position.y = this.torsoBaseY + Math.abs(Math.sin(this.phase * 4)) * 0.04 * Math.min(1, stride / 4);

    this.model.position.copy(this.pos);
    this.model.rotation.y = this.heading;
  }

  placeAt(pos, heading = this.heading) {
    this.pos.copy(pos);
    this.heading = heading;
    this.speed = 0;
    this.vel.set(0, 0, 0);
    this.model.position.copy(this.pos);
    this.model.rotation.y = heading;
  }

  setVisible(v) { this.model.visible = v; }
}

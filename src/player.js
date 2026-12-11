import * as THREE from 'three';
import { Assets } from './assets.js';

// Kiran "Kaju" Adhikari — the hero. A rigged Quaternius character with real
// walk/run/idle clips. Walks, runs, jacks vehicles.
// Tank controls on foot: steer turns, throttle walks, sprint runs.

const WALK_SPEED = 4.2;
const RUN_SPEED = 8.0;
const BACK_SPEED = 1.8;
const TURN_RATE = 3.4;

export class Player {
  constructor(scene, pos = new THREE.Vector3()) {
    const { scene: model, rig } = Assets.cloneCharNamed('Male_LongSleeve');
    this.model = model;
    this.rig = rig;
    this.model.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) o.castShadow = true; });
    scene.add(this.model);

    this.pos = pos.clone();
    this.heading = 0;
    this.speed = 0;
    this.vel = new THREE.Vector3();
    this.onCrash = null;
    this.crashCd = 0;
    this.grip = 1;
    this.drifting = false;
    this.spinTimer = 0;
    this._fwd = new THREE.Vector3();
    this.model.position.copy(this.pos);
    this.rig.play('Idle', { fade: 0 });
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

    this.heading -= input.steer * TURN_RATE * dt;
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
    if (stride > 5.5) this.rig.play('Run', { speed: 1.1 });
    else if (stride > 0.4) this.rig.play('Walk', { speed: THREE.MathUtils.clamp(stride / 2.4, 0.6, 1.4) });
    else this.rig.play('Idle');
    this.rig.update(dt);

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

import * as THREE from 'three';
import { Vehicle } from './vehicles.js';
import { roads, GRID_N, SPACING } from './city.js';

// Periodic tempo parade: a convoy of auto-rickshaws barrels down a road.
export class TempoSwarm {
  constructor(scene) {
    this.scene = scene;
    this.timer = 35 + Math.random() * 30;
    this.convoy = [];
    this.onSwarm = null; // (count) => void
  }

  get active() { return this.convoy.length > 0; }

  update(dt, playerPos, otherVehicles) {
    if (this.convoy.length > 0) {
      let remaining = [];
      for (const v of this.convoy) {
        v.updateAI(dt, playerPos, otherVehicles, null);
        v.getPos(_v);
        if (Math.abs(_v.x) < GRID_N * SPACING + 40 && Math.abs(_v.z) < GRID_N * SPACING + 40) remaining.push(v);
        else this.scene.remove(v.mesh);
      }
      this.convoy = remaining;
    } else {
      this.timer -= dt;
      if (this.timer <= 0) this._spawn();
    }
  }

  _spawn() {
    this.timer = 70 + Math.random() * 50;
    const axis = Math.random() < 0.5 ? 'x' : 'z';
    const dir = Math.random() < 0.5 ? 1 : -1;
    const line = roads[1 + Math.floor(Math.random() * (roads.length - 2))];
    const start = -dir * (GRID_N * SPACING + 25);
    for (let i = 0; i < 6; i++) {
      const v = new Vehicle('tempo');
      v.maxSpeed = 11 + Math.random() * 2;
      v.placeOn(axis, dir, line, start - i * 9);
      this.scene.add(v.mesh);
      this.convoy.push(v);
    }
    if (this.onSwarm) this.onSwarm(this.convoy.length);
  }

  // For collision checks from main
  collidePlayer(playerPos, playerRadius) {
    for (const v of this.convoy) {
      const p = v.getPos(_v);
      const dx = playerPos.x - p.x;
      const dz = playerPos.z - p.z;
      const rr = v.mesh.userData.radius + playerRadius;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) {
        const d = Math.sqrt(d2) || 0.001;
        playerPos.x = p.x + (dx / d) * rr;
        playerPos.z = p.z + (dz / d) * rr;
        v.stopTimer = 2;
        return { normal: new THREE.Vector3(dx / d, 0, dz / d) };
      }
    }
    return null;
  }
}

const _v = new THREE.Vector3();

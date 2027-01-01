import * as THREE from 'three';
import { Vehicle, rePaintTempo, decorateParadeTempo, TEMPO_COLORS } from './vehicles.js';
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
      this._age += dt;
      // Travel order (dir is uniform: noTurn members never flip it). Leader
      // first, followers pace the vehicle ahead — the s97 census showed six
      // independent traffic AIs don't make a procession: they coin-flipped
      // apart at the first junctions, re-ended each other into 0.5 m overlap
      // pairs and wedged forever behind parked cars.
      const dir = this.convoy[0].dir;
      const order = [...this.convoy].sort((a, b) => (b.along - a.along) * dir);
      const leader = order[0];
      // The procession owns its corridor: members never yield to traffic
      // (s97: queuing behind a red-light jam kept the "parade" at 0.5 m/s
      // for 40 s) — traffic yields to THEM instead (main.js passes the
      // convoy into Vehicles.update as extraObstacles). Only the player
      // still stops a tempo.
      leader.updateAI(dt, playerPos, [], null, null, true);
      for (let i = 1; i < order.length; i++) {
        const v = order[i], ahead = order[i - 1];
        // Cap on the pace of the vehicle ahead so a stopping leader can never
        // be re-ended by a follower (closing rate bounded to 2.5 m/s).
        v.maxSpeed = Math.min(v._vmax, ahead.speed + 2.5);
        v.updateAI(dt, playerPos, [ahead], null, null, true);
      }
      let remaining = [];
      for (const v of this.convoy) {
        v.getPos(_v);
        if (Math.abs(_v.x) < GRID_N * SPACING + 40 && Math.abs(_v.z) < GRID_N * SPACING + 40) remaining.push(v);
        else this.scene.remove(v.mesh);
      }
      this.convoy = remaining;
      // Zombie-parade failsafe: a wedged convoy that never crossed the world
      // ring used to block the spawner forever (its timer only re-arms when
      // the convoy empties).
      if (this._age > 150) {
        for (const v of this.convoy) this.scene.remove(v.mesh);
        this.convoy = [];
      }
      // Announce only when the procession actually reaches the player's
      // neighbourhood — the old spawn-time toast fired 255 m out at the world
      // edge, before anything was visible (s97).
      if (!this._announced && this.onSwarm) {
        for (const v of this.convoy) {
          const p = v.getPos(_v);
          if (Math.abs(p.x - playerPos.x) < 120 && Math.abs(p.z - playerPos.z) < 120) {
            this._announced = true;
            this.onSwarm(this.convoy.length);
            break;
          }
        }
      }
    } else {
      this.timer -= dt;
      if (this.timer <= 0) this._spawn();
    }
  }

  _spawn() {
    this.timer = 70 + Math.random() * 50;
    this._announced = false;
    this._age = 0;
    const axis = Math.random() < 0.5 ? 'x' : 'z';
    const dir = Math.random() < 0.5 ? 1 : -1;
    const line = roads[1 + Math.floor(Math.random() * (roads.length - 2))];
    const start = -dir * (GRID_N * SPACING + 25);
    for (let i = 0; i < 6; i++) {
      const v = new Vehicle('tempo');
      // Rotating liveries (not per-instance random — one roll once made the
      // whole procession a single green, s97c_day_line).
      rePaintTempo(v.mesh, TEMPO_COLORS[(this._paintIx = (this._paintIx ?? 0) + 1) % TEMPO_COLORS.length]);
      v.maxSpeed = 11 + Math.random() * 2;
      v._vmax = v.maxSpeed; // follower pacing caps are relative to this (s97)
      // s98: members run a brighter lamp dial than traffic (main.js checks
      // v.parade), and the FRONT tempo wears the festival marquee — after
      // dark the procession was three headlight dots and a toast (s97
      // carry). Front = furthest along the travel direction: with dir=1
      // that's i=0, with dir=-1 the last member (spawn trails at start - 9i).
      v.parade = true;
      if (i === (dir === 1 ? 0 : 5)) {
        const dress = decorateParadeTempo(v.mesh);
        this.paradeBulbs = dress.bulbMat;
        this.paradeHalo = dress.haloMat;
      }
      v.placeOn(axis, dir, line, start - i * 9);
      this.scene.add(v.mesh);
      this.convoy.push(v);
    }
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

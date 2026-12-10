import * as THREE from 'three';
import { Vehicle, SPECS } from './vehicles.js';
import { collideCircle, roads } from './city.js';

// Wanted system + police pursuit.
// Crimes raise the wanted meter (0..5 stars). Cruisers spawn and chase,
// ramming the player. Evade (stay far / hide) and heat decays. Get caught
// on foot next to a cruiser and you're busted: half your cash is gone.

const MAX_WANTED = 5;
const SPAWN_DIST = 90;
const EVADE_DIST = 95;
const DECAY_DELAY = 8;        // seconds since last crime before decay starts
const DECAY_RATE = 0.12;      // stars per second
const CRUISERS_PER_STAR = 1;

export class PoliceSystem {
  constructor(scene, vehicleSystem, obstacles, audio) {
    this.scene = scene;
    this.vehicles = vehicleSystem;   // shared population (collisions etc.)
    this.obstacles = obstacles;
    this.audio = audio;
    this.cruisers = [];
    this.wanted = 0;                 // fractional; stars = ceil
    this.lastCrime = -999;
    this.bustedTimer = 0;
    this.sirenOn = false;
    this.onWantedChange = null;      // (stars) => void
    this.onBusted = null;            // (fine) => void
    this._tmpA = new THREE.Vector3();
    this._tmpB = new THREE.Vector3();
  }

  get stars() { return Math.min(MAX_WANTED, Math.ceil(this.wanted - 0.01)); }

  addCrime(amount) {
    const before = this.stars;
    this.wanted = Math.min(MAX_WANTED, this.wanted + amount);
    this.lastCrime = 0; // seconds since crime
    if (this.stars !== before && this.onWantedChange) this.onWantedChange(this.stars);
  }

  _spawnCruiser(playerPos) {
    // Spawn on a road ring at SPAWN_DIST-ish from the player
    for (let tries = 0; tries < 12; tries++) {
      const vertical = Math.random() < 0.5;
      const line = roads[Math.floor(Math.random() * roads.length)];
      const along = (Math.random() - 0.5) * 260;
      const p = vertical ? new THREE.Vector3(line, 0, along) : new THREE.Vector3(along, 0, line);
      const d = p.distanceTo(playerPos);
      if (d > SPAWN_DIST * 0.6 && d < SPAWN_DIST * 1.6) {
        const v = new Vehicle('police', 'police');
        v.pos.copy(p);
        v.heading = Math.atan2(playerPos.x - p.x, playerPos.z - p.z);
        v.mesh.position.copy(p);
        this.scene.add(v.mesh);
        this.vehicles.vehicles.push(v);
        this.cruisers.push(v);
        return v;
      }
    }
    return null;
  }

  _retireCruiser(v) {
    this.scene.remove(v.mesh);
    const list = this.vehicles.vehicles;
    const i = list.indexOf(v);
    if (i >= 0) list.splice(i, 1);
    const j = this.cruisers.indexOf(v);
    if (j >= 0) this.cruisers.splice(j, 1);
  }

  _chase(v, dt, targetPos, targetDriving) {
    // Steer toward an intercepted point ahead of the target
    const tv = targetDriving ? targetDriving.vel : null;
    const lead = tv ? this._tmpB.copy(tv).multiplyScalar(0.4) : this._tmpB.set(0, 0, 0);
    const aimX = targetPos.x + lead.x;
    const aimZ = targetPos.z + lead.z;
    const dx = aimX - v.pos.x;
    const dz = aimZ - v.pos.z;
    const dist = Math.hypot(dx, dz);
    const desired = Math.atan2(dx, dz);
    let diff = desired - v.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    // Speed control: close in fast, ease off near the target so we don't
    // overshoot into giant orbit loops.
    const wantSpeed = dist < 16 ? 5 : dist < 45 ? 15 : 32;
    const sharpTurn = Math.abs(diff) > 1.5;
    const steer = THREE.MathUtils.clamp(diff * 2.2, -1, 1);
    const throttle = dist > 5 && v.speed < wantSpeed ? 1 : 0;
    const brake = v.speed > wantSpeed + 2 || (sharpTurn && v.speed > 8) ? 1 : 0;
    const drift = sharpTurn && v.speed > 11;

    v.updatePlayer(dt, { steer, throttle, brake, drift, sprint: false }, null);

    // Flap the light bar
    if (v.lightbar) {
      const on = Math.floor(this._time * 5) % 2 === 0;
      v.lightbar[0].material.emissiveIntensity = on ? 1.6 : 0.1;
      v.lightbar[1].material.emissiveIntensity = on ? 0.1 : 1.6;
    }

    // Building collision — crude: bounce off, keep chasing
    const hit = collideCircle(v.pos, v.mesh.userData.radius * 0.75, this.obstacles);
    if (hit) {
      const vn = v.vel.dot(hit);
      if (vn < 0) v.vel.addScaledVector(hit, -vn);
      v.heading += (Math.random() - 0.5) * 0.6;
    }
    v.pos.x = THREE.MathUtils.clamp(v.pos.x, -150, 150);
    v.pos.z = THREE.MathUtils.clamp(v.pos.z, -150, 150);
    return dist;
  }

  _time = 0;

  update(dt, playerPos, playerVehicle) {
    this._time += dt;
    this.lastCrime += dt;

    // Wanted decay
    if (this.wanted > 0 && this.lastCrime > DECAY_DELAY) {
      let near = false;
      for (const c of this.cruisers) {
        if (c.pos.distanceTo(playerPos) < EVADE_DIST * 0.6) { near = true; break; }
      }
      if (!near) {
        const before = this.stars;
        this.wanted = Math.max(0, this.wanted - DECAY_RATE * dt);
        if (this.stars !== before && this.onWantedChange) this.onWantedChange(this.stars);
      }
    }

    // Manage fleet size
    const want = this.stars > 0 ? this.stars * CRUISERS_PER_STAR + 1 : 0;
    while (this.cruisers.length < want) {
      if (!this._spawnCruiser(playerPos)) break;
    }
    while (this.cruisers.length > want) {
      this._retireCruiser(this.cruisers[this.cruisers.length - 1]);
    }

    // Siren
    const siren = this.stars > 0;
    if (siren !== this.sirenOn) {
      this.sirenOn = siren;
      this.audio.setSiren(siren);
    }

    // Chase behaviour + busted check
    let closest = Infinity;
    let closestCruiser = null;
    for (const c of [...this.cruisers]) {
      if (c.wrecked) { this._retireCruiser(c); continue; }
      const d = this._chase(c, dt, playerPos, playerVehicle);
      if (d < closest) { closest = d; closestCruiser = c; }
    }

    // Busted: on foot, wanted, and a cruiser has you cornered
    if (!playerVehicle && this.stars > 0) {
      const cornered = closest < 4.5 && (closestCruiser ? closestCruiser.speed < 4 : false);
      this.bustedTimer = cornered ? this.bustedTimer + dt : 0;
      if (this.bustedTimer > 1.6) {
        this.bustedTimer = 0;
        const fine = Math.floor((this.getCash ? this.getCash() : 0) * 0.5);
        this.wanted = 0;
        if (this.onWantedChange) this.onWantedChange(0);
        if (this.onBusted) this.onBusted(fine);
        for (const c of [...this.cruisers]) this._retireCruiser(c);
      }
    } else {
      this.bustedTimer = 0;
    }

    return { closest, stars: this.stars };
  }
}

export { MAX_WANTED };

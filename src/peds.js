import * as THREE from 'three';
import { Assets } from './assets.js';
import { roads, ROAD_HALF, GRID_N, collideCircle } from './city.js';

// Sidewalk life: rigged pedestrians strolling the footpaths and an animated
// street dog. Peds scatter (and switch to a run clip) when a horn blares or
// a vehicle bears down on them.

const SIDEWALK = ROAD_HALF + 1.1;

class Ped {
  // `core` peds haunt the central Thamel streets; others roam anywhere.
  constructor(scene, obstacles, core = false) {
    const { scene: model, rig } = Assets.cloneChar();
    this.model = model;
    this.rig = rig;
    this.model.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) o.castShadow = true; });
    scene.add(this.model);
    this.obstacles = obstacles;
    this.core = core;

    // Spawn on a random sidewalk, walking along its road
    this._newRoute(true);
    this.speed = 1.1 + Math.random() * 0.9;
    this.fleeTimer = 0;
    this.fleeDir = new THREE.Vector3();
    this.hitCd = 0;
    this.rig.play('Walk', { fade: 0 });
  }

  _newRoute(randomPos = false) {
    this.vertical = Math.random() < 0.5;
    // Central roads bordering the Thamel blocks
    const central = [roads[GRID_N - 1], roads[GRID_N], roads[GRID_N + 1]];
    const line = this.core && Math.random() < 0.8
      ? central[Math.floor(Math.random() * central.length)]
      : roads[Math.floor(Math.random() * roads.length)];
    const side = Math.random() < 0.5 ? -1 : 1;
    const off = line + side * SIDEWALK;
    this.dir = Math.random() < 0.5 ? 1 : -1;
    const along = roads[0] + Math.random() * (roads[roads.length - 1] - roads[0]);
    if (this.vertical) {
      this.pos = new THREE.Vector3(off, 0, randomPos ? along : (this.dir > 0 ? roads[0] : roads[roads.length - 1]));
    } else {
      this.pos = new THREE.Vector3(randomPos ? along : (this.dir > 0 ? roads[0] : roads[roads.length - 1]), 0, off);
    }
  }

  scatterFrom(pos) {
    if (this.fleeTimer > 0) return;
    this.fleeTimer = 1.4 + Math.random() * 0.8;
    const away = this.pos.clone().sub(pos);
    away.y = 0;
    if (away.lengthSq() < 0.01) away.set(1, 0, 0);
    this.fleeDir.copy(away.normalize());
  }

  update(dt) {
    this.hitCd = Math.max(0, this.hitCd - dt);
    let vx, vz;
    if (this.fleeTimer > 0) {
      this.fleeTimer -= dt;
      vx = this.fleeDir.x * 4.2;
      vz = this.fleeDir.z * 4.2;
      // Face away from threat
      this.model.rotation.y = Math.atan2(vx, vz);
      this.rig.play('Run');
    } else {
      const sp = this.speed;
      if (this.vertical) { vx = 0; vz = sp * this.dir; }
      else { vx = sp * this.dir; vz = 0; }
      this.model.rotation.y = this.vertical ? (this.dir > 0 ? 0 : Math.PI) : (this.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      this.rig.play('Walk', { speed: THREE.MathUtils.clamp(sp / 1.4, 0.8, 1.5) });
      // Reached the edge of town? turn around
      const L = roads[roads.length - 1] - 4;
      const a = this.vertical ? this.pos.z : this.pos.x;
      if (a > L) this.dir = -1;
      else if (a < -L) this.dir = 1;
      // Randomly switch routes at intersections
      if (Math.random() < dt * 0.06) this._newRoute(true);
    }

    this.pos.x += vx * dt;
    this.pos.z += vz * dt;
    collideCircle(this.pos, 0.45, this.obstacles);
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, -145, 145);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, -145, 145);

    this.rig.update(dt);
    this.model.position.copy(this.pos);
  }
}

// The classic Kathmandu street dog — animated Quaternius dog, wandering,
// napping, and bolting when you bear down on it.
class Dog {
  constructor(scene) {
    const { scene: model, rig } = Assets.cloneAnimal('Dog');
    this.model = model;
    this.rig = rig;
    this.model.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) o.castShadow = true; });
    scene.add(model);
    this.pos = new THREE.Vector3((Math.random() - 0.5) * 240, 0, (Math.random() - 0.5) * 240);
    this.heading = Math.random() * Math.PI * 2;
    this.speed = 0;
    this.idleTimer = Math.random() * 4;
    this.fleeTimer = 0;
    this.rig.play('Idle', { fade: 0 });
  }

  scatterFrom(pos) {
    this.fleeTimer = 1.6;
    const away = this.pos.clone().sub(pos);
    away.y = 0;
    if (away.lengthSq() > 0.01) this.heading = Math.atan2(away.x, away.z);
  }

  update(dt) {
    if (this.fleeTimer > 0) {
      this.fleeTimer -= dt;
      this.speed = 5.5;
      this.rig.play('Gallop', { speed: 1.2 });
    } else if (this.idleTimer > 0) {
      this.idleTimer -= dt;
      this.speed = 0;
      this.rig.play('Idle');
    } else {
      this.speed = 1.4;
      this.heading += (Math.random() - 0.5) * dt * 2;
      if (Math.random() < dt * 0.2) this.idleTimer = 1 + Math.random() * 4;
      this.rig.play('Walk');
    }
    this.pos.x += Math.sin(this.heading) * this.speed * dt;
    this.pos.z += Math.cos(this.heading) * this.speed * dt;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, -140, 140);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, -140, 140);

    this.rig.update(dt);
    this.model.position.copy(this.pos);
    this.model.rotation.y = this.heading;
  }
}

export class Peds {
  constructor(scene, obstacles, count = 16, dogs = 6) {
    this.peds = [];
    this.dogs = [];
    this.obstacles = obstacles;
    for (let i = 0; i < count; i++) this.peds.push(new Ped(scene, obstacles, i % 3 !== 2));
    for (let i = 0; i < dogs; i++) this.dogs.push(new Dog(scene));
    this.onPedBump = null; // () => void
  }

  // Horn blare / explosion near pos
  scare(pos, radius = 14) {
    for (const p of this.peds) {
      if (p.pos.distanceTo(pos) < radius) p.scatterFrom(pos);
    }
    for (const d of this.dogs) {
      if (d.pos.distanceTo(pos) < radius) d.scatterFrom(pos);
    }
  }

  update(dt, time, playerPos, playerSpeed) {
    for (const p of this.peds) {
      const d2 = (p.pos.x - playerPos.x) ** 2 + (p.pos.z - playerPos.z) ** 2;
      // Far peds: skip skinning + rendering entirely (walk continues on
      // resume; routes keep them sane when they come back into range)
      const vis = d2 < 100 * 100;
      if (p.model.visible !== vis) p.model.visible = vis;
      if (!vis) continue;
      // Fast vehicle bearing down -> jump aside
      if (playerSpeed > 8 && d2 < 4.5 * 4.5 && p.fleeTimer <= 0) {
        p.scatterFrom(playerPos);
      }
      p.update(dt);
    }
    for (const d of this.dogs) {
      const vis = d.pos.distanceToSquared(playerPos) < 100 * 100;
      if (d.model.visible !== vis) d.model.visible = vis;
      if (!vis) continue;
      if (playerSpeed > 10 && d.pos.distanceTo(playerPos) < 4) d.scatterFrom(playerPos);
      d.update(dt);
    }
  }

  // Push player out of peds; returns bumped ped (for comedy + small heat)
  collidePlayer(playerPos, playerRadius) {
    for (const p of this.peds) {
      const dx = playerPos.x - p.pos.x;
      const dz = playerPos.z - p.pos.z;
      const rr = 0.5 + playerRadius;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && p.hitCd <= 0) {
        const d = Math.sqrt(d2) || 0.01;
        playerPos.x = p.pos.x + (dx / d) * rr;
        playerPos.z = p.pos.z + (dz / d) * rr;
        p.hitCd = 1.2;
        p.scatterFrom(playerPos);
        return p;
      }
    }
    return null;
  }
}

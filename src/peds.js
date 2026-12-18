import * as THREE from 'three';
import { Assets } from './assets.js';
import { roads, ROAD_HALF, GRID_N, SPACING, collideCircle } from './city.js';

// Sidewalk life: rigged pedestrians strolling the footpaths and an animated
// street dog. Peds scatter (and switch to a run clip) when a horn blares or
// a vehicle bears down on them.

const SIDEWALK = ROAD_HALF + 1.1;
// Temple-square centre (same formula as city.js — between the middle roads)
const PLAZA = roads[Math.floor(roads.length / 2)] + SPACING / 2;
const PLAZA_R = 15; // stroll radius inside the temple square

class Ped {
  // `core` peds haunt the central Thamel streets; others roam anywhere.
  // `plaza` peds wander the temple square instead of the sidewalks — the
  // hero space used to read dead because nobody ever set foot on it.
  constructor(scene, obstacles, core = false, plaza = false, kora = false) {
    const { scene: model, rig } = Assets.cloneChar();
    this.model = model;
    this.rig = rig;
    this.model.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) o.castShadow = true; });
    scene.add(this.model);
    this.obstacles = obstacles;
    this.core = core;
    this.plaza = plaza;
    this.kora = kora;
    // Pilgrims hold their own circuit radius between the plinth (~8m) and
    // the square's mid apron; each walks the whole day at their own pace.
    this.koraR = 10.5 + Math.random() * 3.2;
    this.koraA = Math.random() * Math.PI * 2;
    this.koraSp = (0.55 + Math.random() * 0.6) / this.koraR; // rad/s

    // Spawn on a random sidewalk, walking along its road
    this._newRoute(true);
    this.speed = 1.1 + Math.random() * 0.9;
    this.fleeTimer = 0;
    this.fleeDir = new THREE.Vector3();
    this.hitCd = 0;
    // Window-shopping pause: road peds stop for a few seconds now and then
    // (a street where everyone marches nonstop reads as a conveyor belt)
    this.pause = 0;
    this.rig.play('Walk', { fade: 0 });
  }

  _newRoute(randomPos = false) {
    if (this.kora) {
      this.pos = new THREE.Vector3(
        PLAZA + Math.cos(this.koraA) * this.koraR, 0,
        PLAZA + Math.sin(this.koraA) * this.koraR);
      // a increasing walks CLOCKWISE from above (a=0 -> +x, a=90° -> +z);
      // tangent velocity is (-sin a, cos a) and heading h must satisfy
      // (sin h, cos h) = (-sin a, cos a) -> h = -a.
      this.heading = -this.koraA;
      return;
    }
    if (this.plaza) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * PLAZA_R * 0.8;
      this.pos = new THREE.Vector3(PLAZA + Math.cos(a) * r, 0, PLAZA + Math.sin(a) * r);
      this.heading = Math.random() * Math.PI * 2;
      return;
    }
    this.vertical = Math.random() < 0.5;
    // Central roads bordering the Thamel blocks
    const central = [roads[GRID_N - 1], roads[GRID_N], roads[GRID_N + 1]];
    const line = this.core && Math.random() < 0.8
      ? central[Math.floor(Math.random() * central.length)]
      : roads[Math.floor(Math.random() * roads.length)];
    const side = Math.random() < 0.5 ? -1 : 1;
    const off = line + side * SIDEWALK;
    this.dir = Math.random() < 0.5 ? 1 : -1;
    // Core peds haunt the central ~170m (the Thamel stretch) so the streets
    // people actually see read inhabited; spread over the whole 368m grid
    // they averaged one pedestrian per ~60m of sidewalk — dead.
    const minA = this.core ? -85 : roads[0];
    const maxA = this.core ? 85 : roads[roads.length - 1];
    const along = minA + Math.random() * (maxA - minA);
    if (this.vertical) {
      this.pos = new THREE.Vector3(off, 0, randomPos ? along : (this.dir > 0 ? minA : maxA));
    } else {
      this.pos = new THREE.Vector3(randomPos ? along : (this.dir > 0 ? minA : maxA), 0, off);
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
    } else if (this.kora) {
      // Pilgrim circuit: hold radius, drift along the ring, gently relax
      // back onto the worn path when nudged off it by collisions.
      const px0 = this.pos.x - PLAZA, pz0 = this.pos.z - PLAZA;
      const r0 = Math.hypot(px0, pz0) || 0.001;
      // After a flee (or a collision shove) resync the circuit angle to
      // where the ped actually stands — otherwise they snap-teleport back.
      const a0 = Math.atan2(pz0, px0);
      let d = a0 - this.koraA;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) > 0.5 || Math.abs(r0 - this.koraR) > 1.5) this.koraA = a0;
      this.koraA += this.koraSp * dt;
      const px = this.pos.x - PLAZA, pz = this.pos.z - PLAZA;
      const r = Math.hypot(px, pz) || 0.001;
      const err = this.koraR - r;
      // relax radius toward the ring at ~0.5 m/s of correction
      const nr = r + THREE.MathUtils.clamp(err, -0.5 * dt, 0.5 * dt);
      const cs = Math.cos(this.koraA), sn = Math.sin(this.koraA);
      this.pos.x = PLAZA + cs * nr;
      this.pos.z = PLAZA + sn * nr;
      this.heading = -this.koraA;
      this.model.rotation.y = this.heading;
      this.rig.play('Walk', { speed: THREE.MathUtils.clamp(this.koraSp * this.koraR / 1.4, 0.5, 1.1) });
      vx = vz = 0; // position driven directly above
    } else if (this.pause > 0 && !this.plaza) {
      // Window-shopping pause — stand still, look around
      this.pause -= dt;
      vx = vz = 0;
      this.rig.play('Idle');
    } else if (this.plaza) {
      // Temple-square stroll: gentle meander, stop to look at the stupa
      if (this.pause > 0) {
        this.pause -= dt;
        vx = vz = 0;
        this.rig.play('Idle');
      } else {
        const sp = this.speed * 0.8;
        this.heading += (Math.random() - 0.5) * dt * 1.6;
        vx = Math.sin(this.heading) * sp;
        vz = Math.cos(this.heading) * sp;
        this.model.rotation.y = this.heading;
        this.rig.play('Walk', { speed: 0.9 });
        if (Math.random() < dt * 0.22) this.pause = 1.5 + Math.random() * 4;
      }
      // Steer back toward the square if wandering out of it
      const dx = this.pos.x - PLAZA, dz = this.pos.z - PLAZA;
      if (Math.abs(dx) > PLAZA_R || Math.abs(dz) > PLAZA_R) {
        this.heading = Math.atan2(-dx, -dz);
      }
    } else {
      const sp = this.speed;
      if (this.vertical) { vx = 0; vz = sp * this.dir; }
      else { vx = sp * this.dir; vz = 0; }
      this.model.rotation.y = this.vertical ? (this.dir > 0 ? 0 : Math.PI) : (this.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      this.rig.play('Walk', { speed: THREE.MathUtils.clamp(sp / 1.4, 0.8, 1.5) });
      // Reached the edge of town? turn around
      // turn around at the ped's own stretch (core peds stay central)
      const a = this.vertical ? this.pos.z : this.pos.x;
      if (a > 85) this.dir = -1;
      else if (a < -85) this.dir = 1;
      // Randomly switch routes at intersections; occasionally just stop and
      // window-shop for a few seconds
      if (Math.random() < dt * 0.06) this._newRoute(true);
      if (Math.random() < dt * 0.05) this.pause = 1.5 + Math.random() * 4.5;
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
    // ~a fifth of the crowd strolls the temple square instead of sidewalks;
    // most of those are KORA PILGRIMS — an orderly clockwise circuit around
    // the stupa (fb1 evidence: the hero square read as an empty brick apron
    // with people drifting aimlessly; a real kora is a flowing circle).
    const plazaCount = Math.max(4, Math.round(count * 0.18));
    const koraCount = Math.max(3, Math.round(plazaCount * 0.6));
    for (let i = 0; i < count; i++) {
      const plaza = i < plazaCount;
      const kora = plaza && i < koraCount;
      this.peds.push(new Ped(scene, obstacles, i % 3 !== 2, plaza, kora));
    }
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

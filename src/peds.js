import * as THREE from 'three';
import { buildFigure } from './vehicles.js';
import { roads, ROAD_HALF, collideCircle } from './city.js';

// Sidewalk life: pedestrians strolling the footpaths and street dogs.
// Peds scatter when a horn blares or a vehicle bear down on them.
// All original characters — office uncles, aunties, school kids, tourists.

const SIDEWALK = ROAD_HALF + 1.1;

const OUTFITS = [
  { shirt: 0x2a9d8f, pants: 0x35404f, helmet: null },               // office kurta-ish
  { shirt: 0xe9c46a, pants: 0x6d597a, helmet: null },
  { shirt: 0xb56576, pants: 0x2a2a35, helmet: null },
  { shirt: 0x6d9dc5, pants: 0x4a4e69, helmet: null },
  { shirt: 0xf4a261, pants: 0x3d405b, helmet: null },               // school uniform vibe
  { shirt: 0x84a98c, pants: 0x35404f, helmet: null },
  { shirt: 0xe63946, pants: 0x2a2a35, helmet: null },
];

class Ped {
  constructor(scene, obstacles) {
    const outfit = OUTFITS[Math.floor(Math.random() * OUTFITS.length)];
    const fig = buildFigure({ shirt: outfit.shirt, pants: outfit.pants, helmet: null, scale: 0.95 });
    this.model = fig.group;
    this.model.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.arms = fig.arms;
    this.legs = fig.legs;
    this.torso = fig.torso;
    scene.add(this.model);
    this.obstacles = obstacles;

    // Spawn on a random sidewalk, walking along its road
    this._newRoute(true);
    this.speed = 1.1 + Math.random() * 0.9;
    this.phase = Math.random() * 10;
    this.fleeTimer = 0;
    this.fleeDir = new THREE.Vector3();
    this.hitCd = 0;
  }

  _newRoute(randomPos = false) {
    this.vertical = Math.random() < 0.5;
    const line = roads[Math.floor(Math.random() * roads.length)];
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

  update(dt, time) {
    this.hitCd = Math.max(0, this.hitCd - dt);
    let vx, vz;
    if (this.fleeTimer > 0) {
      this.fleeTimer -= dt;
      vx = this.fleeDir.x * 4.2;
      vz = this.fleeDir.z * 4.2;
      // Face away from threat
      this.model.rotation.y = Math.atan2(vx, vz);
    } else {
      const sp = this.speed;
      if (this.vertical) { vx = 0; vz = sp * this.dir; }
      else { vx = sp * this.dir; vz = 0; }
      this.model.rotation.y = this.vertical ? (this.dir > 0 ? 0 : Math.PI) : (this.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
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

    // Walk animation
    const moving = Math.hypot(vx, vz);
    this.phase += dt * (2 + moving * 1.8);
    const sw = Math.sin(this.phase * 4) * Math.min(1, moving / 2.5) * 0.55;
    this.legs[0].rotation.x = sw;
    this.legs[1].rotation.x = -sw;
    this.arms[0].rotation.x = -sw * 0.8;
    this.arms[1].rotation.x = sw * 0.8;
    if (this.fleeTimer > 0) {
      this.arms[0].rotation.x = -2.4; // panic arms up!
      this.arms[1].rotation.x = -2.4;
    }

    this.model.position.copy(this.pos);
  }
}

const DOG_COLORS = [0x8a6a4f, 0x4a403a, 0xc9b18a, 0x2f2f2f];

class Dog {
  constructor(scene) {
    const g = new THREE.Group();
    const fur = new THREE.MeshToonMaterial({ color: DOG_COLORS[Math.floor(Math.random() * DOG_COLORS.length)] });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.3, 0.8), fur);
    body.position.y = 0.38;
    g.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.3), fur);
    head.position.set(0, 0.52, 0.5);
    g.add(head);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.16), fur);
    snout.position.set(0, 0.46, 0.68);
    g.add(snout);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.3), fur);
    tail.position.set(0, 0.5, -0.48);
    tail.rotation.x = 0.6;
    g.add(tail);
    const legGeo = new THREE.BoxGeometry(0.08, 0.28, 0.08);
    this.legs = [];
    for (const [x, z] of [[-0.12, 0.28], [0.12, 0.28], [-0.12, -0.28], [0.12, -0.28]]) {
      const leg = new THREE.Mesh(legGeo, fur);
      leg.position.set(x, 0.14, z);
      g.add(leg);
      this.legs.push(leg);
    }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.model = g;
    scene.add(g);
    this.pos = new THREE.Vector3((Math.random() - 0.5) * 240, 0, (Math.random() - 0.5) * 240);
    this.heading = Math.random() * Math.PI * 2;
    this.speed = 0;
    this.idleTimer = Math.random() * 4;
    this.fleeTimer = 0;
    this.phase = Math.random() * 10;
  }

  scatterFrom(pos) {
    this.fleeTimer = 1.6;
    const away = this.pos.clone().sub(pos);
    away.y = 0;
    if (away.lengthSq() > 0.01) this.heading = Math.atan2(away.x, away.z);
  }

  update(dt, time) {
    if (this.fleeTimer > 0) {
      this.fleeTimer -= dt;
      this.speed = 5.5;
    } else if (this.idleTimer > 0) {
      this.idleTimer -= dt;
      this.speed = 0;
    } else {
      this.speed = 1.4;
      this.heading += (Math.random() - 0.5) * dt * 2;
      if (Math.random() < dt * 0.2) this.idleTimer = 1 + Math.random() * 4;
    }
    this.pos.x += Math.sin(this.heading) * this.speed * dt;
    this.pos.z += Math.cos(this.heading) * this.speed * dt;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, -140, 140);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, -140, 140);

    this.model.position.copy(this.pos);
    this.model.rotation.y = this.heading;
    const sw = this.speed > 0 ? Math.sin(time * 12 + this.phase) * 0.5 : 0;
    this.legs.forEach((leg, i) => { leg.rotation.x = i % 2 === 0 ? sw : -sw; });
    if (this.fleeTimer > 0) this.model.position.y = Math.abs(Math.sin(time * 16)) * 0.15;
  }
}

export class Peds {
  constructor(scene, obstacles, count = 16, dogs = 6) {
    this.peds = [];
    this.dogs = [];
    this.obstacles = obstacles;
    for (let i = 0; i < count; i++) this.peds.push(new Ped(scene, obstacles));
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
      // Fast vehicle bearing down -> jump aside
      if (playerSpeed > 8 && p.pos.distanceTo(playerPos) < 4.5 && p.fleeTimer <= 0) {
        p.scatterFrom(playerPos);
      }
      p.update(dt, time);
    }
    for (const d of this.dogs) {
      if (playerSpeed > 10 && d.pos.distanceTo(playerPos) < 4) d.scatterFrom(playerPos);
      d.update(dt, time);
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

import * as THREE from 'three';
import { collideCircle, roads, ROAD_HALF } from './city.js';
import { Assets } from './assets.js';

export class Cow {
  constructor(scene, x, z) {
    const { scene: model, rig } = Assets.cloneAnimal('Cow');
    this.mesh = model;
    this.rig = rig;
    this.mesh.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) o.castShadow = true; });
    this.mesh.userData.radius = 1.0;
    scene.add(this.mesh);
    this.pos = new THREE.Vector3(x, 0, z);
    this.heading = Math.random() * Math.PI * 2;
    this.speed = 0;
    this.idleTimer = 1 + Math.random() * 3;
    this.startleTimer = 0;
    this.rig.play('Idle', { fade: 0 });
  }

  update(dt, time) {
    // Wander: idle (often eating), then pick a direction and stroll
    if (this.startleTimer > 0) {
      this.startleTimer -= dt;
      this.speed = 3.2;
      this.heading += dt * 4 * Math.sin(time * 20); // panicked zig-zag
      this.rig.play('Gallop', { speed: 1.3 });
    } else if (this.idleTimer > 0) {
      this.idleTimer -= dt;
      this.speed = 0;
      this.rig.play(Math.random() < 0.4 ? 'Eating' : 'Idle', { speed: 0.9 });
    } else {
      this.speed = 0.9;
      this.heading += (Math.random() - 0.5) * dt * 1.2;
      if (Math.random() < dt * 0.15) this.idleTimer = 2 + Math.random() * 5;
      this.rig.play('Walk', { speed: 1.1 });
    }

    this.pos.x += Math.sin(this.heading) * this.speed * dt;
    this.pos.z += Math.cos(this.heading) * this.speed * dt;

    // Stay in the world; bounce heading inward. s44: ±140 -> the grown
    // city bound (was stale after the 11x11 expansion).
    const LIM = roads[roads.length - 1] + 8;
    if (Math.abs(this.pos.x) > LIM || Math.abs(this.pos.z) > LIM) {
      this.pos.x = THREE.MathUtils.clamp(this.pos.x, -LIM, LIM);
      this.pos.z = THREE.MathUtils.clamp(this.pos.z, -LIM, LIM);
      this.heading = Math.atan2(-this.pos.x, -this.pos.z) + (Math.random() - 0.5);
    }

    this.rig.update(dt);
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.heading;
  }

  startle() {
    this.startleTimer = 1.6;
  }
}

const _v = new THREE.Vector3();

export class Cows {
  constructor(scene, obstacles, count = 9) {
    this.cows = [];
    this.obstacles = obstacles;
    for (let i = 0; i < count; i++) {
      // s44: cows now spawn ON road lines across the whole city (±215) —
      // the old ±120 scatter put every cow inside the pre-expansion bounds,
      // and the ±140 wander clamp (below) kept them there. A cow broadside
      // across an outer road is exactly the mayhem the game is for.
      const vertical = Math.random() < 0.5;
      const line = roads[Math.floor(Math.random() * roads.length)] + (Math.random() - 0.5) * ROAD_HALF * 1.6;
      const along = (Math.random() - 0.5) * 430;
      const x = vertical ? line : along;
      const z = vertical ? along : line;
      this.cows.push(new Cow(scene, x, z));
    }
  }

  update(dt, time) {
    for (const c of this.cows) {
      c.update(dt, time);
      collideCircle(c.pos, 0.6, this.obstacles);
    }
  }

  // Returns the cow hit or null; startles it and shoves the player position out.
  collidePlayer(playerPos, playerRadius) {
    for (const c of this.cows) {
      const dx = playerPos.x - c.pos.x;
      const dz = playerPos.z - c.pos.z;
      const rr = c.mesh.userData.radius + playerRadius;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) {
        const d = Math.sqrt(d2) || 0.001;
        playerPos.x = c.pos.x + (dx / d) * rr;
        playerPos.z = c.pos.z + (dz / d) * rr;
        c.startle();
        return c;
      }
    }
    return null;
  }
}

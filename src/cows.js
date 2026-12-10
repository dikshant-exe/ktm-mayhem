import * as THREE from 'three';
import { collideCircle } from './city.js';

function buildCow() {
  const g = new THREE.Group();
  const hide = new THREE.MeshToonMaterial({ color: 0xf5f0e6 });
  const patch = new THREE.MeshToonMaterial({ color: 0x4a403a });
  const hornMat = new THREE.MeshToonMaterial({ color: 0xd9d0c0 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 1.6), hide);
  body.position.y = 0.95;
  g.add(body);
  const spot1 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.4, 0.6), patch);
  spot1.position.set(0, 1.05, -0.35);
  g.add(spot1);
  const spot2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 0.5), patch);
  spot2.position.set(0.2, 0.85, 0.3);
  g.add(spot2);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.5), hide);
  head.position.set(0, 1.35, 0.95);
  g.add(head);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.28, 0.2), new THREE.MeshToonMaterial({ color: 0xe8a9b8 }));
  snout.position.set(0, 1.2, 1.22);
  g.add(snout);
  for (const sx of [-0.28, 0.28]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 6), hornMat);
    horn.position.set(sx, 1.65, 0.95);
    g.add(horn);
  }
  const legGeo = new THREE.BoxGeometry(0.18, 0.6, 0.18);
  const legs = [];
  for (const [x, z] of [[-0.32, 0.55], [0.32, 0.55], [-0.32, -0.55], [0.32, -0.55]]) {
    const leg = new THREE.Mesh(legGeo, hide);
    leg.position.set(x, 0.3, z);
    g.add(leg);
    legs.push(leg);
  }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), hide);
  tail.position.set(0, 1.0, -0.85);
  tail.rotation.x = 0.4;
  g.add(tail);

  g.userData.legs = legs;
  g.userData.radius = 1.0;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export class Cow {
  constructor(scene, x, z) {
    this.mesh = buildCow();
    scene.add(this.mesh);
    this.pos = new THREE.Vector3(x, 0, z);
    this.heading = Math.random() * Math.PI * 2;
    this.speed = 0;
    this.idleTimer = 1 + Math.random() * 3;
    this.startleTimer = 0;
    this.wobblePhase = Math.random() * 10;
  }

  update(dt, time) {
    // Wander: idle, then pick a direction and stroll
    if (this.startleTimer > 0) {
      this.startleTimer -= dt;
      this.speed = 3.2;
      this.heading += dt * 4 * Math.sin(time * 20); // panicked zig-zag
    } else if (this.idleTimer > 0) {
      this.idleTimer -= dt;
      this.speed = 0;
    } else {
      this.speed = 0.9;
      this.heading += (Math.random() - 0.5) * dt * 1.2;
      if (Math.random() < dt * 0.15) this.idleTimer = 2 + Math.random() * 5;
    }

    this.pos.x += Math.sin(this.heading) * this.speed * dt;
    this.pos.z += Math.cos(this.heading) * this.speed * dt;

    // Stay in the world; bounce heading inward
    const LIM = 140;
    if (Math.abs(this.pos.x) > LIM || Math.abs(this.pos.z) > LIM) {
      this.pos.x = THREE.MathUtils.clamp(this.pos.x, -LIM, LIM);
      this.pos.z = THREE.MathUtils.clamp(this.pos.z, -LIM, LIM);
      this.heading = Math.atan2(-this.pos.x, -this.pos.z) + (Math.random() - 0.5);
    }

    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.heading;
    if (this.startleTimer > 0) {
      this.mesh.position.y = Math.abs(Math.sin(time * 14)) * 0.4; // hop
    }
    // Leg waddle
    const sw = this.speed > 0 ? Math.sin(time * 8 + this.wobblePhase) * 0.35 : 0;
    this.mesh.userData.legs.forEach((leg, i) => {
      leg.rotation.x = i % 2 === 0 ? sw : -sw;
    });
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
      // Spread cows around town, avoid the exact center plaza
      const x = (Math.random() - 0.5) * 240;
      const z = (Math.random() - 0.5) * 240;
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

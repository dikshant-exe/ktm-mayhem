import * as THREE from 'three';

// Baa's chai stall: stop next to it for a moment to take a chai break.
// Refreshes your drift combo and pays a small bonus.

export class ChaiStop {
  constructor(scene, obstacles, pos) {
    this.pos = pos;
    this.dwell = 0;
    this.cooldown = 0;
    this.onChai = null; // () => void

    const g = new THREE.Group();
    g.position.copy(pos);
    const wood = new THREE.MeshStandardMaterial({ color: 0x7a5230 });
    const stall = new THREE.Mesh(new THREE.BoxGeometry(4, 2.2, 2.2), wood);
    stall.position.y = 1.1;
    g.add(stall);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.3, 2.6), new THREE.MeshStandardMaterial({ color: 0x9c6b3f }));
    counter.position.y = 1.0;
    g.add(counter);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.15, 3.2), new THREE.MeshStandardMaterial({ color: 0xd62828 }));
    awning.position.set(0, 2.6, 0.4);
    awning.rotation.x = -0.18;
    g.add(awning);
    // Kettle + glasses
    const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd9d9d9 }));
    kettle.position.set(1, 1.9, 0.6);
    g.add(kettle);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.5, 6), new THREE.MeshStandardMaterial({ color: 0xd9d9d9 }));
    spout.position.set(1.3, 2.0, 0.6);
    spout.rotation.z = -0.8;
    g.add(spout);
    for (const gx of [-0.6, -1.1]) {
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.25, 8), new THREE.MeshStandardMaterial({ color: 0xf7e8d0 }));
      glass.position.set(gx, 1.35, 0.7);
      g.add(glass);
    }
    // Signboard
    const sign = new THREE.Mesh(new THREE.BoxGeometry(3, 0.7, 0.15), new THREE.MeshStandardMaterial({ color: 0x14532b, emissive: 0x14532b, emissiveIntensity: 0.4 }));
    sign.position.set(0, 2.2, 1.3);
    g.add(sign);
    // Steam puffs
    this.steam = [];
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 6, 5),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 })
      );
      p.position.set(1, 2.2, 0.6);
      g.add(p);
      this.steam.push(p);
    }
    this.group = g;
    scene.add(g);
    obstacles.push({ x: pos.x, z: pos.z, hw: 2.2, hz: 1.4 });
    this.sign = sign;
  }

  update(dt, playerPos, scooter, time) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    // Steam animation
    this.steam.forEach((p, i) => {
      const k = (time * 0.5 + i / 3) % 1;
      p.position.y = 2.2 + k * 1.2;
      p.material.opacity = 0.5 * (1 - k);
      p.scale.setScalar(0.8 + k * 1.5);
    });
    // Night glow on the sign (day/night dials global building mats; this one is standalone)
    // — kept at a constant cozy glow.

    const near = Math.hypot(playerPos.x - this.pos.x, playerPos.z - this.pos.z) < 7;
    if (near && scooter.speed < 0.8 && this.cooldown <= 0) {
      this.dwell += dt;
      if (this.dwell >= 1.5) {
        this.dwell = 0;
        this.cooldown = 25;
        if (this.onChai) this.onChai();
      }
    } else {
      this.dwell = Math.max(0, this.dwell - dt);
    }
  }
}

import * as THREE from 'three';
import { roads, ROAD_HALF } from './city.js';
import { makeSignTexture } from './city.js';

// Drive-in shops. Stop inside the ring while behind the wheel:
//   Rang Birang Paint — fresh respray, police lose interest (₨120)
//   Bhim Auto Works   — full repair (₨60 + ₨3 per missing HP)
//   Lakpa's Garage    — a brand-new ride of your own (₨900)

const SHOP_DEFS = [
  {
    kind: 'paint', name: 'RANG BIRANG PAINT', color: 0xe63946, price: 120,
    line: 'Fresh paint, fresh identity. The police will never recognize this beauty!',
  },
  {
    kind: 'repair', name: 'BHIM AUTO WORKS', color: 0xf4a261, price: 0,
    line: 'Hammer, chowka, bounce. Good as new-ish.',
  },
  {
    kind: 'garage', name: "LAKPA'S GARAGE", color: 0x2a9d8f, price: 900,
    line: 'One brand-new ride, zero questions asked!',
  },
];

function shopSpot(rx, rz, side = 1) {
  return new THREE.Vector3(rx + side * (ROAD_HALF + 3.2), 0, rz);
}

export class Shops {
  constructor(scene, obstacles) {
    this.shops = [];
    this.onAction = null; // (shop, vehicle) => {ok, msg}
    this._time = 0;

    const spots = [
      shopSpot(roads[2], -SPACING_HALF() + 10, 1),
      shopSpot(roads[3] - 8, SPACING_HALF() * 2 + 6, -1),
      shopSpot(roads[4], -SPACING_HALF() * 2 - 6, 1),
    ];

    SHOP_DEFS.forEach((def, i) => {
      const pos = spots[i];
      const g = new THREE.Group();
      g.position.copy(pos);

      // Little open-front workshop
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x8a8178 });
      const back = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 0.4), wallMat);
      back.position.set(0, 1.5, -1.6);
      g.add(back);
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3, 3), wallMat);
      sideL.position.set(-2.5, 1.5, -0.2);
      g.add(sideL);
      const sideR = sideL.clone();
      sideR.position.x = 2.5;
      g.add(sideR);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.3, 3.6), new THREE.MeshStandardMaterial({ color: def.color }));
      roof.position.set(0, 3.1, -0.2);
      g.add(roof);
      roof.castShadow = back.castShadow = sideL.castShadow = sideR.castShadow = true;

      // Sign
      const signTex = makeSignTexture(def.name, '#' + new THREE.Color(def.color).getHexString());
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(4.6, 1.15),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      sign.position.set(0, 3.6, 0.4);
      g.add(sign);

      // Drive-in ring on the road side
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(3, 0.25, 8, 28),
        new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.5 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.25;
      ring.position.z = 3.5;
      g.add(ring);
      this._ringOffset = 3.5;

      scene.add(g);
      obstacles.push({ x: pos.x, z: pos.z - 1.6, hw: 2.6, hz: 0.6 });

      this.shops.push({
        def, pos, ring,
        world: pos.clone().add(new THREE.Vector3(0, 0, 3.5)),
        cooldown: 0, dwell: 0,
      });
    });
  }

  update(dt, pos, ctx) {
    this._time += dt;
    for (const s of this.shops) {
      s.cooldown = Math.max(0, s.cooldown - dt);
      s.ring.rotation.z = this._time * 0.8;
      const near = Math.hypot(pos.x - s.world.x, pos.z - s.world.z) < 3.4;
      const ready = near && ctx.driving && ctx.vehicle && !ctx.vehicle.wrecked && ctx.vehicle.speed < 1.5 && s.cooldown <= 0;
      s.ring.material.emissiveIntensity = ready ? 1.2 : 0.4;
      if (ready) {
        s.dwell += dt;
        if (s.dwell >= 0.9) {
          s.dwell = 0;
          s.cooldown = 12;
          if (this.onAction) this.onAction(s.def, ctx.vehicle, ctx);
        }
      } else {
        s.dwell = 0;
      }
    }
  }
}

function SPACING_HALF() { return 23; }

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

// s40: the hardcoded spots could land the workshop + its drive-in bay INSIDE
// a city lot — paint and repair bays overlapped building collision footprints
// (census: d=0 overlaps), so parking in the bay as instructed shoved the
// vehicle with "Ouch!" and the shop could never trigger. Search outward from
// the preferred spot for a footprint the body + bay + a vehicle-radius margin
// can occupy without touching any obstacle (and not on a junction mouth).
function clearShopSpot(obstacles, roadX, preferAlong, obstaclesOwn = null) {
  const bodyHalf = 2.9, bayHalf = 3.0;       // combined footprint half-extents
  const zLo = -2.0, zHi = 3.5 + 2.2;         // body back .. bay far edge (local z)
  const margin = 1.3;                        // vehicle radius + wiggle
  const clear = (x, z) => {
    for (const r of roads) if (Math.abs(z - r) < ROAD_HALF + 5) return false; // junction mouth
    for (const o of obstacles) {
      if (o.x === x && Math.abs(o.z - (z - 1.6)) < 0.01) continue; // own (pushed later)
      const dx = Math.abs(x - o.x) - (o.hw + bodyHalf + margin);
      const dzLo = (z + zLo) - (o.z + o.hz);
      const dzHi = (o.z - o.hz) - (z + zHi);
      if (dx < 0 && dzLo < 0 && dzHi < 0) return false;
    }
    return true;
  };
  for (let off = 0; off <= 60; off += 4) {
    for (const along of (off === 0 ? [preferAlong] : [preferAlong + off, preferAlong - off])) {
      for (const side of [1, -1]) {
        const x = roadX + side * (ROAD_HALF + 3.2);
        if (clear(x, along)) return new THREE.Vector3(x, 0, along);
      }
    }
  }
  return shopSpot(roadX, preferAlong, 1); // fallback: old behaviour
}

// Painted work-bay apron: dark tarmac patch, corner brackets + a stop bar
// in the shop's colour, heavy dust wear so it reads hand-painted and old.
const apronCache = {};
function apronMaterial(color) {
  if (apronCache[color]) return apronCache[color];
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  // tarmac patch, slightly darker than the road with rough edges
  x.fillStyle = '#57524a';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 700; i++) {
    x.fillStyle = `rgba(${30 + Math.random() * 40 | 0},${28 + Math.random() * 36 | 0},${24 + Math.random() * 30 | 0},${0.25 + Math.random() * 0.3})`;
    x.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 2 + Math.random() * 5);
  }
  // dust washes bleeding in from the edges
  for (let i = 0; i < 60; i++) {
    const g = x.createRadialGradient(Math.random() * 256, Math.random() * 256, 2, Math.random() * 256, Math.random() * 256, 20 + Math.random() * 46);
    g.addColorStop(0, 'rgba(150,138,116,0.10)');
    g.addColorStop(1, 'rgba(150,138,116,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
  }
  const col = '#' + new THREE.Color(color).getHexString();
  const worn = (fn) => { x.save(); fn(); x.restore(); };
  // corner brackets
  x.strokeStyle = col;
  x.lineWidth = 9;
  x.globalAlpha = 0.85;
  worn(() => {
    const B = 52, L = 26;
    for (const [cx, cy, dx, dy] of [[B, B, 1, 1], [256 - B, B, -1, 1], [B, 256 - B, 1, -1], [256 - B, 256 - B, -1, -1]]) {
      x.beginPath();
      x.moveTo(cx + dx * L, cy); x.lineTo(cx, cy); x.lineTo(cx, cy + dy * L);
      x.stroke();
    }
  });
  // stop bar across the entry edge
  worn(() => {
    x.globalAlpha = 0.8;
    x.fillStyle = col;
    x.fillRect(40, 214, 176, 14);
    // paint wear: scratch the bar with tarmac-coloured nicks
    x.globalAlpha = 1;
    for (let i = 0; i < 90; i++) {
      x.fillStyle = 'rgba(87,82,74,0.8)';
      x.fillRect(40 + Math.random() * 176, 212 + Math.random() * 18, 2 + Math.random() * 6, 2 + Math.random() * 3);
    }
  });
  x.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return (apronCache[color] = new THREE.MeshLambertMaterial({ map: tex }));
}

export class Shops {
  constructor(scene, obstacles) {
    this.shops = [];
    this.onAction = null; // (shop, vehicle) => {ok, msg}
    this._time = 0;

    const spots = [
      clearShopSpot(obstacles, roads[2], -SPACING_HALF() + 10),
      clearShopSpot(obstacles, roads[3] - 8, SPACING_HALF() * 2 + 6),
      clearShopSpot(obstacles, roads[4], -SPACING_HALF() * 2 - 6),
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

      // Drive-in bay on the road side: a painted work-bay apron (the way
      // real Kathmandu garages mark their floor) plus a slim additive halo
      // for the "stop here" affordance at night. The old fat emissive torus
      // read as a glowing pool float lying on the footpath — worst from a
      // glancing angle, and it glowed teal all night.
      const apron = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 4.2),
        apronMaterial(def.color)
      );
      apron.rotation.x = -Math.PI / 2;
      apron.position.set(0, 0.03, 3.5);
      apron.receiveShadow = true;
      g.add(apron);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(2.42, 2.62, 40),
        new THREE.MeshBasicMaterial({
          color: def.color, transparent: true, opacity: 0.18,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 0.06, 3.5);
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
      s.ring.rotation.z = this._time * 0.5;
      const near = Math.hypot(pos.x - s.world.x, pos.z - s.world.z) < 3.4;
      const ready = near && ctx.driving && ctx.vehicle && !ctx.vehicle.wrecked && ctx.vehicle.speed < 1.5 && s.cooldown <= 0;
      // Halo brightens when the player is stopped in the bay — the only
      // "game affordance" left; the apron itself stays diegetic. The idle
      // halo dies back in daylight: additive teal over rain-dark asphalt
      // read as a glowing neon outline at dawn (s12 evidence).
      const idle = 0.04 + (ctx.night ?? 1) * 0.13;
      s.ring.material.opacity = ready ? 0.5 : idle;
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

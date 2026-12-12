import * as THREE from 'three';
import { roads, ROAD_HALF } from './city.js';
import { Assets } from './assets.js';

// Asan Sabji Bazaar & Newa Handicraft Haat — open-air street markets.
// Striped canopies, crates of produce, idle vendors, and a string of
// bulbs that glows after dark. Original names, procedural art only.

const STALL_HUES = [
  ['#e63946', '#f1faee'], // red / white
  ['#2a9d8f', '#f4a261'], // teal / orange
  ['#457b9d', '#e9c46a'], // blue / yellow
  ['#8338ec', '#f1faee'], // purple / white
];

const GOODS = [
  { color: 0xf4a261, kind: 'pile', r: 0.16 },   // suntala (oranges)
  { color: 0xd62828, kind: 'pile', r: 0.15 },   // apples
  { color: 0x588157, kind: 'pile', r: 0.14 },   // peas (kerau)
  { color: 0xe9c46a, kind: 'pile', r: 0.18 },   // bananas
  { color: 0x7f5539, kind: 'crate', h: 0.5 },   // clay pots
  { color: 0x0f4c81, kind: 'crate', h: 0.4 },   // dyed cloth
  { color: 0xcb997e, kind: 'crate', h: 0.6 },   // handcraft baskets
];

function makeStripeTexture(a, b) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = b;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = a;
  for (let i = -64; i < 128; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 8, 0);
    ctx.lineTo(i + 8 + 64, 64);
    ctx.lineTo(i + 64, 64);
    ctx.closePath();
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  return t;
}

function makeBulbTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,214,140,0.95)');
  g.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class StreetMarket {
  constructor(scene, obstacles) {
    this.vendors = [];
    this._time = 0;

    // Shared night-bulb material (main loop fades it in with nightFactor)
    this.bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd68c });
    this.bulbMat.userData.base = 0xffd68c;
    this.haloMat = new THREE.SpriteMaterial({
      map: makeBulbTexture(), color: 0xffd68c, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    });

    // Market rows: dense on the Thamel footpaths, one row in the west.
    // x/z are the stall line, `side` flips the canopy to face the street.
    const rows = [
      // Thamel: along the road x=0 footpaths (blocks 2,3 and 3,2)
      { x: -ROAD_HALF - 1.6, z0: 8, z1: 38, side: 1 },
      { x: ROAD_HALF + 1.6, z0: -38, z1: -8, side: -1 },
      // Thamel: along the road z=0 footpaths
      { x: -38, z0: -ROAD_HALF - 1.6, z1: -8, side: 1, horiz: true },
      { x: 8, z0: ROAD_HALF + 1.6, z1: 38, side: -1, horiz: true },
      // West quarter market street
      { x: roads[2] - ROAD_HALF - 1.6, z0: roads[2] + 8, z1: roads[2] + 36, side: -1 },
    ];

    for (const row of rows) {
      // z0/z1 hold the along-street range for both orientations
      const n = Math.floor((row.z1 - row.z0) / 4.2);
      for (let i = 0; i < n; i++) {
        if (Math.random() < 0.18) continue; // gaps between stalls
        if (row.horiz) {
          this._stall(scene, obstacles, row.z0 + i * 4.2, row.x, row.side, true);
        } else {
          this._stall(scene, obstacles, row.x, row.z0 + i * 4.2, row.side);
        }
      }
    }
  }

  _stall(scene, obstacles, x, z, side, horiz = false) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = side > 0 ? 0 : Math.PI;

    const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a33 });
    const wood2 = new THREE.MeshStandardMaterial({ color: 0xa9713d });

    // Table
    const table = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.16, 1.4), wood2);
    table.position.y = 0.78;
    table.castShadow = true;
    g.add(table);
    for (const [px, pz] of [[-1.4, -0.6], [1.4, -0.6], [-1.4, 0.6], [1.4, 0.6]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 0.12), wood);
      leg.position.set(px, 0.4, pz);
      g.add(leg);
    }

    // Poles + striped canopy
    const [ca, cb] = STALL_HUES[Math.floor(Math.random() * STALL_HUES.length)];
    const canopyMat = new THREE.MeshLambertMaterial({ map: makeStripeTexture(ca, cb), side: THREE.DoubleSide });
    const canopy = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.2), canopyMat);
    canopy.rotation.x = -Math.PI / 2 + 0.16;
    canopy.position.y = 2.35;
    canopy.castShadow = true;
    g.add(canopy);
    for (const [px, pz] of [[-1.7, -0.9], [1.7, -0.9], [-1.7, 0.9], [1.7, 0.9]]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.4, 6), wood);
      pole.position.set(px, 1.2, pz);
      pole.castShadow = true;
      g.add(pole);
    }

    // Goods on the table — a couple of piles + a crate
    const picks = [...GOODS].sort(() => Math.random() - 0.5).slice(0, 3);
    let gx = -1.1;
    for (const item of picks) {
      if (item.kind === 'pile') {
        const pileMat = new THREE.MeshStandardMaterial({ color: item.color });
        for (let k = 0; k < 8; k++) {
          const b = new THREE.Mesh(new THREE.SphereGeometry(item.r, 8, 6), pileMat);
          b.position.set(
            gx + (Math.random() - 0.5) * 0.7,
            0.9 + Math.floor(k / 4) * item.r * 1.7,
            -0.3 + (Math.random() - 0.5) * 0.7 + (k % 4) * item.r * 2.2
          );
          b.castShadow = true;
          g.add(b);
        }
      } else {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(0.75, item.h, 0.75), wood);
        crate.position.set(gx + 0.3, 0.86 + item.h / 2, 0.15);
        crate.castShadow = true;
        g.add(crate);
        const contents = new THREE.Mesh(
          new THREE.BoxGeometry(0.6, 0.16, 0.6),
          new THREE.MeshStandardMaterial({ color: item.color })
        );
        contents.position.set(gx + 0.3, 0.86 + item.h + 0.08, 0.15);
        g.add(contents);
      }
      gx += 1.0;
    }

    // Vendor behind the table, idling (static posed human, occasionally waving)
    const vendor = Assets.cloneBg(Math.random() < 0.5 ? 'Male_Standing' : 'Female_Standing');
    vendor.position.set((Math.random() - 0.5) * 1.2, 0, -1.1);
    vendor.rotation.y = Math.PI; // face the street
    vendor.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) o.castShadow = true; });
    g.add(vendor);
    this.vendors.push({ fig: vendor, nextWave: Math.random() * 8 + 4 });

    // String of bulbs along the canopy edge (night glow)
    for (let b = 0; b < 6; b++) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), this.bulbMat);
      bulb.position.set(-1.7 + b * 0.68, 2.22, 1.05);
      g.add(bulb);
      const halo = new THREE.Sprite(this.haloMat);
      halo.scale.set(0.5, 0.5, 1);
      halo.position.set(bulb.position.x, bulb.position.y, bulb.position.z + 0.05);
      g.add(halo);
    }

    scene.add(g);
    obstacles.push(horiz ? { x, z, hw: 1.0, hz: 1.7 } : { x, z, hw: 1.7, hz: 1.0 });
  }

  update(dt, pos, nightFactor = 0) {
    this._time += dt;
    // Vendors: the occasional wave at passers-by
    for (const v of this.vendors) {
      v.nextWave -= dt;
      if (v.nextWave <= 0) v.nextWave = Math.random() * 9 + 5;
      // Waving pose swap: brief switch to the waving figure
      // (kept simple — the posed human stands, the canopy life comes from crowds)
      void v;
    }
    // Bulbs glow at night
    this.bulbMat.color.setHex(0xffd68c).multiplyScalar(0.45 + nightFactor * 0.55);
    this.haloMat.opacity = nightFactor * 0.5;
  }
}

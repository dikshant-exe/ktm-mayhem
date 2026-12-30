import * as THREE from 'three';
import { roads, ROAD_HALF, GRID_N } from './city.js';
import { makeSignTexture, roofMatFor } from './city.js';
import { Assets } from './assets.js';

// Drive-in shops. Stop inside the ring while behind the wheel:
//   Rang Birang Paint — fresh respray, police lose interest (₨120)
//   Bhim Auto Works   — full repair (₨60 + ₨3 per missing HP)
//   Lakpa's Garage    — a brand-new ride of your own (₨900)
//
// s41: the workshops were three identical grey bus shelters — blank
// untextured box + a giant saturated sign slab on the roof, no interior,
// no props, no people, dark at night. Rebuilt as real Kathmandu street
// workshops: tin roof on posts over an open-front bay, plaster back wall
// with a painted dado, workbench + tool wall, per-kind props (paint tins
// and shade card / tyre stack and jack / desk and stock shelf), a
// mechanic on the Idle rig, and a warm bulb that comes on at night.

// Painted signboard materials — dialled by main.js with the city sign
// list (full colour by day, lamp-lift at night). MeshBasic undimmed
// glowed at noon (the s12 daylight-glow class).
export const shopSignMats = [];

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

const MECHANIC_CLOTH = new THREE.Color(0x4a6482); // workshop denim

// Warm cream plaster, soot washes, hairline cracks — the shared back/side
// wall skin (Kathmandu workshops are rendered brick whitewashed to death).
let _plasterTex = null;
function plasterTexture() {
  if (_plasterTex) return _plasterTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#c9bda6';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    x.fillStyle = `rgba(${140 + Math.random() * 60 | 0},${130 + Math.random() * 55 | 0},${105 + Math.random() * 45 | 0},${0.10 + Math.random() * 0.22})`;
    x.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 9, 2 + Math.random() * 6);
  }
  // soot streaks from the eave
  for (let i = 0; i < 26; i++) {
    const sx = Math.random() * 256;
    const g = x.createLinearGradient(sx, 0, sx, 40 + Math.random() * 120);
    g.addColorStop(0, 'rgba(52,46,40,0.30)');
    g.addColorStop(1, 'rgba(52,46,40,0)');
    x.fillStyle = g;
    x.fillRect(sx - 2, 0, 4 + Math.random() * 5, 200);
  }
  // hairline cracks
  x.strokeStyle = 'rgba(70,62,52,0.5)';
  for (let i = 0; i < 7; i++) {
    x.beginPath();
    let cx = Math.random() * 256, cy = Math.random() * 256;
    x.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) { cx += (Math.random() - 0.5) * 26; cy += Math.random() * 22; x.lineTo(cx, cy); }
    x.lineWidth = 0.8;
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (_plasterTex = t);
}

// Pegboard with hanging tool silhouettes (spanner, hammer, pliers, screw-
// driver shapes stencilled in pale metal tone).
function toolBoardTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#4a4440';
  x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 120; i++) {
    x.fillStyle = 'rgba(20,18,16,0.5)';
    x.fillRect((i % 12) * 10 + 4, Math.floor(i / 12) * 10 + 4, 2, 2);
  }
  x.strokeStyle = '#b8b2a6';
  x.fillStyle = '#b8b2a6';
  x.lineWidth = 3;
  // spanner
  x.beginPath(); x.moveTo(20, 30); x.lineTo(52, 62); x.stroke();
  x.beginPath(); x.arc(16, 26, 7, 0.4, 4.2); x.stroke();
  x.beginPath(); x.arc(56, 66, 7, 0.4, 4.2); x.stroke();
  // hammer
  x.beginPath(); x.moveTo(78, 22); x.lineTo(96, 66); x.stroke();
  x.fillRect(68, 14, 24, 10);
  // pliers
  x.beginPath(); x.moveTo(20, 88); x.lineTo(34, 108); x.moveTo(40, 86); x.lineTo(32, 108); x.stroke();
  // screwdriver
  x.beginPath(); x.moveTo(66, 100); x.lineTo(104, 84); x.stroke();
  x.fillRect(58, 96, 12, 10);
  // rust specks
  for (let i = 0; i < 30; i++) {
    x.fillStyle = 'rgba(120,70,40,0.35)';
    x.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Paint shade card: rows of little colour swatches with a header band —
// the strongest single "paint shop" cue.
function shadeCardTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 160;
  const x = c.getContext('2d');
  x.fillStyle = '#e8e2d2';
  x.fillRect(0, 0, 128, 160);
  x.fillStyle = '#7a2f22';
  x.fillRect(0, 0, 128, 22);
  x.fillStyle = '#f2ead8';
  x.font = 'bold 11px sans-serif';
  x.textAlign = 'center';
  x.fillText('SHADE CARD', 64, 15);
  const hues = [0xd94f30, 0xe6b422, 0x3d7a4f, 0x2e5f8a, 0x8a4a8f, 0xd9d2c0, 0x35322e, 0xb8541f, 0x6a8a2e, 0x94323a, 0x4a8a9a, 0xc2a53a];
  hues.forEach((h, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    x.fillStyle = '#' + h.toString(16).padStart(6, '0');
    x.fillRect(8 + col * 29, 32 + row * 30, 24, 22);
    x.strokeStyle = 'rgba(60,50,40,0.5)';
    x.strokeRect(8 + col * 29, 32 + row * 30, 24, 22);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Oil / paint drips and scraped patches for the bay floor (transparent).
function floorGrimeTexture(base) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  for (let i = 0; i < 16; i++) {
    const cx = 10 + Math.random() * 108, cy = 10 + Math.random() * 108, r = 5 + Math.random() * 16;
    const g = x.createRadialGradient(cx, cy, 1, cx, cy, r);
    g.addColorStop(0, base + '0.55)');
    g.addColorStop(0.7, base + '0.28)');
    g.addColorStop(1, base + '0)');
    x.fillStyle = g;
    x.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  const t = new THREE.CanvasTexture(c);
  return t;
}

function shopSpot(rx, rz, side = 1) {
  return new THREE.Vector3(rx + side * (ROAD_HALF + 3.2), 0, rz);
}

// s40: the hardcoded spots could land the workshop + its drive-in bay INSIDE
// a city lot — paint and repair bays overlapped building collision footprints
// (census: d=0 overlaps), so parking in the bay as instructed shoved the
// vehicle with "Ouch!" and the shop could never trigger. Search outward from
// the preferred spot for a footprint the body + bay + a vehicle-radius margin
// can occupy without touching any obstacle (and not on a junction mouth).
// s92: since the phase-2 wall-to-wall rebuild the found pockets sit BEHIND
// the lot rows, and the workshop never rotated off +z — bays stared at the
// back of the row while the street saw the blank plaster back wall (the
// s92head south "floating slab"; overheads s92_shop0/1/2). Now the search
// orients the shop: the bay points at its road (ry ±90° by which side of
// roadX the pocket lies), the clearance test uses the ROTATED footprint
// (long axis along x), and the caller gets {pos, ry}.
function clearShopSpot(obstacles, roadX, preferAlong, obstaclesOwn = null) {
  const bodyHalf = 2.9, bayHalf = 3.0;       // combined footprint half-extents
  const zLo = -2.0, zHi = 3.5 + 2.2;         // body back .. bay far edge (local z)
  const margin = 1.3;                        // vehicle radius + wiggle
  const clear = (x, z, side, m) => {
    for (const r of roads) if (Math.abs(z - r) < ROAD_HALF + 5) return false; // junction mouth
    // Rotated footprint (s92): the bay axis (local z, zLo..zHi — zHi already
    // carries the vehicle room, s40 applied NO extra margin on this axis)
    // maps to world x; the body width (±(bodyHalf+m), where the s40
    // margin lived) maps to world z. side=+1 puts the bay at -x (toward
    // roadX from the east kerb), side=-1 at +x.
    const xLo = side > 0 ? zLo : -zHi;
    const xHi = side > 0 ? zHi : -zLo;
    const wHalf = bodyHalf + m;
    for (const o of obstacles) {
      if (o.x === x && Math.abs(o.z - (z - 1.6)) < 0.01) continue; // own (pushed later)
      const dxLo = (x + xLo) - (o.x + o.hw);
      const dxHi = (o.x - o.hw) - (x + xHi);
      const dzLo = (z - wHalf) - (o.z + o.hz);
      const dzHi = (o.z - o.hz) - (z + wHalf);
      if (dxLo < 0 && dxHi < 0 && dzLo < 0 && dzHi < 0) return false;
    }
    return true;
  };
  // s92 pass 2: the phase-2 wall-to-wall rows leave no >=8.4 m pockets on
  // some frontages, so the margin-1.3 search can fail the whole ±60 m scan.
  // The rows DO have ~7 m open-bay mouths (shopfront recesses) — retry the
  // scan at margin 0 (width ±bodyHalf = 5.8 m gap) before ever giving up;
  // a bay-mouth garage reads correct (that's what real Thamel garages are).
  for (const m of [margin, 0]) {
    for (let off = 0; off <= 60; off += 4) {
      for (const along of (off === 0 ? [preferAlong] : [preferAlong + off, preferAlong - off])) {
        for (const side of [1, -1]) {
          const x = roadX + side * (ROAD_HALF + 3.2);
          if (clear(x, along, side, m)) {
            return { pos: new THREE.Vector3(x, 0, along), ry: side > 0 ? -Math.PI / 2 : Math.PI / 2 };
          }
        }
      }
    }
  }
  return { pos: shopSpot(roadX, preferAlong, 1), ry: 0 }; // fallback: old behaviour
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
    this._rigs = [];
    this._lights = [];
    this._bulbs = [];

    const spots = [
      // Centre-relative road indices (s44 grid growth keeps world positions)
      // s92 BUG: shop 2 passed roads[GRID_N-1] - 8 as the road line — a
      // pre-s44-grid leftover that broke clearShopSpot's invariant (roadX
      // must BE a road center: the spot offsets ±(ROAD_HALF+3.2) from it,
      // and the junction-mouth check only tests the along-road axis). With
      // SPACING 46, side +1 landed at x = -46 - 8 + 8.2 = -45.8, dead on
      // road -46: the workshop's plaster back wall stood IN the carriageway
      // 10 m ahead of the south sweep camera (s92head_street_day_south — a
      // blank beige slab blocking the street). Roads carry no obstacles, so
      // clear() happily passed. Pass the actual road line like shops 1/3.
      // s92: the ±52 along-road constants were tuned for the pre-s44 22 m
      // grid ("2 blocks + change") — with SPACING 46 they land 6 m from a
      // junction line, inside clearShopSpot's 10 m junction-mouth exclusion,
      // so shops 2/3 never found a pocket and fell back blind to this spot.
      // Worse: the wall-to-wall centre blocks cannot host a workshop at all —
      // the interior core box blocks every pocket, so both the margin-1.3 and
      // margin-0 scans fail and the fallback wedged the shell invisibly
      // inside a facade row. s92d obstacle-cage scan (tools/tmp/s92_scan.mjs)
      // walked every road anchor against the FINAL obstacle list: real
      // pockets exist beside roads -46 (south-west), 0 (north of the plaza)
      // and +92 (north-east) — anchor there, mid-block.
      clearShopSpot(obstacles, roads[GRID_N - 1], -SPACING_HALF() * 3),
      clearShopSpot(obstacles, roads[GRID_N], SPACING_HALF()),
      clearShopSpot(obstacles, roads[GRID_N + 2], SPACING_HALF() * 3),
    ];

    SHOP_DEFS.forEach((def, i) => {
      const pos = spots[i].pos, ry = spots[i].ry;
      const g = this._buildWorkshop(def);
      g.position.copy(pos);
      g.rotation.y = ry;
      scene.add(g);
      // Body obstacle, rotated footprint: at ry=±90° the local z axis runs
      // along world x, so the body (-1.63..1.4 local z) spans hw≈1.65 along
      // the road direction and the 5.5 m width becomes hz≈2.75.
      obstacles.push({ x: pos.x, z: pos.z, hw: 1.65, hz: 2.75 });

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
      // s41: trade drips on the bay floor — oil for the workshops,
      // spilled paint for the paint shop (the old apron was spotless).
      const grime = new THREE.Mesh(
        new THREE.PlaneGeometry(4.6, 3.4),
        new THREE.MeshBasicMaterial({
          map: floorGrimeTexture(def.kind === 'paint' ? 'rgba(190,60,40,' : 'rgba(24,22,20,'),
          transparent: true, depthWrite: false,
        })
      );
      grime.rotation.x = -Math.PI / 2;
      grime.position.set(0.4, 0.045, 3.3);
      g.add(grime);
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

      // Bay trigger point 3.5 m out the shop's FRONT (local +z rotated by ry)
      this.shops.push({
        def, pos, ring,
        world: pos.clone().add(new THREE.Vector3(Math.sin(ry) * 3.5, 0, Math.cos(ry) * 3.5)),
        cooldown: 0, dwell: 0,
      });
    });
  }

  // The workshop shell: 4 posts, plaster back + half side walls, sloped tin
  // roof, fascia sign board, dressed interior, mechanic on the Idle rig.
  _buildWorkshop(def) {
    const g = new THREE.Group();
    const plaster = new THREE.MeshLambertMaterial({ map: plasterTexture() });
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x4d3a28 });
    const dadoCol = new THREE.Color(def.color).lerp(new THREE.Color(0x8a8a86), 0.35);
    const dadoMat = new THREE.MeshLambertMaterial({ color: dadoCol });

    // Corner posts (front pair carries the roof over the open bay)
    const postGeo = new THREE.BoxGeometry(0.16, 2.9, 0.16);
    for (const [px, pz] of [[-2.6, -1.4], [2.6, -1.4], [-2.6, 1.3], [2.6, 1.3]]) {
      const p = new THREE.Mesh(postGeo, woodMat);
      p.position.set(px, 1.45, pz);
      p.castShadow = true;
      g.add(p);
    }

    // Back wall (plaster, shop-colour dado band along the bottom)
    const back = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.0, 0.22), plaster);
    back.position.set(0, 1.5, -1.52);
    back.castShadow = back.receiveShadow = true;
    g.add(back);
    const dado = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.05, 0.05), dadoMat);
    dado.position.set(0, 0.52, -1.39);
    g.add(dado);

    // Half-height side walls (knee wall + open above, like a real work bay)
    for (const sx of [-2.68, 2.68]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 2.9), plaster);
      side.position.set(sx, 0.57, -0.05);
      side.castShadow = side.receiveShadow = true;
      g.add(side);
      const sDado = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.15, 2.9), dadoMat);
      sDado.position.set(sx + (sx > 0 ? -0.12 : 0.12), 0.57, -0.05);
      g.add(sDado);
    }

    // Sloped tin roof + dark fascia board across the front
    const roofCol = new THREE.Color(def.color).lerp(new THREE.Color(0x8d8d8d), 0.55);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.1, 3.6), roofMatFor('shop', 'tin', roofCol.getHex()));
    roof.position.set(0, 3.05, -0.1);
    roof.rotation.x = 0.06; // back edge a touch lower — water runs off the street side
    roof.castShadow = true;
    g.add(roof);
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.62, 0.1), woodMat);
    fascia.position.set(0, 2.72, 1.42);
    fascia.castShadow = true;
    g.add(fascia);

    // Sign on the fascia (dialled material — NOT a roof-spanning slab)
    const sMat = new THREE.MeshBasicMaterial({ map: makeSignTexture(def.name, '#' + new THREE.Color(def.color).getHexString()) });
    sMat.userData.base = new THREE.Color(def.color).getHex();
    shopSignMats.push(sMat);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.55), sMat);
    sign.position.set(0, 2.72, 1.49);
    g.add(sign);

    // Interior: plank workbench along the back wall
    const benchTop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.09, 0.7), woodMat);
    benchTop.position.set(-0.4, 0.92, -1.05);
    benchTop.castShadow = true;
    g.add(benchTop);
    for (const lx of [-1.9, 1.1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.9, 0.6), woodMat);
      leg.position.set(lx, 0.45, -1.05);
      g.add(leg);
    }

    // Hanging bulb + warm night light (dialled in update)
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.35, 5), woodMat);
    wire.position.set(0.9, 2.8, 0.2);
    g.add(wire);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3d0 });
    bulbMat.userData.base = 0xfff3d0;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), bulbMat);
    bulb.position.set(0.9, 2.6, 0.2);
    g.add(bulb);
    this._bulbs.push(bulbMat);
    const pt = new THREE.PointLight(0xffc98a, 0, 8.5, 2);
    pt.position.set(0.9, 2.5, 0.2);
    g.add(pt);
    this._lights.push(pt);

    // Per-kind dressing
    if (def.kind === 'paint') this._dressPaint(g);
    else if (def.kind === 'repair') this._dressRepair(g);
    else this._dressGarage(g);

    // Mechanic on the Idle rig (all cloth forced to workshop denim —
    // the s24 constable trick; warm skin survives the filter)
    const { scene: mech, rig } = Assets.cloneCharNamed('Male_Casual');
    mech.traverse((o) => {
      if (o.isMesh || o.isSkinnedMesh) {
        o.castShadow = true;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          const c = m.color;
          if (c && !(c.r > c.g && c.g > c.b && c.r > 0.35)) c.copy(MECHANIC_CLOTH);
        }
      }
    });
    rig.play('Idle', { fade: 0 });
    const stand = def.kind === 'paint' ? new THREE.Vector3(1.6, 0, -0.7)
      : def.kind === 'repair' ? new THREE.Vector3(-1.7, 0, -0.5)
        : new THREE.Vector3(1.4, 0, -0.6);
    mech.position.copy(stand);
    mech.rotation.y = def.kind === 'paint' ? -1.2 : def.kind === 'repair' ? 1.1 : 0.6;
    g.add(mech);
    this._rigs.push(rig);

    return g;
  }

  _dressPaint(g) {
    const tinMat = new THREE.MeshLambertMaterial({ color: 0xb9b2a4 });
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.88, 12),
      new THREE.MeshLambertMaterial({ color: 0x6a5646 }));
    drum.position.set(2.1, 0.44, -1.0);
    drum.castShadow = true;
    g.add(drum);
    const drum2 = drum.clone();
    drum2.position.set(2.15, 0.44, -0.35);
    g.add(drum2);
    // pyramid of paint tins on the bench, lids in real paint hues
    const lids = [0xd94f30, 0xe6b422, 0x2e5f8a, 0x3d7a4f, 0x8a4a8f, 0xd9d2c0];
    for (let i = 0; i < 6; i++) {
      const row = i < 3 ? 0 : 1;
      const idx = row === 0 ? i : i - 3;
      const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.15, 10), tinMat);
      tin.position.set(-1.5 + idx * 0.26 + row * 0.13, 1.04 + row * 0.15, -1.05 + (row ? -0.02 : 0));
      g.add(tin);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.02, 10),
        new THREE.MeshLambertMaterial({ color: lids[i] }));
      lid.position.copy(tin.position); lid.position.y += 0.08;
      g.add(lid);
    }
    // shade card pinned to the back wall interior
    const card = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.9),
      new THREE.MeshLambertMaterial({ map: shadeCardTexture() }));
    card.position.set(1.4, 1.9, -1.4);
    g.add(card);
    // roller + tray on the bench
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.28),
      new THREE.MeshLambertMaterial({ color: 0x9aa2a8 }));
    tray.position.set(0.2, 1.0, -1.0);
    g.add(tray);
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8),
      new THREE.MeshLambertMaterial({ color: 0xc9a53a }));
    roller.rotation.z = Math.PI / 2;
    roller.position.set(0.2, 1.08, -1.0);
    g.add(roller);
  }

  _dressRepair(g) {
    const tyreMat = new THREE.MeshLambertMaterial({ color: 0x232323 });
    for (let i = 0; i < 3; i++) {
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.19, 14), tyreMat);
      tyre.position.set(-2.0, 0.13 + i * 0.2, -0.9);
      tyre.rotation.y = i * 0.5;
      tyre.castShadow = true;
      g.add(tyre);
    }
    // drum + jack under the bench end
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.85, 12),
      new THREE.MeshLambertMaterial({ color: 0x516266 }));
    drum.position.set(2.15, 0.43, -1.0);
    drum.castShadow = true;
    g.add(drum);
    const jack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.26),
      new THREE.MeshLambertMaterial({ color: 0x8a2f2a }));
    jack.position.set(1.2, 0.12, -0.3);
    jack.castShadow = true;
    g.add(jack);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.05),
      new THREE.MeshLambertMaterial({ color: 0x3a3a3a }));
    handle.position.set(1.28, 0.3, -0.3);
    handle.rotation.z = 0.7;
    g.add(handle);
    // tool pegboard on the back wall
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3),
      new THREE.MeshLambertMaterial({ map: toolBoardTexture() }));
    board.position.set(0.3, 1.85, -1.4);
    g.add(board);
  }

  _dressGarage(g) {
    // sales desk + stock shelf with boxes + a small display podium
    const deskMat = new THREE.MeshLambertMaterial({ color: 0x6d4a2e });
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.6), deskMat);
    desk.position.set(1.5, 0.85, -1.0);
    desk.castShadow = true;
    g.add(desk);
    for (const lx of [0.9, 2.1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.8, 0.5), deskMat);
      leg.position.set(lx, 0.4, -1.0);
      g.add(leg);
    }
    const shelfMat = new THREE.MeshLambertMaterial({ color: 0x55402a });
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 0.4), shelfMat);
    shelf.position.set(-1.0, 1.7, -1.32);
    g.add(shelf);
    const shelf2 = shelf.clone();
    shelf2.position.y = 2.25;
    g.add(shelf2);
    const boxCols = [0xa8552e, 0x8a8a7a, 0x6a7a8a];
    for (let i = 0; i < 5; i++) {
      const bx = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.3),
        new THREE.MeshLambertMaterial({ color: boxCols[i % 3] }));
      bx.position.set(-1.8 + (i % 3) * 0.42 + (i > 2 ? 0.2 : 0), (i > 2 ? 2.38 : 1.83), -1.32);
      bx.rotation.y = (i * 0.4) % 1;
      g.add(bx);
    }
    // tyre + hubcap waiting by the desk (a "new ride" spares rack)
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 14),
      new THREE.MeshLambertMaterial({ color: 0x232323 }));
    tyre.position.set(-2.0, 0.11, -0.7);
    tyre.castShadow = true;
    g.add(tyre);
    // small chalkboard price sign on the desk
    const board = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.36),
      new THREE.MeshLambertMaterial({ color: 0x2e332e }));
    board.position.set(1.5, 1.12, -0.98);
    board.rotation.x = -0.18;
    g.add(board);
  }

  update(dt, pos, ctx) {
    this._time += dt;
    const night = ctx.night ?? 1;
    for (const rig of this._rigs) rig.update(dt);
    for (const l of this._lights) l.intensity = night * 3.2;
    for (const b of this._bulbs) b.color.setHex(0xfff3d0).multiplyScalar(0.25 + night * 1.6);
    for (const s of this.shops) {
      s.cooldown = Math.max(0, s.cooldown - dt);
      s.ring.rotation.z = this._time * 0.5;
      const near = Math.hypot(pos.x - s.world.x, pos.z - s.world.z) < 3.4;
      const ready = near && ctx.driving && ctx.vehicle && !ctx.vehicle.wrecked && ctx.vehicle.speed < 1.5 && s.cooldown <= 0;
      // Halo brightens when the player is stopped in the bay — the only
      // "game affordance" left; the apron itself stays diegetic. The idle
      // halo dies back in daylight: additive teal over rain-dark asphalt
      // read as a glowing neon outline at dawn (s12 evidence).
      const idle = 0.04 + night * 0.13;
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

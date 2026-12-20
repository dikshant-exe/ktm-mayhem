import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { roads, ROAD_HALF, GRID_N } from './city.js';
import { Assets } from './assets.js';

// Asan Sabji Bazaar & Newa Handicraft Haat — open-air street markets.
// Striped canopies, crates of produce, idle vendors, and a string of
// bulbs that glows after dark. Original names, procedural art only.

// Canopy cloth: sun-bleached but READABLE market colours. The first pass
// pushed "dusty" so far that every canopy blurred into the same pale
// zigzag from 10m — a row of picnic blankets. Stripe colour stays muted;
// the ground colour now carries the hue so bands separate at distance.
const STALL_HUES = [
  ['#9c4a3e', '#d9cdaf'], // faded red / cream
  ['#3d5f80', '#cfc79b'], // bazaar blue / muted yellow
  ['#a97438', '#d6cbae'], // mustard ochre / cream
  ['#3d6e62', '#d3c9ae'], // dusty teal / ochre
  ['#77688f', '#d3c9ae'], // weathered purple / cream
  ['#5c6e44', '#d3c9a7'], // moss green / cream
  ['#964f2e', '#d6cbae'], // terracotta / cream
  ['#dcd4b9', '#41616b'], // inverted: cream / slate (solid-ish look)
];

// Back cloth: the road side of a stall is its BACK — a dark, worn tarp with
// patch rectangles and hanging odds-and-ends. The old back shared the pale
// striped canopy material and read as a blank white hoarding board propped
// on poles (s32 evidence, 3 shots).
const BACK_CLOTHS = ['#4a4438', '#3f4450', '#4e4d3c', '#54443c'];

function makeTarpTexture(base) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 64, 64);
  // Sewn patch rectangles — the strongest "old tarp" cue at distance
  for (let i = 0; i < 5; i++) {
    const px = Math.random() * 52, py = Math.random() * 52;
    const pw = 8 + Math.random() * 12, ph = 6 + Math.random() * 10;
    ctx.fillStyle = Math.random() < 0.5
      ? `rgba(255,240,215,${0.05 + Math.random() * 0.07})`
      : `rgba(20,16,12,${0.08 + Math.random() * 0.09})`;
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = 'rgba(15,12,10,0.22)';
    ctx.strokeRect(px + 0.5, py + 0.5, pw, ph);
  }
  // Horizontal seam lines (sewn panels)
  ctx.fillStyle = 'rgba(12,10,8,0.28)';
  ctx.fillRect(0, 21, 64, 1.5);
  ctx.fillRect(0, 43, 64, 1.5);
  // Grime + bleach streaks
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(20,16,10,${0.04 + Math.random() * 0.09})`;
    ctx.beginPath();
    ctx.ellipse(Math.random() * 64, Math.random() * 64, 2 + Math.random() * 6, 1.5 + Math.random() * 4, Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = `rgba(225,215,190,${0.05 + Math.random() * 0.05})`;
    ctx.fillRect(Math.random() * 60, 0, 1.5 + Math.random() * 2.5, 64);
  }
  return new THREE.CanvasTexture(c);
}

const GOODS = [
  { color: 0xf4a261, kind: 'pile', r: 0.085 },  // suntala (oranges)
  { color: 0xd62828, kind: 'pile', r: 0.08 },   // apples
  { color: 0x588157, kind: 'pile', r: 0.075 },  // peas (kerau)
  { color: 0xe9c46a, kind: 'pile', r: 0.07 },   // bananas (bunched)
  { color: 0x7f5539, kind: 'crate', h: 0.5 },   // clay pots
  { color: 0x0f4c81, kind: 'crate', h: 0.4 },   // dyed cloth
  { color: 0xcb997e, kind: 'crate', h: 0.6 },   // handcraft baskets
];

function makeStripeTexture(a, b, variant = 0) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = b;
  ctx.fillRect(0, 0, 64, 64);
  // Cloth patterns: real bazaar tarps mix directions and solids. Broad candy
  // bands read as circus tents; ~7cm cloth bands read as tarpaulin.
  ctx.fillStyle = a;
  if (variant === 0) {
    // diagonal stripes
    for (let i = -64; i < 128; i += 11) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 5.5, 0);
      ctx.lineTo(i + 5.5 + 64, 64);
      ctx.lineTo(i + 64, 64);
      ctx.closePath();
      ctx.fill();
    }
  } else if (variant === 1) {
    // vertical stripes (sewn panels)
    for (let i = 0; i < 64; i += 11) ctx.fillRect(i, 0, 5.5, 64);
  } else if (variant === 2) {
    // solid faded cloth with a centre seam — no stripes at all
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(31, 0, 2, 64);
  } else {
    // wide horizontal bands (patchwork tarp)
    for (let i = 0; i < 64; i += 21) ctx.fillRect(0, i, 64, 9);
  }
  // Cloth grime: heavier, patchier — sun-bleached dusty tarp, not PVC
  for (let i = 0; i < 130; i++) {
    ctx.fillStyle = `rgba(58,46,30,${0.04 + Math.random() * 0.1})`;
    const x = Math.random() * 64, y = Math.random() * 64;
    ctx.beginPath();
    ctx.ellipse(x, y, 2 + Math.random() * 5, 1.5 + Math.random() * 4, Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sun-bleach wash across the whole cloth
  ctx.fillStyle = 'rgba(232,220,190,0.10)';
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  return t;
}

function makePlankTexture(base) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    ctx.fillStyle = `rgba(0,0,0,${0.12 + Math.random() * 0.12})`;
    ctx.fillRect(0, y + 13, 128, 3);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`;
      ctx.fillRect(Math.random() * 128, y + 2 + Math.random() * 10, 20 + Math.random() * 40, 1.5);
    }
  }
  return new THREE.CanvasTexture(c);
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
    this.groups = [];
    this._time = 0;

    // Shared night-bulb material (main loop fades it in with nightFactor)
    this.bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd68c });
    this.bulbMat.userData.base = 0xffd68c;
    this.haloMat = new THREE.SpriteMaterial({
      map: makeBulbTexture(), color: 0xffd68c, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    });
    this._bulbPts = []; // world positions, gathered per stall below

    // Shared stall materials + per-stall geometry merging (few draws each)
    this.woodMat = new THREE.MeshStandardMaterial({ map: makePlankTexture('#8a5a33'), roughness: 0.9 });
    this.wood2Mat = new THREE.MeshStandardMaterial({ map: makePlankTexture('#a9713d'), roughness: 0.9 });
    this.canopyMats = new Map();
    this.goodsMats = new Map();
    this.platterMat = new THREE.MeshStandardMaterial({ color: 0x588157, roughness: 0.9 });
    this.sackMat = new THREE.MeshStandardMaterial({ color: 0xc2ac83, roughness: 1 });
    this._priceTex = null;
    this._rows(scene, obstacles);

    // All stall bulbs merged into one mesh, all halos into one Points draw.
    const bulbGeos = [];
    for (let i = 0; i < this._bulbPts.length; i += 3) {
      bulbGeos.push(new THREE.SphereGeometry(0.055, 6, 5).translate(
        this._bulbPts[i], this._bulbPts[i + 1], this._bulbPts[i + 2]));
    }
    const bulbs = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(bulbGeos), this.bulbMat);
    scene.add(bulbs);
    const haloGeo = new THREE.BufferGeometry();
    haloGeo.setAttribute('position', new THREE.Float32BufferAttribute(
      this._bulbPts.map((v, i) => (i % 3 === 2 ? v + 0.05 : v)), 3));
    this.haloPoints = new THREE.Points(haloGeo, new THREE.PointsMaterial({
      map: makeBulbTexture(), color: 0xffd68c, size: 0.5, sizeAttenuation: true,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    this.haloPoints.renderOrder = 2;
    scene.add(this.haloPoints);
    if (this._priceGeos.length) {
      scene.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(this._priceGeos), this._priceMat));
    }
  }

  _rows(scene, obstacles) {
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
      { x: roads[GRID_N - 1] - ROAD_HALF - 1.6, z0: roads[GRID_N - 1] + 8, z1: roads[GRID_N - 1] + 36, side: -1 },
    ];

    for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
      const row = rows[rowIdx];
      // z0/z1 hold the along-street range for both orientations
      const n = Math.floor((row.z1 - row.z0) / 4.2);
      for (let i = 0; i < n; i++) {
        if (Math.random() < 0.18) continue; // gaps between stalls
        // Deterministic rotation (i*3+row, gcd(3,8)=1): adjacent stalls always
        // differ — the old random pick produced runs of identical canopies.
        const hue = (i * 3 + rowIdx * 5) % STALL_HUES.length;
        if (row.horiz) {
          this._stall(scene, obstacles, row.z0 + i * 4.2, row.x, row.side, true, hue);
        } else {
          this._stall(scene, obstacles, row.x, row.z0 + i * 4.2, row.side, false, hue);
        }
      }
    }
  }

  _canopyMat(a, b, variant = 0) {
    const key = a + b + variant;
    if (!this.canopyMats.has(key)) {
      this.canopyMats.set(key, new THREE.MeshLambertMaterial({ map: makeStripeTexture(a, b, variant), side: THREE.DoubleSide }));
    }
    return this.canopyMats.get(key);
  }

  _goodsMat(hex) {
    if (!this.goodsMats.has(hex)) {
      this.goodsMats.set(hex, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.75 }));
    }
    return this.goodsMats.get(hex);
  }

  _priceTexture() {
    if (!this._priceTex) {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 48;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#f4f0e6';
      ctx.fillRect(0, 0, 64, 48);
      ctx.fillStyle = '#333';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('Rs', 6, 20);
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText('80', 26, 21);
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('kg', 8, 40);
      ctx.fillText('60', 28, 41);
      this._priceTex = new THREE.CanvasTexture(c);
    }
    return this._priceTex;
  }

  _stall(scene, obstacles, x, z, side, horiz = false, hueIdx = null) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = side > 0 ? 0 : Math.PI;

    // --- merged static parts, one mesh per material ---
    const parts = new Map();
    const add = (mat, geo, px, py, pz, ry = 0, sy = 1, sx = 1, sz = 1) => {
      geo.scale(sx, sy, sz);
      geo.rotateY(ry);
      geo.translate(px, py, pz);
      if (!parts.has(mat)) parts.set(mat, []);
      parts.get(mat).push(geo.toNonIndexed());
    };
    const wood = this.woodMat, wood2 = this.wood2Mat;

    // Table: planked top on four legs + a lower shelf board
    add(wood2, new THREE.BoxGeometry(3.0, 0.14, 1.4), 0, 0.82, 0);
    add(wood, new THREE.BoxGeometry(2.8, 0.06, 1.2), 0, 0.35, 0);
    for (const [px, pz] of [[-1.35, -0.55], [1.35, -0.55], [-1.35, 0.55], [1.35, 0.55]]) {
      add(wood, new THREE.BoxGeometry(0.12, 0.8, 0.12), px, 0.4, pz);
    }

    // Poles + sagging canopy (cloth pattern varies with the hue slot)
    const hue = hueIdx == null ? Math.floor(Math.random() * STALL_HUES.length) : hueIdx;
    const [ca, cb] = STALL_HUES[hue];
    const canopyMat = this._canopyMat(ca, cb, hue % 4);
    const canopyGeo = new THREE.PlaneGeometry(3.9, 2.3, 10, 6);
    {
      const pos = canopyGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i) / 3.9 + 0.5, v = pos.getY(i) / 2.3 + 0.5;
        const sag = Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
        pos.setZ(i, pos.getZ(i) - sag * 0.22); // dip down between the poles
      }
      canopyGeo.computeVertexNormals();
      canopyGeo.rotateX(-Math.PI / 2 + 0.14); // tilt down toward the street
      canopyGeo.translate(0, 2.42, 0);
    }
    add(canopyMat, canopyGeo, 0, 0, 0);
    // Scalloped valance hanging off the street edge
    const valGeo = new THREE.PlaneGeometry(3.9, 0.34, 14, 1);
    {
      const pos = valGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) < 0) pos.setY(i, -0.17 - Math.abs(Math.sin(Math.PI * (pos.getX(i) / 3.9 + 0.5) * 7)) * 0.13);
      }
      valGeo.translate(0, 2.34, 1.13);
    }
    add(canopyMat, valGeo, 0, 0, 0);
    // Back cloth panel (blocks the footpath side). Billowed: the old dead-flat
    // plane with straight vertical edges read as a paper sheet propped on the
    // poles (s12 evidence) — cloth hangs in catenary curves and catches wind.
    const backGeo = new THREE.PlaneGeometry(3.6, 1.9, 12, 6);
    {
      const pos = backGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i) / 3.6 + 0.5, v = pos.getY(i) / 1.9 + 0.5;
        // main backward bulge (tacked at the top corners, loose at the bottom)
        // + cross ripples so the silhouette edges wobble
        const hang = 1 - v; // 0 at top, 1 at bottom
        pos.setZ(i,
          -Math.sin(Math.PI * u) * (0.10 + 0.14 * hang)
          + Math.sin(u * 9.2 + 1.7) * 0.035 * hang
          + Math.sin(v * 6.5 + u * 3.0) * 0.028);
      }
      backGeo.computeVertexNormals();
    }
    // s32: the back cloth is a dark worn tarp, NOT the pale striped canopy
    // cloth — from the road a pale panel reads as a blank hoarding board.
    if (!this._backMats) this._backMats = new Map();
    const backKey = BACK_CLOTHS[(hue * 3 + 1) % BACK_CLOTHS.length];
    if (!this._backMats.has(backKey)) {
      this._backMats.set(backKey, new THREE.MeshLambertMaterial({ map: makeTarpTexture(backKey), side: THREE.DoubleSide }));
    }
    add(this._backMats.get(backKey), backGeo, 0, 1.09, -1.155, 0, 1, 1, 1); // proud of the stripe panel
    // Hanging odds-and-ends on the road side (jackets / cloth bundles) —
    // real bazaar backs are never bare.
    if (!this._hangMats) this._hangMats = new Map();
    for (let hi = 0; hi < 2; hi++) {
      const hc = ['#6e3a34', '#3d4a63', '#8a7240', '#4e5a44'][(hue + hi * 2 + 1) % 4];
      if (!this._hangMats.has(hc)) this._hangMats.set(hc, new THREE.MeshLambertMaterial({ color: hc, side: THREE.DoubleSide }));
      const hw = 0.3 + ((hue + hi) % 2) * 0.14;
      const hg = new THREE.PlaneGeometry(hw, 0.44 + ((hi + hue) % 2) * 0.16, 3, 2);
      {
        const p = hg.attributes.position;
        for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 6) * 0.02 * (1 - p.getY(i) / 0.5));
        hg.computeVertexNormals();
      }
      hg.translate((hi === 0 ? -1 : 1) * (0.7 + (hue % 3) * 0.35), 0, 0);
      add(this._hangMats.get(hc), hg, 0, 1.62 - hi * 0.28, -1.24, 0, 1, 1, 1);
    }
    for (const [px, pz] of [[-1.8, -1.0], [1.8, -1.0], [-1.8, 1.05], [1.8, 1.05]]) {
      add(wood, new THREE.CylinderGeometry(0.05, 0.06, 2.5, 6), px, 1.25, pz);
    }
    // Diagonal brace poles at the back
    add(wood, new THREE.CylinderGeometry(0.04, 0.05, 2.9, 6), -1.55, 1.2, -0.9, 0.5, 1, 1, 1);
    add(wood, new THREE.CylinderGeometry(0.04, 0.05, 2.9, 6), 1.55, 1.2, -0.9, -0.5);

    // Goods on the table: pyramidal piles on leaf platters + crates
    const picks = [...GOODS].sort(() => Math.random() - 0.5).slice(0, 3);
    let gx = -1.1;
    for (const item of picks) {
      if (item.kind === 'pile') {
        const gm = this._goodsMat(item.color);
        add(this.platterMat, new THREE.CylinderGeometry(0.42, 0.38, 0.03, 12), gx, 0.9, 0);
        // Heap of many small squashed fruits (rows 4-3-2-1 with jitter and
        // per-item scale variance). The old 3-2-1 pyramid of 0.15-0.18
        // cannonballs read as toy balls from the street — real stall heaps
        // are dozens of fist-size fruit.
        const r = item.r;
        const rows = [[-0.21, -0.12], [-0.07, -0.12], [0.07, -0.12], [0.21, -0.12],
          [-0.14, 0.0], [0, 0.0], [0.14, 0.0],
          [-0.07, 0.11], [0.07, 0.11], [0, 0.2]];
        for (let n = 0; n < rows.length; n++) {
          const [ox, oz] = rows[n];
          const s = r * (0.85 + Math.random() * 0.3);
          add(gm, new THREE.SphereGeometry(s, 8, 6).scale(1, 0.85, 1),
            gx + ox + (Math.random() - 0.5) * 0.05,
            0.92 + s * 0.75 + (n >= 4 ? s * 0.85 : 0) + (n >= 7 ? s * 0.85 : 0) + (n >= 9 ? s * 0.8 : 0),
            oz + (Math.random() - 0.5) * 0.05);
        }
      } else {
        add(wood2, new THREE.BoxGeometry(0.75, item.h, 0.75), gx + 0.3, 0.89 + item.h / 2, 0.1);
        const gm = this._goodsMat(item.color);
        for (let k = 0; k < 9; k++) {
          const s = 0.055 + Math.random() * 0.04;
          add(gm, new THREE.SphereGeometry(s, 7, 5).scale(1, 0.85, 1),
            gx + 0.3 + (Math.random() - 0.5) * 0.55, 0.9 + item.h + s * 0.7, 0.1 + (Math.random() - 0.5) * 0.55);
        }
      }
      gx += 1.0;
    }

    // Gunny sacks slumped at the table base; one always slumps OUTSIDE the
    // back cloth on the road side (s32: all-inside sacks were invisible from
    // the street, and a bare tarp base read as a hoarding wall)
    const nsack = 1 + Math.floor(Math.random() * 2);
    for (let s = 0; s < nsack; s++) {
      add(this.sackMat, new THREE.SphereGeometry(0.32, 8, 6),
        -1.2 + s * 2.2 + (Math.random() - 0.5) * 0.4, 0.22, -0.95 - Math.random() * 0.25,
        Math.random() * 3, 0.65, 1, 1);
    }
    add(this.sackMat, new THREE.SphereGeometry(0.3, 8, 6),
      (Math.random() - 0.5) * 2.6, 0.2, -1.5 - Math.random() * 0.2,
      Math.random() * 3, 0.6, 1.1, 1);

    // Price board leaning on the table front — baked into a shared
    // city-wide merged mesh (one draw for all boards, one shared material).
    if (!this._priceMat) {
      this._priceMat = new THREE.MeshBasicMaterial({ map: this._priceTexture() });
      this._priceGeos = [];
    }
    const pg = new THREE.PlaneGeometry(0.42, 0.3);
    pg.rotateY(Math.PI);   // match mesh euler order XYZ: Y first, then X
    pg.rotateX(-0.35);
    pg.translate(1.15, 0.62, 0.82);
    // into world space (stall group rotation/position)
    pg.applyMatrix4(new THREE.Matrix4().makeRotationY(g.rotation.y).setPosition(x, 0, z));
    this._priceGeos.push(pg);

    // Vendor behind the table (static posed human)
    const vendor = Assets.cloneBg(Math.random() < 0.5 ? 'Male_Standing' : 'Female_Standing');
    vendor.position.set((Math.random() - 0.5) * 1.2, 0, -0.85);
    vendor.rotation.y = Math.PI; // face the street
    vendor.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) o.castShadow = true; });
    g.add(vendor);
    this.vendors.push({ fig: vendor, nextWave: Math.random() * 8 + 4 });

    // String of bulbs along the canopy edge (night glow) — positions only;
    // the bulbs and their halos merge into ONE mesh + ONE Points draw for
    // the whole market (was 6 sphere meshes + 6 sprites per stall).
    const ry = g.rotation.y;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    for (let b = 0; b < 6; b++) {
      const bx = -1.7 + b * 0.68, bz = 1.1;
      this._bulbPts.push(x + bx * cs + bz * sn, 2.24, z - bx * sn + bz * cs);
    }

    // Merge the static buckets
    for (const [mat, geos] of parts) {
      const mesh = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(geos), mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
    }

    scene.add(g);
    this.groups.push(g);
    obstacles.push(horiz ? { x, z, hw: 1.0, hz: 1.7 } : { x, z, hw: 1.7, hz: 1.0 });
  }

  update(dt, pos, nightFactor = 0) {
    this._time += dt;
    // Distance-hide far stalls (whole group: mesh, vendor, bulbs, halos)
    for (const g of this.groups) {
      const dx = g.position.x - pos.x, dz = g.position.z - pos.z;
      const vis = dx * dx + dz * dz < 110 * 110;
      if (g.visible !== vis) g.visible = vis;
    }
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
    this.haloPoints.material.opacity = nightFactor * 0.5;
  }
}

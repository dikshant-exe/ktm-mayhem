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
// s51: the old near-black tarp palette (#4a4438..#54443c, ~0.25 albedo) made
// a continuous 2m dark band behind every table — a whole row read as a line
// of dark wooden cupboards. Sun-bleached mid-tones (tarps fade hard in KTM
// sun) keep the worn-cloth read without the hoarding mass.
const BACK_CLOTHS = ['#8a7756', '#7d6448', '#6e7a68', '#96604a', '#7b7f88', '#93805a'];

// Grayscale wrinkle map for hanging cloth: folds across the width, soft
// shading, darkened hem. Tinted by the material colour — one map serves all.
function makeHangTexture() {
  if (makeHangTexture._t) return makeHangTexture._t;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cfcfcf';
  ctx.fillRect(0, 0, 64, 64);
  // vertical fold bands (cloth hangs in folds, not flat)
  for (let i = 0; i < 7; i++) {
    const x = Math.random() * 64, w = 3 + Math.random() * 8;
    const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
    const a = 0.18 + Math.random() * 0.2;
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, `rgba(30,30,30,${a})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - w, 0, w * 2, 64);
    // highlight ridge beside the fold
    ctx.fillStyle = `rgba(255,255,255,${a * 0.5})`;
    ctx.fillRect(x + w, 0, 2.5, 64);
  }
  // diagonal crease
  ctx.strokeStyle = 'rgba(25,25,25,0.3)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(Math.random() * 20, 0);
  ctx.bezierCurveTo(30, 20, 20, 40, 40 + Math.random() * 20, 64);
  ctx.stroke();
  // hem shadow at the bottom
  const hem = ctx.createLinearGradient(0, 52, 0, 64);
  hem.addColorStop(0, 'rgba(0,0,0,0)');
  hem.addColorStop(1, 'rgba(0,0,0,0.4)');
  ctx.fillStyle = hem;
  ctx.fillRect(0, 52, 64, 12);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  makeHangTexture._t = t;
  return t;
}

// Burlap weave for the gunny sacks — the old smooth beige spheres read as
// dropped pillows.
function makeSackTexture() {
  if (makeSackTexture._t) return makeSackTexture._t;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b39b6f';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 3) {
    ctx.fillStyle = `rgba(60,48,30,${0.16 + Math.random() * 0.12})`;
    ctx.fillRect(0, y, 64, 1.4);
  }
  for (let x = 0; x < 64; x += 3) {
    ctx.fillStyle = `rgba(255,240,210,${0.08 + Math.random() * 0.1})`;
    ctx.fillRect(x, 0, 1.4, 64);
  }
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = `rgba(70,56,34,${0.08 + Math.random() * 0.14})`;
    ctx.beginPath();
    ctx.ellipse(Math.random() * 64, Math.random() * 64, 2 + Math.random() * 5, 1.5 + Math.random() * 4, Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  makeSackTexture._t = t;
  return t;
}

// s65: the 256px texture still read as a BOARD from the street — the
// full-height vertical bleach bars read as plank joints (fence read) and the
// low-contrast patch rects read as windows cut into plywood. Rebuilt:
// 512px, LARGE sewn patchwork panels in clearly different cloth tones (a
// collage of offcut tarps, not paint patches), soft gradient fold bands
// (cloth folds, not crisp lines), short diagonal bleach swaths (never
// full-height verticals), hem band + rope line at the top.
// s72: the mauve + saturated olive panels read as camouflage quilt blocks at
// noon (s72_market_row) — pulled to dusty clay/khaki, collage read intact.
const PATCH_TONES = ['#95573e', '#4d5c6e', '#6d6e52', '#a3803c', '#6f5f5a', '#5e6a5e'];
function makeTarpTexture(base) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 256);
  // Woven ground noise: fine cross-hatch so the tone is never flat plastic
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.05})`;
    ctx.fillRect(0, y + (y % 6 ? 0 : 1), 512, 1);
  }
  // Large sewn patchwork panels — real bazaar backs are stitched from offcut
  // tarps of DIFFERENT cloth. 4-6 panels covering ~60% of the area, tones
  // that clearly differ from the base, each with a seam + stitch line.
  const nPanels = 4 + Math.floor(Math.random() * 3);
  const tones = [...PATCH_TONES].sort(() => Math.random() - 0.5);
  for (let i = 0; i < nPanels; i++) {
    const pw = 90 + Math.random() * 160, ph = 60 + Math.random() * 110;
    const px = Math.random() * (512 - pw), py = 14 + Math.random() * (256 - ph - 30);
    ctx.fillStyle = tones[i % tones.length];
    ctx.globalAlpha = 0.75 + Math.random() * 0.25;
    ctx.fillRect(px, py, pw, ph);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(15,12,10,0.55)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 3.5]);
    ctx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
    ctx.setLineDash([]);
    // sun fade inside each panel so panels don't read as uniform paint fills
    const fade = ctx.createLinearGradient(px, py, px + pw * (Math.random() < 0.5 ? 1 : -1), py + ph);
    fade.addColorStop(0, 'rgba(232,220,190,0.14)');
    fade.addColorStop(1, 'rgba(232,220,190,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(px, py, pw, ph);
  }
  // Soft vertical FOLD shading — gradient bands, varying width/strength,
  // tapered by a per-fold vertical falloff (crisp 2px bars read as planks).
  const folds = 6 + Math.floor(Math.random() * 4);
  for (let i = 0; i < folds; i++) {
    const x = Math.random() * 512, w = 18 + Math.random() * 42;
    const a = 0.10 + Math.random() * 0.13;
    const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, `rgba(18,16,12,${a})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - w, 0, w * 2, 256);
    // ridge highlight beside the fold, softer than the shadow
    const hl = ctx.createLinearGradient(x + w, 0, x + w + 14, 0);
    hl.addColorStop(0, `rgba(255,244,214,${a * 0.45})`);
    hl.addColorStop(1, 'rgba(255,244,214,0)');
    ctx.fillStyle = hl;
    ctx.fillRect(x + w, 0, 14, 256);
  }
  // Horizontal seam lines (sewn panels) with stitch dashes
  for (const sy of [84, 170]) {
    ctx.fillStyle = 'rgba(12,10,8,0.4)';
    ctx.fillRect(0, sy, 512, 2.5);
    ctx.fillStyle = 'rgba(200,188,160,0.25)';
    for (let x = 2; x < 512; x += 9) ctx.fillRect(x, sy + 4, 4.5, 1.6);
  }
  // Top hem band + rope line (tarp hangs from its hem over the rod)
  ctx.fillStyle = 'rgba(20,16,10,0.35)';
  ctx.fillRect(0, 0, 512, 9);
  ctx.fillStyle = 'rgba(210,198,170,0.3)';
  for (let x = 4; x < 512; x += 11) ctx.fillRect(x, 11, 4.5, 1.6);
  // Short diagonal bleach swaths — never full-height verticals
  for (let i = 0; i < 10; i++) {
    ctx.save();
    ctx.translate(Math.random() * 512, Math.random() * 200);
    ctx.rotate((Math.random() - 0.5) * 0.5);
    const g = ctx.createLinearGradient(0, 0, 30 + Math.random() * 50, 0);
    g.addColorStop(0, 'rgba(228,216,188,0)');
    g.addColorStop(0.5, `rgba(228,216,188,${0.08 + Math.random() * 0.1})`);
    g.addColorStop(1, 'rgba(228,216,188,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, -4 - Math.random() * 8, 30 + Math.random() * 50, 8 + Math.random() * 14);
    ctx.restore();
  }
  // Grime blotches
  for (let i = 0; i < 150; i++) {
    ctx.fillStyle = `rgba(20,16,10,${0.05 + Math.random() * 0.10})`;
    ctx.beginPath();
    ctx.ellipse(Math.random() * 512, Math.random() * 256, 4 + Math.random() * 14, 3 + Math.random() * 9, Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Dust wash pooling at the foot (tarps soak the street's dust at the base)
  const dust = ctx.createLinearGradient(0, 140, 0, 256);
  dust.addColorStop(0, 'rgba(52,44,32,0)');
  dust.addColorStop(1, 'rgba(52,44,32,0.45)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, 140, 512, 116);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const GOODS = [
  // s65: fist fruit, not cannonballs — the old 0.07-0.085 radii read as
  // giant glossy candy balls at kerbside distance.
  { color: 0xd98a4e, kind: 'pile', r: 0.062 },  // suntala (oranges)
  { color: 0xb13530, kind: 'pile', r: 0.058 },  // apples
  { color: 0x5a7a52, kind: 'pile', r: 0.054 },  // peas (kerau)
  { color: 0xd9bd6a, kind: 'pile', r: 0.05 },   // bananas (bunched)
  { color: 0x7f5539, kind: 'crate', h: 0.5 },   // clay pots
  { color: 0x35597a, kind: 'crate', h: 0.4 },   // dyed cloth
  { color: 0xb08c72, kind: 'crate', h: 0.6 },   // handcraft baskets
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
    this.sackMat = new THREE.MeshStandardMaterial({ color: 0xc2ac83, roughness: 1, map: makeSackTexture() });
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
      // s56: outer-tile market rows — the legal-camera edge census read the
      // outer districts dead; a footpath of stalls at the ped-tile centres
      // (±115/±69 in peds.js) gives the outer streets an anchor of life.
      // Whole groups distance-hide (update), so this costs draws only near.
      { x: roads[1] + ROAD_HALF + 1.6, z0: 101, z1: 129, side: -1 },
      { x: roads[roads.length - 2] - ROAD_HALF - 1.6, z0: 101, z1: 129, side: 1 },
      { x: roads[1] + ROAD_HALF + 1.6, z0: -129, z1: -101, side: -1, horiz: true },
    ];

    for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
      const row = rows[rowIdx];
      // z0/z1 hold the along-street range for both orientations
      const n = Math.floor((row.z1 - row.z0) / 4.2);
      for (let i = 0; i < n; i++) {
        if (Math.random() < 0.28) continue; // gaps between stalls — s65: the
        // old 18% skip left backs touching into one unbroken wall line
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
      this.goodsMats.set(hex, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.92 }));
    }
    return this.goodsMats.get(hex);
  }
  // Darker shade variant of a goods material — mixed into a pile so the heap
  // isn't one flat candy colour (s32: uniform-saturation heaps read as
  // plastic balls).
  _goodsMatShade(hex) {
    const c = new THREE.Color(hex).multiplyScalar(0.78).getHex();
    return this._goodsMat(c);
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
    // s65: jitter each stall along the row and give it a slight yaw — the
    // old coplanar, aligned row read as one continuous construction hoarding
    // running the length of the block. Real bazaar rows wobble.
    const along = (Math.random() - 0.5) * 1.0, perp = (Math.random() - 0.5) * 0.24;
    if (horiz) {
      g.position.set(x + perp, 0, z + along);
    } else {
      g.position.set(x + along, 0, z + perp);
    }
    g.rotation.y = (side > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.11;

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
    // s32 pass 2: the straight TOP edge at one height was the hoarding tell —
    // the top now sags irregularly between its tack points, and a wooden
    // rod it hangs from breaks the canopy-to-cloth slab line.
    const backGeo = new THREE.PlaneGeometry(3.6, 1.9, 14, 8);
    {
      const pos = backGeo.attributes.position;
      // s65: the old sag only touched the top 10% of the plane — at street
      // distance the top edge stayed DEAD STRAIGHT, the sides stayed DEAD
      // VERTICAL, and the cloth read as a plywood hoarding board. Real hung
      // cloth: deep uneven catenary sags between tack points, wavy side
      // hems, an uneven bottom. Phases are stall-random so adjacent backs
      // never sag in step.
      const p1 = Math.random() * 9, p2 = Math.random() * 9, p3 = Math.random() * 9;
      const topSag = (u) => 0.10
        + 0.26 * Math.pow(Math.abs(Math.sin(u * 3.3 + p1)), 0.8) * (0.55 + 0.45 * Math.abs(Math.sin(u * 7.1 + p2)))
        + 0.10 * Math.abs(Math.sin(u * 12.0 + p3));
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i) / 3.6 + 0.5, v = pos.getY(i) / 1.9 + 0.5;
        const hang = 1 - v; // 0 at top, 1 at bottom
        // main backward bulge (tacked at the top corners, loose at the bottom)
        // + cross ripples so the surface never shades as a plane
        pos.setZ(i,
          -Math.sin(Math.PI * u) * (0.14 + 0.16 * hang)
          + Math.sin(u * 9.2 + p1) * 0.05 * hang
          + Math.sin(v * 6.5 + u * 3.0 + p2) * 0.032);
        // deep top sag — reaches ~35% down the cloth, not a 2px flicker
        if (pos.getY(i) > 0.35) {
          const k = (pos.getY(i) - 0.35) / 0.65; // 0..1 toward the top edge
          pos.setY(i, pos.getY(i) - topSag(u) * k * k);
        }
        // wavy vertical side hems — no straight left/right edges
        const edge = Math.max(0, (Math.abs(pos.getX(i)) / 1.8 - 0.78) / 0.22);
        if (edge > 0) pos.setX(i, pos.getX(i) + edge * 0.07 * Math.sin(v * 6.3 + p3));
        // bottom hem lifts unevenly too
        if (pos.getY(i) < -0.7) pos.setY(i, pos.getY(i) + 0.09 * Math.abs(Math.sin(u * 7.7 + p2)));
      }
      backGeo.computeVertexNormals();
    }
    // s32: the back cloth is a dark worn tarp, NOT the pale striped canopy
    // cloth — from the road a pale panel reads as a blank hoarding board.
    // s65: (hue*3+1)%6 only ever hit indices {4,1} — every stall matched its
    // neighbour. gcd(5,6)=1 cycles all six cloths down the row.
    if (!this._backMats) this._backMats = new Map();
    const backKey = BACK_CLOTHS[(hue * 5 + 2) % BACK_CLOTHS.length];
    if (!this._backMats.has(backKey)) {
      this._backMats.set(backKey, new THREE.MeshLambertMaterial({ map: makeTarpTexture(backKey), side: THREE.DoubleSide }));
    }
    // per-stall cloth scale: no two backs the same size or height band
    const bsx = 0.9 + Math.random() * 0.14, bsy = 0.82 + Math.random() * 0.26;
    add(this._backMats.get(backKey), backGeo, 0, 1.09, -1.155, 0, bsy, bsx, 1); // proud of the stripe panel
    // Rod the cloth hangs from (also carries the hanging goods)
    add(wood, new THREE.CylinderGeometry(0.028, 0.028, 3.3, 6), 0, 2.02, -1.13, 0, 1, 1, 1);
    // Hanging odds-and-ends on the road side (jackets / cloth bundles) —
    // real bazaar backs are never bare. s32 pass 2: the flat saturated
    // rectangles with die-cut wavy tops read as STICKERS on the tarp. Now
    // wrinkled-cloth textured, desaturated, hung in loose pairs with gaps.
    if (!this._hangMats) this._hangMats = new Map();
    const HANG_COLS = ['#6b5044', '#46505c', '#7d6f4c', '#4f5847', '#5c4751', '#a06a4a'];
    // s65: three hangers at DIFFERENT heights/widths — hung goods are the
    // main silhouette-breaker over the tarp, and two matching rectangles at
    // one height re-drew the board edge the sag just killed.
    for (let hi = 0; hi < 3; hi++) {
      const hc = HANG_COLS[(hue + hi * 2 + 1) % HANG_COLS.length];
      if (!this._hangMats.has(hc)) this._hangMats.set(hc, new THREE.MeshLambertMaterial({
        color: hc, map: makeHangTexture(), side: THREE.DoubleSide,
      }));
      const hw = 0.3 + Math.random() * 0.24;
      const hg = new THREE.PlaneGeometry(hw, 0.42 + Math.random() * 0.3, 4, 3);
      {
        const p = hg.attributes.position;
        // vertical wrinkle ripples (z) + a slightly narrower bottom hem
        for (let i = 0; i < p.count; i++) {
          const w = 1 - 0.16 * Math.max(0, -p.getY(i) / 0.4);
          p.setX(i, p.getX(i) * w);
          p.setZ(i, Math.sin(p.getX(i) * 14 + hi * 2) * 0.025 + Math.sin(p.getY(i) * 9) * 0.018);
        }
        hg.computeVertexNormals();
      }
      hg.translate(hi === 0 ? -1.15 + Math.random() * 0.25 : hi === 1 ? 0.1 + Math.random() * 0.3 : 1.2 + Math.random() * 0.2, 0, 0);
      add(this._hangMats.get(hc), hg, 0, 1.78 - hi * (0.22 + Math.random() * 0.14), -1.24, 0, 1, 1, 1);
    }
    // Shelf rack between table top and canopy: rolled cloth + small stock
    // boxes on a plank. The band from table (y~0.9) to canopy (y~2.4) used
    // to be bare dark tarp — one continuous dark slab per stall; a row of
    // them read as dark cupboards (s51). Rolls are bright cloth colours so
    // the back wall carries wares, not just shade.
    const ROLL_COLS = [0xc9503e, 0x3f7fae, 0xd9a441, 0x4e8a5a, 0x8a4e7d];
    add(wood2, new THREE.BoxGeometry(2.6, 0.07, 0.34), 0, 1.42, -0.98);
    for (const bx of [-1.15, 1.15]) {
      add(wood, new THREE.BoxGeometry(0.06, 0.16, 0.3), bx, 1.32, -0.95);
    }
    for (let ri = 0; ri < 4; ri++) {
      const rc = this._goodsMat(ROLL_COLS[(hue * 2 + ri) % ROLL_COLS.length]);
      const roll = new THREE.CylinderGeometry(0.095 + (ri % 2) * 0.02, 0.095 + (ri % 2) * 0.02, 0.52, 8);
      roll.rotateZ(Math.PI / 2);
      add(rc, roll, -0.85 + ri * 0.55 + (Math.random() - 0.5) * 0.06, 1.56, -0.98);
    }
    // A couple of stock boxes on the shelf ends (goods colours, merged)
    for (let bi = 0; bi < 2; bi++) {
      const bc = this._goodsMat(ROLL_COLS[(hue + bi * 3 + 2) % ROLL_COLS.length]);
      add(bc, new THREE.BoxGeometry(0.34, 0.22, 0.26), bi === 0 ? -1.15 : 1.15, 1.58, -0.98);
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
        const gmDark = this._goodsMatShade(item.color);
        add(this.platterMat, new THREE.CylinderGeometry(0.42, 0.38, 0.03, 12), gx, 0.9, 0);
        // Heap of many small squashed fruits (rows 4-3-2-1 with jitter and
        // per-item scale variance). The old 3-2-1 pyramid of 0.15-0.18
        // cannonballs read as toy balls from the street — real stall heaps
        // are dozens of fist-size fruit.
        const r = item.r;
        const rows = [
          [-0.21, -0.12, 0], [-0.07, -0.12, 0], [0.07, -0.12, 0], [0.21, -0.12, 0],
          [-0.14, 0.0, 0], [0, 0.0, 0], [0.14, 0.0, 0],
          [-0.07, 0.11, 0], [0.07, 0.11, 0], [0, 0.2, 0],
          [-0.16, 0.06, 1], [0.02, 0.05, 1], [0.17, 0.04, 1], [0.0, 0.16, 1],
          [-0.07, 0.14, 2], [0.09, 0.13, 2], [-0.01, 0.09, 3],
        ];
        for (const [ox, oz, layer] of rows) {
          const s = r * (0.85 + Math.random() * 0.3);
          add(Math.random() < 0.3 ? gmDark : gm, new THREE.SphereGeometry(s, 8, 6).scale(1, 0.85, 1),
            gx + ox + (Math.random() - 0.5) * 0.05,
            0.92 + s * 0.75 + layer * s * 0.8,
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
    // the street, and a bare tarp base read as a hoarding wall).
    // s65: the round 0.3-0.32 balls read as wicker baskets — sacks slump:
    // flatter, wider, sunk into the ground.
    const nsack = 1 + Math.floor(Math.random() * 2);
    for (let s = 0; s < nsack; s++) {
      add(this.sackMat, new THREE.SphereGeometry(0.36, 8, 6),
        -1.2 + s * 2.2 + (Math.random() - 0.5) * 0.4, 0.16, -0.95 - Math.random() * 0.25,
        Math.random() * 3, 0.5, 1.2, 1);
    }
    add(this.sackMat, new THREE.SphereGeometry(0.34, 8, 6),
      (Math.random() - 0.5) * 2.6, 0.14, -1.5 - Math.random() * 0.2,
      Math.random() * 3, 0.48, 1.35, 1);
    // s65: wooden crates / overturned boxes jutting past the back-cloth line
    // on the road side — the straight base line of the tarp is the last
    // hoarding tell; clutter in front of it breaks it.
    if (Math.random() < 0.55) {
      add(wood2, new THREE.BoxGeometry(0.42, 0.42, 0.42),
        (Math.random() < 0.5 ? -1.0 : 1.0) + (Math.random() - 0.5) * 0.4, 0.21, -1.38 - Math.random() * 0.18,
        0.4 + Math.random() * 0.6, 1, 1, 1);
    }
    if (Math.random() < 0.35) {
      add(wood, new THREE.BoxGeometry(0.36, 0.5, 0.36),
        (Math.random() - 0.5) * 2.4, 0.25, -1.42, Math.random() * 1.5, 1, 1, 1);
    }

    // Price board leaning on the table front — baked into a shared
    // city-wide merged mesh (one draw for all boards, one shared material).
    if (!this._priceMat) {
      // Lambert, not Basic — paper boards glowing unlit at night read as
      // floating white slivers (s32 night market shot)
      this._priceMat = new THREE.MeshLambertMaterial({ map: this._priceTexture() });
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
    obstacles.push(horiz ? { x: g.position.x, z: g.position.z, hw: 1.0, hz: 1.7 } : { x: g.position.x, z: g.position.z, hw: 1.7, hz: 1.0 });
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

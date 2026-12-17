import * as THREE from 'three';
import { roads, ROAD_HALF } from './city.js';

// Stunt ramps: drive up fast, catch air, land clean — score air time and
// distance. Airborne vehicles get simple ballistic physics handled by main.
//
// VISUAL REBUILD (session 11): the old ramp was a thin tilted box — it floated
// above the road with open triangles under the deck and its sunlit UNDERSIDE
// read as a giant flat saturated-orange plank (worst toy-tell of the s11
// evidence batch). Now a solid triangular-prism wedge dressed as a hand-built
// timber stunt ramp: worn plank deck with a faded chevron band, braced plank
// sides, red-oxide back wall, slope rails, hazard lip board, worn road decals.

const RAMP_LEN = 7;
// 3.2 wide: a swung traffic car (centre ±3.8, half ~0.85) clears the deck
// flank (1.6) with ~1.3m to spare — at 4 wide there is no lateral band on a
// 10m road that fits a car between the ramp and the kerbside parked row.
const RAMP_W = 3.2;
const RAMP_H = 2.2;

// ---------- canvas textures (all Lambert, sun-bleached, dusty) ----------

function _tex(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Deck: planks across the travel direction, tire streaks, dust, faded
// chevron band near the lip (v=1 is the lip).
let deckTexCache = null;
function deckTexture() {
  if (deckTexCache) return deckTexCache;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#57504a';
  x.fillRect(0, 0, 256, 256);
  // plank courses (across the ramp = horizontal rows in UV)
  for (let y = 0; y < 256; y += 18) {
    x.fillStyle = ['#5d564f', '#534d47', '#615a52', '#4f4944'][(y / 18) % 4 | 0];
    x.fillRect(0, y, 256, 16);
    x.fillStyle = 'rgba(30,26,22,0.55)';
    x.fillRect(0, y + 16, 256, 2);
    // staggered end joints + nail stains
    const j = ((y * 7) % 200) + 20;
    x.fillRect(j, y, 2, 16);
    x.fillStyle = 'rgba(90,60,40,0.35)';
    x.fillRect(j + 8, y + 5, 3, 3);
  }
  // dust washes
  for (let i = 0; i < 26; i++) {
    x.fillStyle = `rgba(190,170,140,${0.04 + Math.random() * 0.07})`;
    x.beginPath();
    x.ellipse(Math.random() * 256, Math.random() * 256, 12 + Math.random() * 40, 8 + Math.random() * 20, Math.random() * 3, 0, 7);
    x.fill();
  }
  // tire streaks up the middle (dark, smudged)
  for (const cx of [96, 160]) {
    const g = x.createLinearGradient(cx - 14, 0, cx + 14, 0);
    g.addColorStop(0, 'rgba(25,22,20,0)');
    g.addColorStop(0.5, 'rgba(25,22,20,0.5)');
    g.addColorStop(1, 'rgba(25,22,20,0)');
    x.fillStyle = g;
    x.fillRect(cx - 14, 0, 28, 256);
  }
  // faded chevron band just below the lip
  const y0 = 210;
  x.fillStyle = 'rgba(196,168,74,0.8)';
  x.fillRect(0, y0, 256, 30);
  x.fillStyle = 'rgba(40,36,32,0.85)';
  for (let i = -1; i < 9; i++) {
    x.save();
    x.translate(i * 32, y0);
    x.beginPath();
    x.moveTo(0, 30); x.lineTo(16, 0); x.lineTo(28, 0); x.lineTo(12, 30);
    x.closePath(); x.fill();
    x.restore();
  }
  // scuff the band
  for (let i = 0; i < 60; i++) {
    x.fillStyle = 'rgba(87,80,74,0.5)';
    x.fillRect(Math.random() * 256, y0 + Math.random() * 30, 2 + Math.random() * 8, 1 + Math.random() * 3);
  }
  deckTexCache = _tex(c);
  return deckTexCache;
}

// Sides: weathered planks + painted red-oxide X-brace (hand-built look).
let sideTexCache = null;
function sideTexture() {
  if (sideTexCache) return sideTexCache;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#6f6353';
  x.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 22) {
    x.fillStyle = ['#756857', '#665b4c', '#7d7060', '#5e5346'][(y / 22) % 4 | 0];
    x.fillRect(0, y, 256, 20);
    x.fillStyle = 'rgba(28,24,20,0.5)';
    x.fillRect(0, y + 20, 256, 2);
  }
  // red-oxide frame + diagonal brace
  x.strokeStyle = 'rgba(122,64,50,0.9)';
  x.lineWidth = 14;
  x.strokeRect(7, 7, 242, 242);
  x.lineWidth = 11;
  x.beginPath(); x.moveTo(14, 14); x.lineTo(242, 242); x.stroke();
  x.beginPath(); x.moveTo(242, 14); x.lineTo(14, 242); x.stroke();
  // wear: chipped paint, pale scuffs, dust
  for (let i = 0; i < 140; i++) {
    x.fillStyle = `rgba(${170 + Math.random() * 40 | 0},${150 + Math.random() * 40 | 0},${120 + Math.random() * 30 | 0},${0.05 + Math.random() * 0.12})`;
    x.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 14, 1 + Math.random() * 6);
  }
  for (let i = 0; i < 30; i++) {
    x.fillStyle = 'rgba(40,34,28,0.25)';
    x.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 10, 2 + Math.random() * 4);
  }
  sideTexCache = _tex(c);
  return sideTexCache;
}

// Back wall: darker vertical planks, red-oxide frame, worn stencil.
let backTexCache = null;
function backTexture() {
  if (backTexCache) return backTexCache;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#4e453c';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 20) {
    x.fillStyle = ['#544a41', '#483f37', '#584e44'][(i / 20) % 3 | 0];
    x.fillRect(i, 0, 18, 256);
    x.fillStyle = 'rgba(25,21,18,0.5)';
    x.fillRect(i + 18, 0, 2, 256);
  }
  x.strokeStyle = 'rgba(110,58,45,0.85)';
  x.lineWidth = 12;
  x.strokeRect(6, 6, 244, 244);
  x.fillStyle = 'rgba(224,200,130,0.9)';
  x.font = 'bold 46px sans-serif';
  x.textAlign = 'center';
  x.fillText('STUNT', 128, 150);
  x.strokeStyle = 'rgba(40,34,28,0.5)';
  x.lineWidth = 2;
  x.strokeText('STUNT', 128, 150);
  for (let i = 0; i < 120; i++) {
    x.fillStyle = `rgba(30,26,22,${0.1 + Math.random() * 0.2})`;
    x.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 12, 2 + Math.random() * 5);
  }
  backTexCache = _tex(c);
  return backTexCache;
}

// Hazard stripes for the lip board.
let lipTexCache = null;
function lipTexture() {
  if (lipTexCache) return lipTexCache;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 32;
  const x = c.getContext('2d');
  x.fillStyle = '#b3a05c';
  x.fillRect(0, 0, 128, 32);
  x.fillStyle = '#33302b';
  for (let i = -1; i < 8; i++) {
    x.beginPath();
    x.moveTo(i * 16, 32); x.lineTo(i * 16 + 16, 0); x.lineTo(i * 16 + 24, 0); x.lineTo(i * 16 + 8, 32);
    x.closePath(); x.fill();
  }
  for (let i = 0; i < 40; i++) {
    x.fillStyle = 'rgba(90,82,70,0.4)';
    x.fillRect(Math.random() * 128, Math.random() * 32, 2 + Math.random() * 6, 1 + Math.random() * 3);
  }
  lipTexCache = _tex(c);
  return lipTexCache;
}

// Worn painted chevron decal for the road on the approach (Lambert — the old
// MeshBasicMaterial yellow planes glowed unlit through shadow, the classic
// "chalk smear" bug class).
let decalTexCache = null;
function decalTexture() {
  if (decalTexCache) return decalTexCache;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const x = c.getContext('2d');
  x.clearRect(0, 0, 128, 64);
  x.fillStyle = 'rgba(178,158,80,0.85)';
  for (let i = 0; i < 4; i++) {
    x.save();
    x.translate(12 + i * 32, 0);
    x.beginPath();
    x.moveTo(0, 64); x.lineTo(20, 0); x.lineTo(30, 0); x.lineTo(10, 64);
    x.closePath(); x.fill();
    x.restore();
  }
  for (let i = 0; i < 50; i++) {
    x.clearRect(Math.random() * 128, Math.random() * 64, 2 + Math.random() * 7, 1 + Math.random() * 4);
  }
  const t = _tex(c);
  decalTexCache = t;
  return t;
}

// ---------- solid wedge geometry (triangular prism) ----------
// Local frame: +z = launch direction (lip), +y up. Duplicated verts per face
// for flat normals + clean UVs. v runs 0 (low edge) -> 1 (lip) on the deck.

function wedgeGeometry() {
  const L = RAMP_LEN, W = RAMP_W, H = RAMP_H;
  const A = [-W / 2, 0, -L / 2], B = [W / 2, 0, -L / 2];
  const C = [W / 2, H, L / 2], D = [-W / 2, H, L / 2];
  const E = [-W / 2, 0, L / 2], F = [W / 2, 0, L / 2];
  const pos = [], uv = [], idx = [];
  let n = 0;
  const quad = (a, b, c, d, uva, uvb, uvc, uvd) => {
    pos.push(...a, ...b, ...c, ...d);
    uv.push(...uva, ...uvb, ...uvc, ...uvd);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    n += 4;
  };
  const tri = (a, b, c, uva, uvb, uvc) => {
    pos.push(...a, ...b, ...c);
    uv.push(...uva, ...uvb, ...uvc);
    idx.push(n, n + 1, n + 2);
    n += 3;
  };
  // deck (outward +y): A D C B
  quad(A, D, C, B, [0, 0], [0, 1], [1, 1], [1, 0]);
  // back (outward +z): E F C D
  quad(E, F, C, D, [0, 0], [1, 0], [1, 1], [0, 1]);
  // bottom (outward -y): A B F E
  quad(A, B, F, E, [0, 0], [1, 0], [1, 1], [0, 1]);
  // sides (outward ±x)
  tri(A, E, D, [0, 0], [1, 0], [1, 1]);
  tri(B, C, F, [0, 0], [1, 1], [1, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.clearGroups();
  g.addGroup(0, 6, 0);    // deck
  g.addGroup(6, 6, 1);    // back
  g.addGroup(12, 6, 2);   // bottom
  g.addGroup(18, 3, 2);   // side left (timber)
  g.addGroup(21, 3, 2);   // side right (timber)
  g.computeVertexNormals();
  return g;
}

export class Ramp {
  constructor(scene, x, z, angleY) {
    this.pos = new THREE.Vector3(x, 0, z);
    this.angle = angleY;         // facing (launch direction)

    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = angleY;

    const timber = new THREE.MeshLambertMaterial({ color: 0xa89a86, map: sideTexture() });
    const deckMat = new THREE.MeshLambertMaterial({ color: 0xbdb2a4, map: deckTexture() });
    const backMat = new THREE.MeshLambertMaterial({ color: 0x9a8d7e, map: backTexture() });
    const railMat = new THREE.MeshLambertMaterial({ color: 0x7a4438 });
    const lipMat = new THREE.MeshLambertMaterial({ color: 0xcaba86, map: lipTexture() });

    // Solid wedge: deck plank top, braced sides, plank back + bottom
    const wedge = new THREE.Mesh(wedgeGeometry(), [deckMat, backMat, timber]);
    wedge.castShadow = true;
    wedge.receiveShadow = true;
    g.add(wedge);

    // Slope rails along both deck edges + hazard lip board
    const SL = Math.hypot(RAMP_LEN, RAMP_H);
    const alpha = Math.atan2(RAMP_H, RAMP_LEN);
    for (const sx of [-(RAMP_W / 2 - 0.07), RAMP_W / 2 - 0.07]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, SL), railMat);
      rail.position.set(sx, RAMP_H / 2 + 0.09, 0);
      rail.rotation.x = -alpha;
      rail.castShadow = true;
      g.add(rail);
    }
    const lip = new THREE.Mesh(new THREE.BoxGeometry(RAMP_W, 0.16, 0.1), lipMat);
    lip.position.set(0, RAMP_H + 0.1, RAMP_LEN / 2 + 0.03);
    lip.castShadow = true;
    g.add(lip);

    // Worn painted chevrons on the approach road (Lambert, receive shadow)
    const decalMat = new THREE.MeshLambertMaterial({
      map: decalTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
    });
    const decalGeo = new THREE.PlaneGeometry(RAMP_W * 0.9, 1.3);
    for (let i = 0; i < 3; i++) {
      const d = RAMP_LEN / 2 + 2 + i * 2.4;
      const s = new THREE.Mesh(decalGeo, decalMat);
      s.rotation.x = -Math.PI / 2;
      s.position.set(0, 0.055, d);
      s.receiveShadow = true;
      g.add(s);
    }

    scene.add(g);
    this.group = g;

    // Axis-aligned footprint obstacle (ramps sit at 0/±π/2, so the AABB is
    // exact). Traffic AI swings toward the kerb around these; the player is
    // NOT obstructed by them (climb physics owns the deck).
    const along = (Math.abs(Math.sin(angleY)) > 0.5) ? RAMP_LEN / 2 + 0.4 : RAMP_W / 2 + 0.4;
    const across = (Math.abs(Math.sin(angleY)) > 0.5) ? RAMP_W / 2 + 0.4 : RAMP_LEN / 2 + 0.4;
    this.obstacle = { x, z, hw: across, hz: along };

    // Launch zone in ramp-local frame
    this.halfW = RAMP_W / 2;
  }

  // Height of ramp surface at world point (if within footprint), else null.
  // Local coords: forward = launch dir.
  surfaceAt(px, pz) {
    const dx = px - this.pos.x;
    const dz = pz - this.pos.z;
    const sin = Math.sin(this.angle);
    const cos = Math.cos(this.angle);
    const fwd = dx * sin + dz * cos;      // along launch dir
    const side = dx * cos - dz * sin;     // lateral
    if (Math.abs(side) > RAMP_W / 2 || fwd < -RAMP_LEN / 2 || fwd > RAMP_LEN / 2) return null;
    const t = (fwd + RAMP_LEN / 2) / RAMP_LEN; // 0 at back, 1 at lip
    return Math.max(0.05, t * RAMP_H);
  }

  // Fraction along the ramp (0..1) or null
  fractionAt(px, pz) {
    const dx = px - this.pos.x;
    const dz = pz - this.pos.z;
    const sin = Math.sin(this.angle);
    const cos = Math.cos(this.angle);
    const fwd = dx * sin + dz * cos;
    const side = dx * cos - dz * sin;
    if (Math.abs(side) > RAMP_W / 2 || fwd < -RAMP_LEN / 2 || fwd > RAMP_LEN / 2) return null;
    return (fwd + RAMP_LEN / 2) / RAMP_LEN;
  }
}

export class Stunts {
  constructor(scene) {
    // A few ramps around town, pointed along open road
    this.ramps = [
      new Ramp(scene, roads[3], roads[3] + 8, 0),
      new Ramp(scene, roads[2] + 6, roads[4], Math.PI / 2),
      new Ramp(scene, roads[5], roads[2] - 6, Math.PI),
      new Ramp(scene, roads[1] - 8, roads[4] + 4, -Math.PI / 2),
    ];
    // Footprint AABBs for AI avoidance (traffic swing + police deflection)
    this.obstacles = this.ramps.map(r => r.obstacle);
    this.airTime = 0;
    this.airStartPos = null;
    this.onStunt = null; // (airTime, distance, score) => void
  }

  // Returns surface height under vehicle or 0 (ground)
  supportAt(pos) {
    for (const r of this.ramps) {
      const h = r.surfaceAt(pos.x, pos.z);
      if (h !== null) return h;
    }
    return 0;
  }

  // Handles airborne physics + scoring. Called after the vehicle's normal
  // update. Uses v._vy for vertical motion (updatePlayer recomposes v.vel).
  update(dt, v) {
    const support = this.supportAt(v.pos.x, v.pos.z);
    const frac = this._frac(v.pos.x, v.pos.z);

    if (!v._airborne) {
      if (support > 0.05 && frac !== null) {
        // Climbing the ramp face
        v.pos.y = support;
        v._vy = (v.speed * RAMP_H) / RAMP_LEN;
        if (frac > 0.92 && v.speed > 9) {
          v._airborne = true;
          this.airTime = 0.001;
          this.airStartPos = v.pos.clone();
        }
      } else if (v.pos.y > 0.02) {
        // Rolled off the low end — settle down
        v.pos.y = Math.max(0, v.pos.y - 12 * dt);
        v._vy = 0;
      }
    } else {
      // Ballistic
      this.airTime += dt;
      v._vy -= 22 * dt;
      v.pos.y += v._vy * dt;
      const ground = Math.max(0, support);
      if (v.pos.y <= ground) {
        v.pos.y = ground;
        v._airborne = false;
        const dist = this.airStartPos
          ? Math.hypot(v.pos.x - this.airStartPos.x, v.pos.z - this.airStartPos.z)
          : 0;
        v._vy = 0;
        if (this.airTime > 0.45) {
          const score = Math.round(this.airTime * 120 + dist * 6);
          if (this.onStunt) this.onStunt(this.airTime, dist, score);
        }
        this.airTime = 0;
        this.airStartPos = null;
      }
    }

    v.mesh.position.y = v.pos.y;
  }

  _frac(pos) {
    for (const r of this.ramps) {
      const f = r.fractionAt(pos.x, pos.z);
      if (f !== null) return f;
    }
    return null;
  }
}

export { RAMP_H };

import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { roads, SPACING, GRID_N, ROAD_HALF, makeGlowTexture } from './city.js';
import { Assets, deepClone } from './assets.js';

// Unified vehicle system: every vehicle (scooter, hatchback, microbus, tempo,
// police cruiser) is the same class in one of three modes:
//   'ai'     — lane-driving traffic
//   'player' — driven by the player
//   'parked' — sitting still, free to be entered (jacked)
// Cars, vans and trucks are real CC0 models (Kenney Car Kit). The scooter is
// a real CC-BY Poly model (see CREDITS.md); the tempo (auto-rickshaw) remains
// a composed body — extruded shells over real Kenney wheels — until a GLB
// source for it turns up.

export const LANE = 2.6;

// Nepal street fleet: sun-faded, dusty paint. Whites and silvers still lead
// real traffic, but the old 5-of-12 neutral weighting plus the forced-white
// ambulance/police/delivery saturated whole streets into a monochrome toy
// set (s35 lineup verdict: 9/10 visible vehicles white/grey). Now ~25%
// neutral, the rest dusty saturated — real KTM streets carry plenty of red
// Marutis, blue micros, teal delivery vans, taxi-gold sedans.
export const CAR_COLORS = [
  0xd9d6cd, 0xd9d6cd,           // dusty white
  0xc3c6ca,                     // silver
  0x99392e, 0x99392e,           // dusty red
  0x3c5a74, 0x3c5a74,           // steel blue
  0x454b52,                     // black (lifted off true black: body vs trim
                                // 0x2b3035 must stay distinguishable or the
                                // car reads as one silhouette lump, s38)
  0x8e9399,                     // grey
  0x6e7566,                     // olive
  0xb3a071,                     // faded gold
  0x516b5e,                     // faded green
  0xb06a3a,                     // dusty orange (jeep/micro)
  0x2f6f6a,                     // delivery teal
  0x6e2a3a,                     // maroon
  0x4a7fa0,                     // sky blue
  0xc9a227,                     // taxi mustard
];
export const TEMPO_COLORS = [0x2e5470, 0x8a6a4e, 0x66703f];
// Real-world bike paints — saturated toy hues read as plastic under sun
export const SCOOTER_COLORS = [0xff6b35, 0xb3202a, 0x1d2126, 0xe8e3d5, 0x3d5a77, 0x7d8288];

function mat(color, emissive = 0, emissiveIntensity = 0) {
  return new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity, roughness: 0.6, metalness: 0.15 });
}
// Gloss painted bodywork: low roughness so the sky/sun catches a specular
// streak — flat matte paint is the #1 "toy plastic" tell.
function paintMat(color) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.05 });
}
function trimMat() {
  return new THREE.MeshStandardMaterial({ color: 0x1d2126, roughness: 0.85, metalness: 0 });
}

// Brand plate for the delivery case (original fake brand)
function makeBrandTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c8352b';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#fff7e0';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 122, 58);
  ctx.fillStyle = '#fff7e0';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MAYHEM', 64, 28);
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('EXPRESS · 30 MIN', 64, 48);
  return new THREE.CanvasTexture(c);
}

// s65: the delivery case shipped as a flat 0xf2ead8 cube — from the chase
// cam it was the single largest surface on screen and read as unpainted
// foam. Printed-wrap texture: moulded halves seam, recess panel lines,
// scuffs, base grime, lid shadow, and the brand band printed across the
// middle (baked into the texture — separate decal planes intersected the
// tilted box and clipped into pink wedges). Shared by every scooter.
let _caseTex = null;
function makeCaseTexture() {
  if (_caseTex) return _caseTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#efe7d4';
  ctx.fillRect(0, 0, 128, 128);
  // vertical seam where the moulded halves meet
  ctx.fillStyle = 'rgba(60,52,40,0.18)';
  ctx.fillRect(63, 0, 2.5, 128);
  // recessed panel line
  ctx.strokeStyle = 'rgba(60,52,40,0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 12, 108, 104);
  // handling scuffs (under the print — a case gets scuffed first, printed after)
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = `rgba(90,80,60,${0.05 + Math.random() * 0.09})`;
    ctx.beginPath();
    ctx.ellipse(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 7, 1.5 + Math.random() * 4, Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // printed brand wrap around the middle
  ctx.fillStyle = '#c8352b';
  ctx.fillRect(0, 44, 128, 30);
  ctx.strokeStyle = '#fff7e0';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(3, 46, 122, 26);
  ctx.fillStyle = '#fff7e0';
  ctx.textAlign = 'center';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('MAYHEM EXPRESS', 64, 62);
  // road grime pooling at the base + lid shadow
  const g = ctx.createLinearGradient(0, 90, 0, 128);
  g.addColorStop(0, 'rgba(70,60,40,0)');
  g.addColorStop(1, 'rgba(70,60,40,0.35)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 90, 128, 38);
  const t = ctx.createLinearGradient(0, 0, 0, 10);
  t.addColorStop(0, 'rgba(50,44,32,0.3)');
  t.addColorStop(1, 'rgba(50,44,32,0)');
  ctx.fillStyle = t;
  ctx.fillRect(0, 0, 128, 10);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _caseTex = tex;
  return tex;
}

// ---------- shared model helpers ----------

// Shared lamp-lens textures: dark housing bezel + inner glass with a soft
// highlight, so a lamp reads as a LENS up close instead of a flat saturated
// square pasted on the body (s30: the old bare boxes were the worst close-
// range toy tell left on vehicles). One canvas per colour, shared by every
// vehicle — the per-frame emissive drive still does all the night glowing.
let _tailLensTex = null, _headLensTex = null;
function lensTexture(kind) {
  const cached = kind === 'tail' ? _tailLensTex : _headLensTex;
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const bezel = kind === 'tail' ? '#161112' : '#1c2024';
  const ring = kind === 'tail' ? '#4a3a3e' : '#788089';
  const glass = kind === 'tail' ? '#5e1010' : '#8f7740';
  const hi = kind === 'tail' ? '#9c3830' : '#d8bc72';
  x.fillStyle = bezel;
  x.fillRect(0, 0, 64, 64);
  // chrome-ish bezel ring, wide enough to read at 15cm
  x.strokeStyle = ring;
  x.lineWidth = 6;
  x.strokeRect(5, 5, 54, 54);
  // inner glass
  x.fillStyle = glass;
  x.fillRect(14, 14, 36, 36);
  // soft top-left highlight (the sky catch that sells curved glass)
  x.fillStyle = hi;
  x.globalAlpha = 0.55;
  x.fillRect(18, 17, 18, 5);
  x.globalAlpha = 0.25;
  x.fillRect(18, 25, 18, 4);
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  if (kind === 'tail') _tailLensTex = t; else _headLensTex = t;
  return t;
}

// Raycast the body's own surface at the lamp height so lamps mount ON the
// tail/nose face — the old bbox-fixed placement floated lamps PAST tapered
// body corners, half hanging in air beside the rear panel (s30 tail_pads).
function surfaceZ(g, sx, y, zOutside, dirSign) {
  g.updateMatrixWorld(true);
  const originW = new THREE.Vector3(sx, y, zOutside).applyMatrix4(g.matrixWorld);
  const dirW = new THREE.Vector3(0, 0, dirSign).transformDirection(g.matrixWorld);
  _ray.set(originW, dirW);
  const hits = _ray.intersectObject(g, true);
  if (!hits.length) return null;
  // first hit that isn't a wheel — a lamp must mount on bodywork, not on a
  // tyre that happens to stand proud at the corner
  const hit = hits.find(h => !(h.object.name && h.object.name.includes('wheel'))) || hits[0];
  // world hit point -> group-local z (uniform scale, no yaw at build time)
  return (hit.point.z - g.position.z) / (g.scale.x || 1);
}

// Rear lights + front lamps mounted from the model's own surface, all sharing
// one emissive material per vehicle (driven per-frame in main.js).
function addVehicleLights(g) {
  // Children are positioned in g's LOCAL space; the world-space bbox must be
  // divided by the group scale before use.
  const box = new THREE.Box3().setFromObject(g);
  const s = g.scale.x || 1;
  const size = box.getSize(new THREE.Vector3()).divideScalar(s);
  const min = box.min.clone().divideScalar(s);
  const zRear = min.z - 0.06 / s;
  const zFront = min.z + size.z + 0.06 / s;
  const y = min.y + size.y * 0.42;
  // Lens slabs: textured glass bezel + per-frame emissive. The bbox ends AT
  // the protruding lamp faces, so the lens must sit proud of the SURFACE the
  // raycast finds (half-embedded reads as part of the body at a glance, and
  // the depth fight the s19 note warns about only happened when the slab
  // straddled the bbox plane AND intersected an existing lamp mesh).
  const tailMat = new THREE.MeshStandardMaterial({
    map: lensTexture('tail'), color: 0xffffff, emissive: 0xff2a2a, emissiveIntensity: 0.15, roughness: 0.35, metalness: 0.1,
  });
  tailMat.userData.fullTex = true;
  const headMat = new THREE.MeshStandardMaterial({
    map: lensTexture('head'), color: 0xffffff, emissive: 0xffc94d, emissiveIntensity: 0.2, roughness: 0.35, metalness: 0.1,
  });
  headMat.userData.fullTex = true;
  const w = size.x * 0.085, h = size.y * 0.075;
  for (const sx of [min.x + size.x * 0.28, min.x + size.x * 0.72]) {
    // step inward if this x is past a tapered tail/nose face
    let lx = sx, tz = surfaceZ(g, lx, y, zRear - 1.5, 1);
    for (let i = 0; i < 6 && tz === null; i++) {
      lx += (sx > (min.x + size.x / 2) ? -1 : 1) * 0.09;
      tz = surfaceZ(g, lx, y, zRear - 1.5, 1);
    }
    if (tz !== null) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), tailMat);
      t.position.set(lx, y, tz + 0.028);
      g.add(t);
    }
    // s73: the headlamp y sat at 42% of the bbox height — right for
    // sedan noses, but on the cab-forward Quaternius ambulance the first
    // surface at that height from the front is the WINDSHIELD GLASS, so
    // both amber lens slabs mounted on the glass and read as two cream
    // Post-it notes (s73_ambu_34 zoom; bisect: not driver/pod/lens slab
    // deletion — the slabs themselves). March the ray DOWN (stepping x
    // inward if the nose tapers away) until the hit is on the
    // near-vertical nose face (within 0.45 of zFront) — a lamp must mount
    // on the nose, never on raked glass. Generic: any future cab-forward
    // micro gets the same guard.
    let lx2 = sx, hy = y, hz = surfaceZ(g, lx2, hy, zFront + 1.5, -1);
    for (let i = 0; i < 14 && (hz === null || hz < zFront - 0.45); i++) {
      if (hy - size.y * 0.06 > min.y + h) {
        hy -= size.y * 0.06;
      } else {
        lx2 += (sx > (min.x + size.x / 2) ? -1 : 1) * 0.09;
        if (Math.abs(lx2 - (min.x + size.x / 2)) > size.x * 0.30) break;
      }
      hz = surfaceZ(g, lx2, hy, zFront + 1.5, -1);
    }
    let hx = lx2;
    for (let i = 0; i < 6 && hz === null; i++) {
      hx += (sx > (min.x + size.x / 2) ? -1 : 1) * 0.09;
      hz = surfaceZ(g, hx, hy, zFront + 1.5, -1);
    }
    if (hz !== null && hz >= zFront - 0.45) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), headMat);
      hl.position.set(hx, hy, hz - 0.028);
      g.add(hl);
    }
  }
  return { tailMat, headMat };
}

// A seated driver (static posed background human) dropped into the cabin.
// Seat height/depth are read from the body so every cabin fits.
function addDriver(g, side = 0.45, scale = 0.85, headZOv = null) {
  // Local-space seat placement (see note in addVehicleLights).
  const box = new THREE.Box3().setFromObject(g);
  const s = g.scale.x || 1;
  const size = box.getSize(new THREE.Vector3()).divideScalar(s);
  const min = box.min.clone().divideScalar(s);
  const driver = Assets.cloneBg(Math.random() < 0.5 ? 'Male_Sitting' : 'Female_Sitting');
  driver.scale.multiplyScalar(scale);
  // precise=true: the Sitting GLB's BIND pose is standing — a plain
  // setFromObject returned the ~2.1 m standing box for a ~1.2 m seated render
  // (s19 probe: dBoxMaxY 2.17 vs a roof that clamps at 2.0). The precise box
  // applies the skeleton pose and measures the driver as actually rendered.
  const dBox = new THREE.Box3().setFromObject(driver, true);
  // dBox is computed AFTER driver.scale was multiplied — it already includes
  // `scale`. The old *scale factors here double-scaled the head extent, so
  // headY underestimated by ~0.18 and the clamp below seated every skull
  // THROUGH the roof (s19 carview top view).
  let y = Math.max(0.02, min.y + size.y * 0.17 - dBox.min.y);
  // Head-through-the-roof clamp. The old global-bbox clamp failed because
  // the body bbox max is set by roof-high appendages (the sedan-sports rear
  // wing), not the cabin roof — the head stayed under the WING but poked
  // through the roof beside it (s19 carview top view). Fix: raycast DOWN at
  // the head's own XZ from above the body; the first hit IS the surface
  // above the driver (roof, or canopy on tempos/micros).
  // cloneCar has already rescaled (scale s) and re-seated the group by the
  // time we run, and the raycaster works in WORLD space while driver
  // position is local: do the round-trip through g's matrixWorld exactly.
  const headX = min.x + size.x * side;
  // headZ override: callers that re-seat the driver AFTER this clamp (the
  // tempo moves him to z 0.35 behind the windshield) must move him BEFORE —
  // the roof at the new XZ can be much lower than at the default spot, and
  // the clamp was measured at the old XZ (s59: tempo scalp through the
  // canopy nose slope). Pass the final z here.
  const headZ = headZOv != null ? headZOv : min.z + size.z * 0.52;
  g.updateMatrixWorld(true);
  const originW = new THREE.Vector3(headX, min.y + size.y + 1.0, headZ).applyMatrix4(g.matrixWorld);
  const dirW = new THREE.Vector3(0, -1, 0).transformDirection(g.matrixWorld);
  _ray.set(originW, dirW);
  const hits = _ray.intersectObject(g, true);
  // world y -> local y (uniform scale s, no rotation on these groups)
  let maxHead = min.y + size.y;
  if (hits.length) maxHead = (hits[0].point.y - g.position.y) / s;
  maxHead -= 0.04;
  const headY = dBox.max.y + y;
  // NOTE: no 0.02 floor here — the old floor defeated the whole clamp (the
  // Quaternius seated bbox starts the driver at y≈0.3, the clamp tried to
  // sink them, the floor refused, and the scalp stayed through the roof,
  // s19 probe). A negative y is correct: it's a deeper seat, hidden by the
  // cabin. Floor only guards absurd sinks.
  if (headY > maxHead) y = Math.max(-0.45, y - (headY - maxHead));
  driver.position.set(headX, y, headZ);
  g.add(driver);
  return driver;
}
const _ray = new THREE.Raycaster();
const _sootColor = new THREE.Color();
_ray.far = 30;

// Find wheel nodes (named wheel-*), wrap the front ones in steering pivots.
function collectWheels(g) {
  const wheels = [];
  const steer = [];
  const fronts = [];
  g.traverse((o) => {
    if (o.name && o.name.startsWith('wheel-')) {
      wheels.push(o);
      if (o.name.includes('front')) fronts.push(o);
    }
  });
  for (const w of fronts) {
    const pivot = new THREE.Group();
    pivot.position.copy(w.position);
    w.position.set(0, 0, 0);
    if (w.parent) {
      w.parent.add(pivot);
      pivot.add(w);
    }
    steer.push(pivot);
  }
  return { wheels, steer };
}

// ---------- Vehicle models ----------
// Scooter & tempo are composed: smooth extruded shells over real Kenney
// wheels, with a rigged Quaternius rider. Everything else comes straight
// from the Kenney Car Kit GLBs.

const WHEEL_R = 0.32;

function kenneyWheel(color = 'wheel-default') {
  const w = Assets.cloneWheel(color);
  if (!w) return null;
  return w;
}

// Delivery scooter: the real "low poly scooter" GLB (CC-BY, see CREDITS)
// dressed for work — rigged rider in the Sitting clip, delivery box on a
// rack, taillight + plate. The GLB's wheels are baked into the mesh, so no
// spin/steer animation (invisible at scooter speeds from the chase cam).
export function buildScooterModel() {
  const group = new THREE.Group();
  const dark = trimMat();
  const chrome = new THREE.MeshStandardMaterial({ color: 0xc9d0da, roughness: 0.25, metalness: 0.8 });

  // Body: the Poly scooter, per-instance materials so a shop respray only
  // hits this one bike. It ships pale-blue/white; pick the "BLUE" panel as
  // the paint channel (falls back to white).
  const body = Assets.scooter ? deepClone(Assets.scooter) : null;
  let paint = null;
  if (body) {
    body.traverse((o) => {
      if (o.isMesh && o.material && !Array.isArray(o.material)) {
        // The merged rest body uses the SHARED vertex-coloured material —
        // swapping back the clone deepClone made keeps every scooter's
        // body in one draw call bucket.
        if (o.material.name === 'scooter-rest') { o.material = Assets.scooterRest; return; }
        o.material.roughness = 0.62;
        o.material.metalness = 0.08;
        if (!paint && /blue/i.test(o.material.name || '')) paint = o.material;
      }
    });
    group.add(body);
  }
  if (!paint) paint = paintMat(SCOOTER_COLORS[0]);
  group.userData.paint = paint;

  // Taillight on the tail + white number plate below it — street-legal cues
  // that break up the painted mass behind the rear wheel.
  const tailMat = mat(0x5a1010, 0xff2a2a, 0.55);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.04), tailMat);
  tail.position.set(0, 0.62, -0.83);
  tail.rotation.x = -2.35;
  group.add(tail);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.02), mat(0xf2f0e8));
  plate.position.set(0, 0.48, -0.86);
  plate.rotation.x = -0.3;
  group.add(plate);

  // Headlamp lens on the front apron (the day/night loop drives the material)
  const headMat = mat(0x2e3236, 0xffc94d, 0.2);
  const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), headMat);
  headlight.scale.set(1, 1.15, 0.5);
  headlight.position.set(0, 0.78, 0.70);
  group.add(headlight);

  // Delivery box on a rack over the tail — pressed case, moulded lid seam,
  // branded back panel. Top sits below the rider's shoulders so the rider
  // reads first from behind. s65: textured moulded case + corner trims +
  // side stripe (the flat white cube was the largest surface on screen from
  // the chase cam and read as unpainted foam).
  if (!buildScooterModel._caseMat) {
    buildScooterModel._caseMat = new THREE.MeshStandardMaterial({ map: makeCaseTexture(), roughness: 0.55, metalness: 0.02 });
    // s65: REQUIRED — the merge's full-atlas face guard pins any face whose
    // UVs span >0.3 of the canvas to one texel (s19 confetti lamp). Box faces
    // legitimately span 0..1; without fullTex the case rendered as ONE flat
    // cream texel and the print vanished.
    buildScooterModel._caseMat.userData.fullTex = true;
  }
  const delBox = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), buildScooterModel._caseMat);
  delBox.position.set(0, 0.98, -0.60);
  delBox.rotation.x = -0.03;
  group.add(delBox);
  const lidSeam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.42), mat(0xd8cfb9));
  lidSeam.position.set(0, 1.17, -0.60);
  group.add(lidSeam);
  // metal corner protectors on the rear corners
  for (const [cx, cz] of [[-0.21, -0.40], [0.21, -0.40], [-0.21, -0.80], [0.21, -0.80]]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.45, 0.028), dark);
    trim.position.set(cx, 0.98, cz);
    group.add(trim);
  }
  // s65: brand print lives IN the case texture now — the old separate decal
  // planes (back + sides) intersected the box at oblique angles and clipped
  // into pale pink wedges.
  // Rack tubes: body tail -> box underside
  for (const sx of [-0.14, 0.14]) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.42, 6), chrome);
    tube.rotation.x = 0.8;
    tube.position.set(sx, 0.70, -0.52);
    group.add(tube);
  }

  const riderParts = addRider(group);
  riderParts.rider.traverse((o) => { o.userData.keep = true; });
  group.traverse((o) => { if (o.isMesh && !o.userData.keep) o.castShadow = true; });
  mergeVehicleBody(group);
  // headlight must be the MATERIAL: the day/night loop drives
  // v.headlight.emissiveIntensity — passing the mesh left scooters glowing
  // amber at noon (the write landed on the Mesh, not the material).
  return { group, wheels: [], steer: null, driver: riderParts.rider, headlight: headMat, tailMat, rider: riderParts };
}

// The rider sits on the scooter (rigged, frozen Sitting clip).
function addRider(group) {
  const { scene: rider, rig } = Assets.cloneChar();
  rig.play('Sitting', { fade: 0 });
  rig.update(0); // apply the pose immediately
  rider.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) o.castShadow = true; });
  rider.position.set(0, 0.52, -0.32);
  rider.scale.setScalar(0.74);
  group.add(rider);
  return { rider, rig };
}

// s61: the passenger fleet is now Quaternius "Cars" (CC0) — real arches,
// tucked wheels, faceted paint. Kenney kit remains only in the micro fleet.
const CAR_MODELS = ['NormalCar1', 'NormalCar2', 'SUV', 'Taxi', 'SportsCar', 'SportsCar2'];
const MICRO_MODELS = ['van', 'delivery', 'truck', 'garbage-truck', 'ambulance'];

// ---------- vehicle draw-call merge ----------
// Kenney GLBs ship a dozen small parts per car; with ~80 vehicles around
// that was ~1000 draw calls for shapes that never move independently.
// mergeVehicleBody bakes every static, single-material mesh (body, bumpers,
// mirrors, lights) into one mesh per material. Kept out: wheels (spin/steer),
// anything tagged userData.keep (drivers, light bars), skinned meshes, and
// multi-material meshes. Animated-by-material parts (tail/head lights)
// merge fine — the flash lives on the shared material, not the mesh.
function mergeVehicleBody(g) {
  g.updateMatrixWorld(true);
  const gInv = g.matrixWorld.clone().invert();
  const buckets = new Map();
  const doomed = [];
  // s34: every resprayed car read as window-less clay. Root cause found by
  // A/B (s34_ab_car): Kenney's glass panes are degenerate UV LINES whose
  // fixed-u column sits on BODY-coloured swatches (sedan windshield -> cells
  // 13,5/13,6), while the atlas "pale cells" glass classification points at
  // unrelated swatches (hub caps, props). The respray then paints the panes
  // body colour with them. Fix: assets tags large world-space pane faces
  // with a 'glass' vertex attribute BEFORE the UV sanitizer (afterwards
  // pinned body faces are lines too — the first attempt split on uvArea and
  // turned rear decks into black patchwork). Here we split the tagged faces
  // into a smoked-glass bucket that never sees the atlas again. Per-vehicle
  // material so applyDamageLook can soot it like the rest.
  let glassMat = null;
  const glassGeos = [];
  g.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.userData.keep) return;
    for (let p = o; p !== g; p = p.parent) {
      if (p.name && String(p.name).toLowerCase().startsWith('wheel')) return;
    }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.length !== 1) return;
    let geo = o.geometry.clone();
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(gInv, o.matrixWorld));
    if (geo.index) geo = geo.toNonIndexed();
    for (const attr of Object.keys(geo.attributes)) {
      if (attr !== 'position' && attr !== 'normal' && attr !== 'uv' && attr !== 'glass') geo.deleteAttribute(attr);
    }
    const uv = geo.attributes.uv;
    const glassA = geo.attributes.glass;
    if (uv && uv.count % 3 === 0 && glassA) {
      geo.deleteAttribute('glass'); // body buckets must share one attr set
      const bodyIdx = [];
      const glassTris = [];
      for (let f = 0; f < uv.count / 3; f++) {
        const a = f * 3, b = a + 1, c = a + 2;
        const gAvg = (glassA.getX(a) + glassA.getX(b) + glassA.getX(c)) / 3;
        if (gAvg >= 0.5) glassTris.push(a, b, c);
        else bodyIdx.push(a, b, c);
      }
      if (glassTris.length) {
        const gg = new THREE.BufferGeometry();
        for (const attr of ['position', 'normal', 'uv']) {
          const srcA = geo.attributes[attr];
          if (!srcA) continue;
          const arr = new Float32Array(glassTris.length * srcA.itemSize);
          for (let i = 0; i < glassTris.length; i++) {
            for (let s = 0; s < srcA.itemSize; s++) {
              arr[i * srcA.itemSize + s] = srcA.array[glassTris[i] * srcA.itemSize + s];
            }
          }
          gg.setAttribute(attr, new THREE.BufferAttribute(arr, srcA.itemSize));
        }
        glassGeos.push(gg);
      }
      if (glassTris.length && bodyIdx.length) {
        const bg = new THREE.BufferGeometry();
        for (const attr of ['position', 'normal', 'uv']) {
          const srcA = geo.attributes[attr];
          if (!srcA) continue;
          const arr = new Float32Array(bodyIdx.length * srcA.itemSize);
          for (let i = 0; i < bodyIdx.length; i++) {
            for (let s = 0; s < srcA.itemSize; s++) {
              arr[i * srcA.itemSize + s] = srcA.array[bodyIdx[i] * srcA.itemSize + s];
            }
          }
          bg.setAttribute(attr, new THREE.BufferAttribute(arr, srcA.itemSize));
        }
        geo = bg;
      } else if (glassTris.length && !bodyIdx.length) {
        doomed.push(o);
        return; // whole mesh is glass — nothing for the body buckets
      }
    }
    // key by uuid + colour: under a seeded/frozen Math.random (probe tools do
    // exactly that) THREE hands every fresh material the SAME uuid, and a
    // uuid-only key folded glass/trim/band into the paint bucket — windows
    // rendered body-colour (s62). Same instance still merges; a collided
    // uuid at least keeps its own colour bucket.
    const key = mats[0].uuid + '#' + (mats[0].color ? mats[0].color.getHexString() : '?');
    if (!buckets.has(key)) buckets.set(key, { geos: [], mat: mats[0] });
    buckets.get(key).geos.push(geo);
    doomed.push(o);
  });
  if (doomed.length < 2) return;
  let merged = null;
  try {
    merged = new Map();
    for (const [key, b] of buckets) {
      const g2 = BufferGeometryUtils.mergeGeometries(b.geos, false);
      // mergeGeometries LOGS and returns null on mismatch instead of throwing
      // (s68: a uv-less band + uv lens bucket nulled the whole merge and the
      // null crashed the guard below at startup)
      if (!g2) return;
      merged.set(key, g2);
    }
  } catch (e) {
    return; // attribute mismatch — leave the originals in place
  }
  // Full-atlas face guard: added primitives (BoxGeometry-style) carry default
  // 0..1 UVs, and one merged into a textured bucket renders the ENTIRE swatch
  // grid on its face — the s19 lineup "confetti lamp" (raycast: merged-body
  // uvBox [0,1,0,1] on the car behind, seen through the nose notch). After the
  // template sanitizer no legit face spans > 0.3 of the atlas in one axis, so
  // pin any that does to its centroid texel.
  for (const [key, geo] of merged) {
    // fullTex materials (the s30 lamp lenses) own their WHOLE canvas — their
    // 0..1 face UVs are correct, not atlas spills. The pin below would flatten
    // them to one solid texel (no bezel, no highlight).
    if (buckets.get(key).mat.userData.fullTex) continue;
    const uv = geo.attributes.uv;
    if (!uv) continue;
    const tris = uv.count / 3;
    let fixed = 0;
    for (let f = 0; f < tris; f++) {
      const a = f * 3, b = f * 3 + 1, c = f * 3 + 2;
      const us = [uv.getX(a), uv.getX(b), uv.getX(c)];
      const vs = [uv.getY(a), uv.getY(b), uv.getY(c)];
      if (Math.max(...us) - Math.min(...us) <= 0.3 && Math.max(...vs) - Math.min(...vs) <= 0.3) continue;
      const cu = (Math.floor(((us[0] + us[1] + us[2]) / 3) * 16) + 0.5) / 16;
      const cv = (vs[0] + vs[1] + vs[2]) / 3;
      for (const vi of [a, b, c]) uv.setXY(vi, cu, cv);
      fixed++;
    }
    if (fixed) uv.needsUpdate = true;
  }
  for (const o of doomed) o.parent.remove(o);
  for (const [key, geo] of merged) {
    const mesh = new THREE.Mesh(geo, buckets.get(key).mat);
    mesh.name = 'merged-body';
    mesh.castShadow = true;
    g.add(mesh);
  }
  // s34: smoked glass — dark, slightly glossy, never resprayed. Per-vehicle
  // material so the damage-soot pass can age it like the rest of the body.
  if (glassGeos.length) {
    try {
      glassMat = new THREE.MeshStandardMaterial({
        color: 0x2a3440, roughness: 0.18, metalness: 0.55,
      });
      glassMat.name = 'smoked-glass';
      const gm = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(glassGeos, false), glassMat);
      gm.name = 'merged-glass';
      gm.castShadow = true;
      g.add(gm);
    } catch (e) {
      // attribute mismatch across source meshes — skip the glass bucket,
      // the body buckets above are already correct
    }
  }
}

// Hide the skinned driver beyond this distance — a cabin detail nobody can
// see across the street, but one that costs a skinned draw + skinning CPU.
const DRIVER_FADE = 55 * 55;


export function buildCarModel() {
  const name = CAR_MODELS[Math.floor(Math.random() * CAR_MODELS.length)];
  // Taxis stay taxi-mustard (the GLB bakes its own TAXI topper — no sign
  // build needed; a random paint would put mustard on a sports coupe).
  const paint = name === 'Taxi' ? 0xc9a227 : CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
  const built = Assets.cloneQCar(name, paint);
  if (!built) return buildMicroModel(); // asset missing — never spawn a shell
  const g = built.scene;
  const { wheels, steer } = collectWheels(g);
  const driver = addDriver(g);
  driver.traverse((o) => { o.userData.keep = true; });
  mergeVehicleBody(g);
  g.userData.carName = name; // probe hook (mergeVehicleBody may rebuild children)
  g.userData.paint = built.paint;
  return { group: g, wheels, steer, driver, tailMat: built.tailMat, headlight: built.headMat, signMat: null };
}

// s39 taxi roof sign. Real Kathmandu taxis carry a small box sign fore of the
// roof centre. Built in world metres AFTER cloneCar's rescale (the s37
// lightbar lesson: never build in GLB-local units against a scaled group).
//
// The Kenney taxi GLB bakes its "sign" as a featureless black wedge into the
// body mesh (12 verts at the wedge top, 52 at the roof plane). Find the roof
// plane by vert-count clustering, squash the wedge flat, then build the real
// sign on top. Geometry is cloned before the squash — SkeletonUtils.clone
// SHARES geometry with the template, and an in-place squash would deform
// every taxi spawned afterwards.
function addTaxiSign(g) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 96;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#f2e9d6';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#232323';
  ctx.lineWidth = 7;
  ctx.strokeRect(4, 4, 248, 88);
  ctx.fillStyle = '#232323';
  ctx.font = 'bold 62px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TAXI', 128, 52);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const face = new THREE.MeshStandardMaterial({
    map: tex, emissive: 0xfff2d0, emissiveMap: tex, emissiveIntensity: 0.05,
    roughness: 0.5, metalness: 0.1,
  });
  // end faces are nearly square — same design on a square canvas so TAXI
  // isn't horizontally squashed to a blur
  const cve = document.createElement('canvas');
  cve.width = 128; cve.height = 128;
  const ectx = cve.getContext('2d');
  ectx.fillStyle = '#f2e9d6';
  ectx.fillRect(0, 0, 128, 128);
  ectx.strokeStyle = '#232323';
  ectx.lineWidth = 6;
  ectx.strokeRect(4, 4, 120, 120);
  ectx.fillStyle = '#232323';
  ectx.font = 'bold 44px Arial, sans-serif';
  ectx.textAlign = 'center';
  ectx.textBaseline = 'middle';
  ectx.fillText('TA', 64, 44);
  ectx.fillText('XI', 64, 86);
  const texE = new THREE.CanvasTexture(cve);
  texE.colorSpace = THREE.SRGBColorSpace;
  texE.anisotropy = 4;
  const faceEnd = new THREE.MeshStandardMaterial({
    map: texE, emissive: 0xfff2d0, emissiveMap: texE, emissiveIntensity: 0.05,
    roughness: 0.5, metalness: 0.1,
  });
  const bezel = new THREE.MeshStandardMaterial({ color: 0x1d1d22, roughness: 0.55, metalness: 0.2 });

  // roof plane = highest y-bucket holding >= 25 verts (wedge top has 12)
  const body = g.getObjectByName('body');
  let top = null;
  if (body && body.geometry.attributes.position) {
    body.geometry = body.geometry.clone(); // shared with the template — clone before mutating
    const pos = body.geometry.attributes.position;
    const buckets = new Map();
    for (let i = 0; i < pos.count; i++) {
      const k = Math.round(pos.getY(i) / 0.03) * 0.03;
      buckets.set(k, (buckets.get(k) || 0) + 1);
    }
    let roofY = null;
    for (const [k, n] of [...buckets.entries()].sort((a, b) => b[0] - a[0])) {
      if (n >= 25) { roofY = k; break; }
    }
    if (roofY != null) {
      let squashed = 0;
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) > roofY + 0.02) { pos.setY(i, roofY); squashed++; }
      }
      if (squashed) {
        pos.needsUpdate = true;
        body.geometry.computeVertexNormals();
        body.geometry.computeBoundingSphere();
      }
      top = roofY;
    }
  }
  if (top == null) top = new THREE.Box3().setFromObject(g).max.y; // fail-safe
  const w = 0.62, h = 0.22, d = 0.24;
  // One box, textured faces on all four sides (BoxGeometry material order:
  // px, nx, py, ny, pz, nz). The texture carries its own dark border, so
  // there is no separate bezel to occlude the face at oblique angles — the
  // proud-plane version lost its lettering behind the frame from the high
  // follow camera. The car's length runs along z, so the ±z faces are the
  // WIDE 0.62m boards read by the following camera — they take the wide
  // TAXI canvas; the near-square ±x ends take the stacked TA/XI canvas.
  // (s40: these two were swapped — "TA" stretched 2.8x across the band on
  // the money angle, squashed TAXI on the ends.)
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    [faceEnd, faceEnd, bezel, bezel, face, face]
  );
  sign.position.set(0, top + h / 2, -0.25);
  sign.castShadow = true;
  sign.userData.keep = true;
  g.add(sign);
  // low dark mounting plinth between roof and sign
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.04, d - 0.08), bezel);
  plinth.position.set(0, top + 0.02, -0.25);
  plinth.userData.keep = true;
  g.add(plinth);
  return [face, faceEnd]; // night drive drives both (main.js)
}

// ---------- composed micro fleet (s62) ----------
// The Kenney van/truck/ambulance bodies were the last toy read in the fleet
// (s61 carried item): slab sides, no arches, wheels proud of the silhouette,
// and you cannot arch your way out of a kit with cartoon proportions. No CC0
// van/truck pack was reachable this session (Drive quota-blocked, poly.pizza
// Cloudflare-gated, GitHub mirrors carry no vehicles), so the fleet is
// composed here with the technique that already de-toyed the scooter and
// tempo: extruded side-profile shells with REAL wheel-arch cutouts, tucked
// correctly-sized wheels, proud glass bands broken by painted pillars, and
// livery bands. Kenney wheel GLBs stay (correct at these sizes). Every
// caller-facing hook is unchanged: MICRO_MODELS names (census/probes),
// userData.carName, userData.paint (respray + soot), lights/driver API.

const MICRO_ARCH_R = 0.46;  // arch cutout radius (tyre 0.34 + clearance)
const MICRO_YB = 0.37;      // rocker line = arch centre height

// Side profile of one body: x runs FRONT(+z world), y up. arches cut as
// arcs in the outline; `step` drops the profile to a low bed behind the cab
// (pickup, garbage truck).
function microProfile({ L, H, hoodH, axleF, axleR, step }) {
  const s = new THREE.Shape();
  const hl = L / 2;
  const nose = hl - 0.06, tail = -(hl - 0.10);
  s.moveTo(tail, MICRO_YB);
  s.lineTo(axleR - MICRO_ARCH_R, MICRO_YB);
  s.absarc(axleR, MICRO_YB, MICRO_ARCH_R, Math.PI, 0, true);
  s.lineTo(axleF - MICRO_ARCH_R, MICRO_YB);
  s.absarc(axleF, MICRO_YB, MICRO_ARCH_R, Math.PI, 0, true);
  s.lineTo(nose - 0.16, MICRO_YB);
  s.lineTo(hl, hoodH - 0.38);      // slanted nose face
  s.lineTo(hl - 0.04, hoodH);      // hood lip
  s.lineTo(hl - 0.34, H);          // raked windshield line in profile
  if (step) {
    s.lineTo(step.z, H);
    s.lineTo(step.z, step.y);
    s.lineTo(tail + 0.02, step.y);
    s.lineTo(tail, step.y + 0.12);
  } else {
    // near-vertical tail (s62 close-up: the 0.10 top chamfer buried the rear
    // glass and read as a blank slab)
    s.lineTo(-(hl - 0.06), H);
    s.lineTo(-hl, H);
  }
  s.lineTo(tail, MICRO_YB);
  return s;
}

function microShell(profile, W, paint) {
  const geo = new THREE.ExtrudeGeometry(profile, { depth: W, bevelEnabled: false, curveSegments: 12 });
  geo.translate(0, 0, -W / 2);
  const m = new THREE.Mesh(geo, paint);
  m.rotation.y = -Math.PI / 2; // shape +x -> world +z (front), extrude -> width
  return m;
}

function microWheels(g, W, axleF, axleR, tireR) {
  const wheels = [], steer = [];
  const mk = (x, z, front) => {
    const p = new THREE.Group();
    p.position.set(x, tireR, z);
    const w = kenneyWheel();
    if (w) {
      w.scale.setScalar(tireR / 0.32);
      // s62b probe: the standalone Kenney wheel GLB's mesh sits ~0.35 ABOVE
      // its root (bbox centre y 0.72 on a pivot placed at 0.37) — wheels
      // floated beside the body. Re-centre the clone on the pivot so the
      // spin axis (pivot rotation.x) runs through the hub.
      w.updateMatrixWorld(true);
      const wb = new THREE.Box3().setFromObject(w);
      const c = wb.getCenter(new THREE.Vector3());
      w.position.set(-c.x, -c.y, -c.z);
      p.add(w);
    }
    g.add(p);
    wheels.push(p);
    if (front) steer.push(p);
  };
  // outboard: tyre outer face nearly flush with the shell wall — the s62
  // close-up showed inboard wheels floating in the shadowed arch void
  for (const sx of [-1, 1]) {
    mk(sx * (W / 2 - 0.09), axleF, true);
    mk(sx * (W / 2 - 0.09), axleR, false);
  }
  return { wheels, steer };
}

const microGlass = () => new THREE.MeshStandardMaterial({ color: 0x2b3440, roughness: 0.18, metalness: 0.35 });
const microDark = () => new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.8, metalness: 0.1 });
// sun-faded paint: lower saturation + higher roughness than the qcar gloss —
// a 5m slab amplifies both (s62 close-up: delivery teal read as plastic)
const microPaint = (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.5, metalness: 0.05 });

// Dress one composed body: glass band + pillars, windshield/rear glass on
// the profile slopes, livery band, bumpers, plates, plus per-kind extras.
function microTrim(g, { L, W, H, hoodH, axleF, axleR, band, rack, cargo, pod, tarp, brand, step }) {
  const hl = L / 2;
  const glass = microGlass();
  const trim = microDark();
  const add = (mesh) => { g.add(mesh); return mesh; };
  const box = (w, h, d, m, x, y, z, rx = 0, ry = 0) => {
    const mm = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mm.position.set(x, y, z);
    mm.rotation.set(rx, ry, 0);
    return add(mm);
  };

  // s62 fix pass — the first attempt's thin high stripe + half-buried glass
  // read as blank slabs. Windows are now the TALL proud band a real micro
  // wears (bottom just above the hood line), broken into 4 panes by painted
  // pillars on a real rhythm; the livery band sits at the waistline under
  // them.
  const winY = hoodH + 0.14;                 // window sill
  const winH = H - 0.34 - winY;              // roof rail leaves 0.34
  const bandZ0 = -(hl - 0.60), bandZ1 = hl - 0.66, bandLen = bandZ1 - bandZ0;
  const pillarM = band || trim;
  for (const sx of [-1, 1]) {
    box(0.05, winH, bandLen, glass, sx * (W / 2 - 0.014), winY + winH / 2, (bandZ0 + bandZ1) / 2);
    // A/B/C pillars on the real rhythm: front door / mid / rear quarter
    for (const f of [0.30, 0.55, 0.80]) {
      box(0.06, winH + 0.08, 0.11, pillarM, sx * (W / 2 - 0.004), winY + winH / 2, bandZ0 + bandLen * f);
    }
  }
  // windshield proud of the profile rake; rear glass proud of the tail face
  const rake = Math.atan2(0.30, H - hoodH);
  const rakeLen = Math.hypot(0.30, H - hoodH);
  box(W - 0.12, rakeLen - 0.12, 0.05, glass, 0, (hoodH + H) / 2, hl - 0.20 + Math.cos(rake) * 0.045, -rake);
  box(W - 0.30, winH + 0.12, 0.05, glass, 0, winY + winH / 2, -hl - 0.02);

  // dark underbody chassis: fills the arch void between the wheels so the
  // wheels ground onto the body instead of floating in shadow (the #1
  // floating-toy tell of the first attempt)
  box(W - 0.34, 0.20, L - 1.9, trim, 0, 0.30, -0.1);

  // fender lips: a dark arch outline around every wheel — without it the
  // arch cutout reads as a notch with a wheel dropped in
  for (const ax of [axleF, axleR]) {
    for (const sx of [-1, 1]) {
      const lip = new THREE.Mesh(new THREE.TorusGeometry(MICRO_ARCH_R - 0.015, 0.038, 6, 14, Math.PI), trim);
      lip.rotation.y = Math.PI / 2; // ring into the vertical length plane
      lip.position.set(sx * (W / 2 + 0.005), MICRO_YB, ax);
      add(lip);
    }
  }

  // livery band wrapping sides + tail (the classic micro paint split)
  if (band) {
    const by = winY - 0.34;
    for (const sx of [-1, 1]) box(0.03, 0.20, bandLen + 0.55, band, sx * (W / 2 - 0.002), by, (bandZ0 + bandZ1) / 2);
    box(W - 0.14, 0.20, 0.03, band, 0, by, -hl - 0.005);
  }

  // bumpers + plates
  for (const sz of [-1, 1]) {
    box(W - 0.06, 0.17, 0.24, trim, 0, 0.30, sz * (hl + 0.04));
    box(0.32, 0.13, 0.03, mat(0xf2f0e8), 0, 0.30, sz * (hl + 0.17));
  }

  // roof rack rails + cross tubes
  if (rack) {
    for (const sx of [-1, 1]) box(0.05, 0.06, L - 0.9, trim, sx * (W / 2 - 0.22), H + 0.06, -0.15);
    for (const rz of [-1.4, -0.5, 0.4, 1.2]) box(0.06, 0.05, W - 0.36, trim, 0, H + 0.10, rz);
  }
  // cargo strapped to the rack
  if (cargo) {
    const strap = mat(0x9c8f78);
    for (const [cz, cx] of [[-0.9, 0.16], [0.3, -0.14]]) {
      box(0.72, 0.42, 1.05, mat(0xcfc6ae), cx, H + 0.30, cz);
      box(0.74, 0.05, 1.07, strap, cx, H + 0.53, cz);
    }
  }
  // ambulance roof pod with red/blue lens strip (static — parked ambulances
  // run lights only in chases, where police.js flashes its own cruiser)
  if (pod) {
    box(W - 0.34, 0.26, 1.15, mat(0xe9e7e1), 0, H + 0.15, -0.35);
    const red = mat(0x8a1414, 0xff2020, 0.6), blue = mat(0x14306a, 0x2255ff, 0.6);
    box(0.5, 0.13, 0.3, red, -0.26, H + 0.34, 0.15);
    box(0.5, 0.13, 0.3, blue, 0.26, H + 0.34, 0.15);
  }
  // sagging tarp over a pickup bed: half-pipe canvas crown + rope loops.
  // Cylinder axis tipped to +z (rotation.x), crown = theta PI/2..3PI/2
  // (cross-section (sinθ, −cosθ) runs (1,0)->(0,1)->(-1,0)); torus arcs
  // already lie in the XY plane, no rotation needed.
  if (tarp && step) {
    const canvas = mat(0x8a8272);
    const rail = step.y;
    const bedZ0 = -(hl - 0.14), bedZ1 = step.z - 0.06;
    const len = bedZ1 - bedZ0;
    const dome = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.85, len, 12, 1, false, Math.PI / 2, Math.PI),
      canvas
    );
    dome.rotation.x = Math.PI / 2;
    dome.position.set(0, rail - 0.02, (bedZ0 + bedZ1) / 2);
    dome.scale.y = 0.85;
    add(dome);
    const rope = mat(0x6e6250);
    for (const rz of [0.2, 0.5, 0.8]) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.02, 6, 12, Math.PI), rope);
      arc.position.set(0, rail - 0.02, bedZ0 + len * rz);
      add(arc);
    }
  }
  // delivery brand panels on the flanks
  if (brand) {
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.30), new THREE.MeshStandardMaterial({ map: makeBrandTexture(), roughness: 0.7 }));
      p.position.set(sx * (W / 2 + 0.008), 0.72, 0.55);
      p.rotation.y = sx * Math.PI / 2;
      add(p);
    }
  }
}

const MICRO_BUILDS = {
  // the blue-and-white micro (HiAce): THE Kathmandu bus
  van(L = 4.75) {
    const W = 1.72, H = 2.02, hoodH = 0.95;
    const axleF = L / 2 - 1.15, axleR = -(L / 2 - 1.25);
    const white = Math.random() < 0.6;
    const paint = microPaint(white ? 0xd9d6cd : CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)]);
    const band = microPaint(white ? 0x2b5d8a : 0xd9d6cd);
    const g = new THREE.Group();
    g.add(microShell(microProfile({ L, H, hoodH, axleF, axleR }), W, paint));
    microTrim(g, { L, W, H, hoodH, axleF, axleR, band, rack: true });
    return { g, axleF, axleR, tireR: 0.34, paint, W };
  },
  delivery(L = 4.7) {
    const W = 1.74, H = 2.1, hoodH = 0.92;
    const axleF = L / 2 - 1.12, axleR = -(L / 2 - 1.2);
    const paint = microPaint(0x517d72);
    const g = new THREE.Group();
    g.add(microShell(microProfile({ L, H, hoodH, axleF, axleR }), W, paint));
    microTrim(g, { L, W, H, hoodH, axleF, axleR, rack: true, cargo: true, brand: true });
    return { g, axleF, axleR, tireR: 0.34, paint, W };
  },
  truck(L = 4.95) {
    const W = 1.78, cabH = 1.98, hoodH = 1.0;
    const axleF = L / 2 - 1.05, axleR = -(L / 2 - 1.2);
    const step = { z: axleF - 0.95, y: 1.12 };
    const paint = microPaint(CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)]);
    const g = new THREE.Group();
    g.add(microShell(microProfile({ L, H: cabH, hoodH, axleF, axleR, step }), W, paint));
    // bed slat rails above the step line
    const trim = microDark();
    const bedZ1 = step.z, bedZ0 = -(L / 2 - 0.12);
    for (const sx of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, bedZ1 - bedZ0), trim);
      rail.position.set(sx * (W / 2 - 0.03), 1.19, (bedZ0 + bedZ1) / 2);
      g.add(rail);
    }
    microTrim(g, { L, W, H: cabH, hoodH, axleF, axleR, tarp: true, step });
    return { g, axleF, axleR, tireR: 0.36, paint, seatZ: axleF - 0.5, W };
  },
  'garbage-truck'(L = 5.0) {
    const W = 1.8, cabH = 1.92, hoodH = 0.98;
    const axleF = L / 2 - 1.05, axleR = -(L / 2 - 1.25);
    const step = { z: axleF - 0.9, y: 1.28 };
    const paint = microPaint(0x5e7267);
    const g = new THREE.Group();
    g.add(microShell(microProfile({ L, H: cabH, hoodH, axleF, axleR, step }), W, paint));
    // open-top bin: raised rim rails on all four top edges
    const binZ0 = -(L / 2 - 0.14), binZ1 = step.z;
    const rim = microDark();
    const mkRim = (w, d, x, z) => {
      const r = new THREE.Mesh(new THREE.BoxGeometry(w, 0.09, d), rim);
      r.position.set(x, 1.34, (z[0] + z[1]) / 2);
      g.add(r);
    };
    for (const sx of [-1, 1]) mkRim(0.06, binZ1 - binZ0, sx * (W / 2 - 0.04), [binZ0, binZ1]);
    mkRim(W - 0.02, 0.06, 0, [binZ1 - 0.05, binZ1 + 0.01]);
    mkRim(W - 0.02, 0.06, 0, [binZ0 - 0.01, binZ0 + 0.05]);
    microTrim(g, { L, W, H: cabH, hoodH, axleF, axleR, step });
    return { g, axleF, axleR, tireR: 0.37, paint, seatZ: axleF - 0.45, W };
  },
  ambulance(L = 4.8) {
    const W = 1.76, H = 2.12, hoodH = 0.95;
    const axleF = L / 2 - 1.15, axleR = -(L / 2 - 1.22);
    const paint = microPaint(0xe8e6e0);
    const band = microPaint(0xb3202a);
    const g = new THREE.Group();
    g.add(microShell(microProfile({ L, H, hoodH, axleF, axleR }), W, paint));
    microTrim(g, { L, W, H, hoodH, axleF, axleR, band, pod: true });
    return { g, axleF, axleR, tireR: 0.34, paint, W };
  },
};

// s66: the ambulance is the Quaternius Public Transport body (CC0) — a real
// boxy rescue van replacing the last composed micro shell. Same builder
// contract as the micros: wheel/steer pivots, driver, light slabs, merge.
export function buildAmbulanceMicro() {
  const built = Assets.cloneAmbulance();
  if (!built) return null;
  const g = built.scene;
  const { wheels, steer } = collectWheels(g);
  const lights = addVehicleLights(g);
  const driver = addDriver(g, 0.72, 0.85);
  driver.traverse((o) => { o.userData.keep = true; });
  // roof pod: slim rescue light strip (static — the old composed pod, kept
  // because the GLB carries none; parked ambulances don't flash, chases do
  // it with police.js cruisers)
  const box = new THREE.Box3().setFromObject(g);
  const s = g.scale.x || 1;
  const top = box.max.y / s;
  const pod = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.18, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xe9e7e1, roughness: 0.6 }));
  pod.position.set(0, top + 0.09, -0.25);
  g.add(pod);
  const red = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x8a1414, emissive: 0xff2020, emissiveIntensity: 0.6, roughness: 0.4 }));
  red.position.set(-0.24, top + 0.22, -0.25);
  g.add(red);
  const blue = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x14306a, emissive: 0x2255ff, emissiveIntensity: 0.6, roughness: 0.4 }));
  blue.position.set(0.24, top + 0.22, -0.25);
  g.add(blue);
  mergeVehicleBody(g);
  g.userData.carName = 'ambulance';
  g.userData.paint = null; // rescue white is baked (no atlas respray here)
  return { group: g, wheels, steer, driver, tailMat: lights.tailMat, headlight: lights.headMat };
}

export function buildMicroModel() {
  const name = MICRO_MODELS[Math.floor(Math.random() * MICRO_MODELS.length)];
  if (name === 'ambulance') {
    // s66: the real Quaternius body; falls back to the composed micro when
    // the GLB didn't load (never spawn a shell).
    const amb = buildAmbulanceMicro();
    if (amb) return amb;
  }
  const build = MICRO_BUILDS[name] || MICRO_BUILDS.van;
  const b = build();
  const g = b.g;
  const { wheels, steer } = microWheels(g, b.W, b.axleF, b.axleR, b.tireR);
  const lights = addVehicleLights(g);
  // RHD (Nepal drives on the left); cab-forward types sit the driver in the
  // cab, not under the bed tarp.
  const driver = addDriver(g, 0.72, 0.85, b.seatZ || undefined);
  driver.traverse((o) => { o.userData.keep = true; });
  mergeVehicleBody(g);
  g.userData.carName = name; // probe hook
  g.userData.paint = b.paint;
  return { group: g, wheels, steer, driver, tailMat: lights.tailMat, headlight: lights.headMat };
}

// Auto-rickshaw (s35 rebuild). The old build was a sealed tan loaf: raw
// Kenney car wheels (meant for 4.4m cars) dwarfed a 2.9m body, the
// windshield sat INSIDE the nose slope, the spare hung as a giant donut,
// and canopy+shell shared one paint — nothing read. This one follows the
// real Bajaj layout: narrow exposed nose over a single small front wheel,
// proud wraparound windshield, canvas lower sides + window band, white
// roof over a paint cab, correctly-sized spare on the rear face.
const TEMPO_WHEEL_S = 0.62; // raw Kenney wheel R 0.32 -> ~0.20 on a rickshaw

export function buildTempoModel() {
  const g = new THREE.Group();
  const c = TEMPO_COLORS[Math.floor(Math.random() * TEMPO_COLORS.length)];
  const paint = mat(c);
  const dark = mat(0x2a2a35);
  const roofMat = mat(0xe9e4d4); // dusty white — the classic two-tone crown
  const canvasMat = mat(0x33383f); // rolled-down canvas doors
  // s98: warm emissive (was dark slate) — the parade dial lifts intensity to
  // a cabin-lamp glow through the glass band at night; the 0.1 day floor is
  // a barely-there dust warmth, not a glow (daylight-glow class respected).
  const winMat = mat(0x35404f, 0xff9c4e, 0.1);
  const chrome = new THREE.MeshStandardMaterial({ color: 0xb9bfc9, roughness: 0.35, metalness: 0.7 });

  const add = (geo, m, x, y, z, rx = 0, ry = 0) => {
    const mm = new THREE.Mesh(geo, m);
    mm.position.set(x, y, z);
    mm.rotation.set(rx, ry, 0);
    g.add(mm);
    return mm;
  };

  // --- nose (z 0.95..1.58): narrow sloped cowl, front wheel EXPOSED below ---
  add(new THREE.BoxGeometry(0.78, 0.24, 0.6), paint, 0, 0.54, 1.26);
  add(new THREE.BoxGeometry(0.82, 0.22, 0.52), paint, 0, 0.74, 1.22, 0.28); // sloped cowl top
  // fork struts from cowl underside to the front hub
  for (const sx of [-0.08, 0.08]) {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 8), chrome);
    fork.position.set(sx, 0.42, 1.26);
    fork.rotation.x = 0.24;
    g.add(fork);
  }
  // front mudguard: arch shell over the wheel
  const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 10, 1, false, 0, Math.PI), paint);
  guard.rotation.z = Math.PI / 2;
  guard.rotation.order = 'ZYX';
  guard.position.set(0, 0.24, 1.22);
  g.add(guard);

  // --- cabin (z -0.85..0.78): paint sides, canvas lower doors, glass band ---
  add(new THREE.BoxGeometry(1.24, 0.62, 1.66), paint, 0, 0.72, -0.03);   // tub/seat box
  // s72: side view read as slabs with a floating cowl — the 14cm gap between
  // bumper and cowl bottom had only two fork struts, and the under-floor was
  // open daylight (s72b_tempo_side). Real rickshaws: footboards from cowl to
  // cabin, a skirted floor, and a pinstripe tying the side to the white crown.
  for (const sx of [-0.34, 0.34]) add(new THREE.BoxGeometry(0.2, 0.05, 0.78), dark, sx, 0.36, 1.0);
  add(new THREE.BoxGeometry(0.84, 0.16, 1.5), dark, 0, 0.38, 0.15);
  for (const sx of [-0.55, 0.55]) add(new THREE.BoxGeometry(0.16, 0.04, 1.26), dark, sx, 0.33, 0.02);
  for (const sx of [-0.645, 0.645]) add(new THREE.BoxGeometry(0.02, 0.055, 1.58), roofMat, sx, 1.13, -0.04);
  for (const sx of [-0.635, 0.635]) {
    add(new THREE.BoxGeometry(0.045, 0.34, 1.5), canvasMat, sx, 0.68, -0.05); // canvas doors
    add(new THREE.BoxGeometry(0.04, 0.3, 1.05), winMat, sx, 1.0, 0.02);       // window band
  }
  add(new THREE.BoxGeometry(1.28, 0.34, 1.62), paint, 0, 1.26, -0.04);   // shoulder band
  // roof: white, overhangs all round, front lip drops over the windshield top
  add(new THREE.BoxGeometry(1.36, 0.1, 1.78), roofMat, 0, 1.47, -0.06);
  // s72: the old lip (rx -0.5, z 0.72) poked past the windshield frame and
  // notched the silhouette like a broken plank (s72_crop_side)
  add(new THREE.BoxGeometry(1.3, 0.12, 0.3), roofMat, 0, 1.43, 0.58, -0.35); // front lip
  // pane pillars over the window band: without them the band + canvas doors
  // below read as one unbroken dark slab from the side (s72_crop_side)
  for (const sx of [-0.655, 0.655]) {
    for (const pz of [0.38, -0.12, -0.55]) {
      add(new THREE.BoxGeometry(0.03, 0.56, 0.07), paint, sx, 0.9, pz);
    }
  }

  // --- windshield: proud of the cabin front, in a dark frame ---
  add(new THREE.BoxGeometry(1.14, 0.46, 0.05), dark, 0, 1.1, 0.88, -0.35);
  add(new THREE.BoxGeometry(1.04, 0.38, 0.05), winMat, 0, 1.1, 0.92, -0.35);

  // --- rear face: window, spare, plate, taillights ---
  add(new THREE.BoxGeometry(0.86, 0.44, 0.05), dark, 0, 1.16, -0.9);
  add(new THREE.BoxGeometry(0.76, 0.34, 0.05), winMat, 0, 1.16, -0.93);
  const spare = kenneyWheel('wheel-dark');
  if (spare) {
    spare.scale.setScalar(TEMPO_WHEEL_S);
    spare.rotation.y = Math.PI / 2;
    spare.position.set(0, 0.5, -0.98); // flat on the rear face
    g.add(spare);
  }
  add(new THREE.BoxGeometry(0.28, 0.13, 0.03), mat(0xf2f0e8), 0, 0.24, -0.9);
  const tailMat = mat(0x5a1010, 0xff2a2a, 0.15);
  for (const sx of [-0.44, 0.44]) add(new THREE.BoxGeometry(0.15, 0.1, 0.05), tailMat, sx, 0.84, -0.88);

  // --- bumpers, lamps ---
  add(new THREE.BoxGeometry(0.95, 0.09, 0.2), dark, 0, 0.24, 1.58);
  add(new THREE.BoxGeometry(1.02, 0.09, 0.2), dark, 0, 0.24, -0.98);
  // s72: lamp base was near-black — day light read as two holes punched in
  // the nose (s72f_tempo_34front). Dull silver glass; emissive unchanged.
  const headMat = mat(0x9aa1a8, 0xffc94d, 0.2);
  for (const sx of [-0.24, 0.24]) {
    // flush discs on the nose front face (the cowl-top mount read as pipes)
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.025, 14), headMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(sx, 0.54, 1.57);
    g.add(lamp);
  }

  // --- wheels: ONE small front, two small rear (correctly sized now) ---
  const wheels = [];
  const wheelFront = new THREE.Group();
  wheelFront.position.set(0, 0.32 * TEMPO_WHEEL_S, 1.22);
  wheelFront.scale.setScalar(TEMPO_WHEEL_S);
  const wf = kenneyWheel();
  if (wf) wheelFront.add(wf);
  g.add(wheelFront);
  wheels.push(wheelFront);
  for (const sx of [-0.6, 0.6]) {
    const wheelRear = new THREE.Group();
    wheelRear.position.set(sx, 0.32 * TEMPO_WHEEL_S, -0.85);
    wheelRear.scale.setScalar(TEMPO_WHEEL_S);
    const wr = kenneyWheel('wheel-dark');
    if (wr) wheelRear.add(wr);
    g.add(wheelRear);
    wheels.push(wheelRear);
  }
  // rear fenders, sized to the small wheels
  for (const sx of [-0.6, 0.6]) {
    const fender = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.2, 10, 1, false, 0, Math.PI), paint);
    fender.rotation.z = Math.PI / 2;
    fender.position.set(sx, 0.24, -0.85);
    g.add(fender);
  }

  // sit him behind the windshield, inside the cabin — the z passes through
  // addDriver (headZ override) so the roof clamp measures the FINAL XZ
  // (s59: the old post-move left the scalp through the canopy nose slope).
  const tempoDriver = addDriver(g, 0.42, 0.72, 0.35);
  tempoDriver.traverse((o) => { o.userData.keep = true; });

  mergeVehicleBody(g);
  g.userData.paint = paint;
  // s98: the window band material — the parade dial lifts it to a warm cabin
  // glow at night (a rickshaw interior lamp read through the glass band).
  g.userData.winMat = winMat;
  // headlight = the material (see scooter note above) — the mesh variant
  // left tempos glowing amber at noon.
  return { group: g, wheels, steer: [wheelFront], driver: tempoDriver, headlight: headMat, tailMat };
}

// s97: repaint a tempo clone's cab paint — parade members get distinct
// liveries (a procession of six identical greens read as a clone error).
const tempoPaintCache = new Map();

// s98 NIGHT PARADE PRESENCE: after dark the procession was three headlight
// dots and a toast — the lead tempo (whose roof is bare) read as nothing at
// all. Festival dress the LEAD like a real jatra procession tempo: a light
// marquee frame over the roof, draped bulb strings, a pennant garland. All
// bulbs merge into ONE mesh, pennants into another — +2 draws total. The
// bulb/pennant materials come back so main.js dials them with nightFactor
// (daylight-glow class: bulbs sit as dark glass at noon, ignite at night —
// procession lamps run off the tempo's own battery, so they survive
// loadshedding like the butter lamps do).
export function decorateParadeTempo(group) {
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0x4a3d24, emissive: 0xffc978, emissiveIntensity: 0.3, roughness: 0.4 });
  const pennantMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x8a2a24, roughness: 0.5, metalness: 0.2 });

  const bulbGeos = [];
  // s98 judged: 0.034 was a silhouette at 19 m — 0.055 is still small on
  // screen but crosses the bloom threshold once the halo carries the range
  const bulb = new THREE.SphereGeometry(0.055, 8, 6);
  const addBulb = (x, y, z) => {
    const b = bulb.clone();
    b.translate(x, y, z);
    bulbGeos.push(b);
  };
  // Sagging bulb string between two points (a real wire arc, not a straight
  // railed row — the s95/s96 lesson applies to dressing too).
  const string = (ax, ay, az, bx, by, bz, n, sag) => {
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const drop = Math.sin(Math.PI * t) * sag;
      addBulb(ax + (bx - ax) * t, ay + (by - ay) * t - drop, az + (bz - az) * t);
    }
  };

  const post = new THREE.CylinderGeometry(0.022, 0.022, 0.62, 8);
  const posts = [];
  const addPost = (x, z) => {
    const p = post.clone();
    p.translate(x, 1.82, z);
    posts.push(p);
  };
  // Roof top is y≈1.52; corner posts at ±0.60, ±0.72, rail level y 2.12.
  for (const sx of [-0.6, 0.6]) for (const sz of [-0.72, 0.72]) addPost(sx, sz);

  const bulbY = 2.12, sag = 0.3;
  // bulb strings: both sides, across the nose, across the tail
  for (const sx of [-0.6, 0.6]) string(sx, bulbY, -0.72, sx, bulbY, 0.72, 8, sag);
  string(-0.6, bulbY, 0.72, 0.6, bulbY, 0.72, 6, sag * 0.8);
  string(-0.6, bulbY, -0.72, 0.6, bulbY, -0.72, 6, sag * 0.8);

  // rails: thin red-painted tubes linking the post tops (the frame the
  // strings hang from must exist in daylight or the bulbs float)
  const rail = new THREE.CylinderGeometry(0.014, 0.014, 1, 8);
  const rails = [];
  const addRail = (ax, ay, az, bx, by, bz) => {
    const r = rail.clone();
    const len = Math.hypot(bx - ax, by - ay, bz - az);
    r.scale(1, len, 1);
    // cylinder Y axis -> along the segment
    const mid = new THREE.Vector3((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    const dirv = new THREE.Vector3(bx - ax, by - ay, bz - az).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirv);
    r.applyQuaternion(q);
    r.translate(mid.x, mid.y, mid.z);
    rails.push(r);
  };
  for (const sx of [-0.6, 0.6]) addRail(sx, bulbY, -0.72, sx, bulbY, 0.72);
  addRail(-0.6, bulbY, 0.72, 0.6, bulbY, 0.72);
  addRail(-0.6, bulbY, -0.72, 0.6, bulbY, -0.72);
  // post bases land ON the roof shell (they pierce 1.52..2.12)
  for (const sx of [-0.6, 0.6]) for (const sz of [-0.72, 0.72]) addRail(sx, 1.5, sz, sx, bulbY, sz);

  // pennant garland along both side rails, hanging just below them,
  // alternating maroon/gold via vertex colours (one material, one draw)
  const penGeos = [];
  const cols = [[0.58, 0.12, 0.18], [0.85, 0.62, 0.16]];
  let ci = 0;
  for (const sx of [-0.6, 0.6]) {
    for (let i = 0; i < 8; i++) {
      const z = -0.66 + i * 0.19;
      const y = bulbY - 0.06;
      const sway = ((i * 7) % 3 - 1) * 0.02;
      const g = new THREE.BufferGeometry();
      const v = new Float32Array([
        sx, y, z - 0.055,
        sx, y, z + 0.055,
        sx + sway * Math.sign(sx), y - 0.17, z,
      ]);
      g.setAttribute('position', new THREE.BufferAttribute(v, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([sx, 0, 0, sx, 0, 0, sx, 0, 0]), 3));
      const c = cols[ci = 1 - ci];
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array([...c, ...c, ...c]), 3));
      penGeos.push(g);
    }
  }

  const frameGeos = [...posts, ...rails];
  const frame = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(frameGeos), postMat);
  const bulbs = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(bulbGeos), bulbMat);
  const pennants = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(penGeos), pennantMat);
  const dress = new THREE.Group();
  dress.add(frame, bulbs, pennants);
  // s98 judged: the 3.4 cm bulbs at emissive 3.35 still read as a dot
  // SILHOUETTE at 19 m — sub-pixel and under the bloom threshold. The
  // garland needs a luminous read that survives distance: one camera-facing
  // additive halo sprite floating over the marquee (the street-lamp pool
  // pattern). Opacity 0 at spawn; main.js lifts it with nightFactor. Like
  // the bulbs it runs off the tempo battery — survives loadshedding.
  const haloMat = new THREE.SpriteMaterial({
    map: makeGlowTexture('rgba(255,196,110,0.9)'),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0,
  });
  const halo = new THREE.Sprite(haloMat);
  // s98 third judge: at 40 m the rails (y 2.12) occlude the sprite's lower
  // half — only the gradient's dim top sliver cleared the frame. Lift the
  // CORE above the rails: the read is a lamp burning over the marquee.
  halo.scale.set(3.0, 1.9, 1);
  halo.position.set(0, 2.62, 0);
  dress.add(halo);
  group.add(dress);
  return { bulbMat, pennantMat, haloMat };
}
export function rePaintTempo(group, hex) {
  let m = tempoPaintCache.get(hex);
  if (!m) {
    m = mat(hex);
    m.roughness = 0.42;
    m.metalness = 0.1;
    tempoPaintCache.set(hex, m);
  }
  const paint = group.userData.paint;
  group.traverse((o) => {
    if (o.isMesh && o.material === paint) o.material = m;
  });
}

export function buildPoliceModel() {
  // s61: the cruiser is the Quaternius 'Cop' — a real black/white livery with
  // a baked lightbar (probe-tinted: blue|white|red segments). cloneQCar remaps
  // the bar segments to flashing lens materials; police.js dials them 1.6/0.1.
  // The old Kenney build's add-on housing/plates are gone with it.
  const built = Assets.cloneQCar('Cop');
  if (!built) return buildCarModel();
  const g = built.scene;
  // s68 detail pass: the GLB bakes its own lower-nose bumper mass (face z
  // ~1.84), but no plate — and the s61 swap dropped the 'POLICE' door decal.
  // Plates mount on the baked faces; decal on the white door panel.
  const plateTex = (() => {
    const c = document.createElement('canvas');
    c.width = 160; c.height = 44;
    const x = c.getContext('2d');
    x.fillStyle = '#eceae2';
    x.fillRect(0, 0, 160, 44);
    x.fillStyle = '#1c2024';
    x.font = 'bold 24px Arial, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('BA 2 PA 007', 80, 24);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  })();
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.6, metalness: 0.05 });
  plateMat.userData.fullTex = true; // keep the merge UV-guard off (0..1 canvas)
  for (const [y, z, ry] of [[0.26, 1.855, 0], [0.26, -1.855, Math.PI]]) {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.115), plateMat);
    plate.position.set(0, y, z);
    plate.rotation.y = ry;
    g.add(plate);
  }
  const decalMat = (mirrored) => {
    const tex = policePlateTex(mirrored);
    const m = new THREE.MeshStandardMaterial({
      map: tex, transparent: true,
      emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.03,
      roughness: 0.55, metalness: 0.05,
    });
    m.userData.fullTex = true; // keep the merge UV-guard off (0..1 canvas)
    return m;
  };
  for (const sx of [-1, 1]) {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.155), decalMat(sx < 0));
    decal.position.set(sx * 0.845, 0.56, 0.12);
    decal.rotation.y = sx * Math.PI / 2;
    g.add(decal);
  }
  const { wheels, steer } = collectWheels(g);
  const driver = addDriver(g);
  driver.traverse((o) => { o.userData.keep = true; });
  mergeVehicleBody(g);
  g.userData.carName = 'police';
  g.userData.paint = built.paint;
  return { group: g, wheels, steer, driver, lightbar: built.lightbar, tailMat: built.tailMat, headlight: built.headMat };
}

// 'POLICE' door decal. mirrored = true draws a flipped canvas for the -x
// side (a plane rotated to face -x mirrors the texture).
function policePlateTex(mirrored = false) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  if (mirrored) { x.translate(256, 0); x.scale(-1, 1); }
  x.fillStyle = '#1c2f52';
  x.font = 'bold 46px Arial, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('POLICE', 128, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Shared AI driving: steer a Vehicle toward a point with arcade inputs.
export function steerVehicle(v, dt, aimX, aimZ, opts = {}) {
  const dx = aimX - v.pos.x;
  const dz = aimZ - v.pos.z;
  const dist = Math.hypot(dx, dz);
  const desired = Math.atan2(dx, dz);
  let diff = desired - v.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const wantSpeed = opts.wantSpeed !== undefined
    ? (dist < 16 ? Math.min(opts.wantSpeed, 6) : opts.wantSpeed)
    : (dist < 16 ? 6 : v.spec.maxSpeed);
  const sharpTurn = Math.abs(diff) > 1.5;
  // s29: steer sign was INVERTED — updatePlayer applies heading -= steer*rate,
  // so positive steer turns heading DOWN (right). +diff steered AWAY from the
  // target: race rivals braked, orbited and wandered off-road; the race was
  // effectively unwinnable-by-rivals since creation.
  const steer = THREE.MathUtils.clamp(-diff * 2.2, -1, 1);
  const throttle = dist > (opts.stopAt || 4) && v.speed < wantSpeed ? 1 : 0;
  const brake = v.speed > wantSpeed + 2 || (sharpTurn && v.speed > 8) ? 1 : 0;
  v.updatePlayer(dt, { steer, throttle, brake, drift: sharpTurn && v.speed > 11, sprint: false }, null);
  if (opts.obstacles) {
    const hit = collideCircleLocal(v.pos, v.mesh.userData.radius * 0.75, opts.obstacles);
    if (hit) {
      const vn = v.vel.dot(hit);
      if (vn < 0) v.vel.addScaledVector(hit, -vn);
      v.heading += (Math.random() - 0.5) * 0.6;
    }
  }
  v.pos.x = THREE.MathUtils.clamp(v.pos.x, -150, 150);
  v.pos.z = THREE.MathUtils.clamp(v.pos.z, -150, 150);
  return dist;
}

// Local import shim (city.js is imported at the bottom of this module's users;
// we duplicate the tiny function to avoid a circular import).
function collideCircleLocal(pos, radius, obstacles) {
  let hit = null;
  for (const o of obstacles) {
    const dx = pos.x - o.x;
    const dz = pos.z - o.z;
    const px = Math.abs(dx) - (o.hw + radius);
    const pz = Math.abs(dz) - (o.hz + radius);
    if (px < 0 && pz < 0) {
      if (px > pz) {
        pos.x = o.x + Math.sign(dx || 1) * (o.hw + radius);
        hit = new THREE.Vector3(Math.sign(dx || 1), 0, 0);
      } else {
        pos.z = o.z + Math.sign(dz || 1) * (o.hz + radius);
        hit = new THREE.Vector3(0, 0, Math.sign(dz || 1));
      }
    }
  }
  return hit;
}

// Per-kind physics/handling specs. All values original tuning.
export const SPECS = {
  scooter: {
    label: 'Scooter', accel: 14, maxSpeed: 26, revMax: -6, steer: 2.2,
    radius: 0.9, camBack: 9.2, camUp: 4.3, cruise: 7, lean: 1, twoWheeler: true,
    build: buildScooterModel,
  },
  car: {
    label: 'Hatchback', accel: 11, maxSpeed: 30, revMax: -7, steer: 1.7,
    radius: 1.6, camBack: 10.5, camUp: 4.9, cruise: 9, lean: 0.3, twoWheeler: false,
    build: buildCarModel,
  },
  micro: {
    label: 'Microbus', accel: 8, maxSpeed: 24, revMax: -6, steer: 1.3,
    radius: 2.6, camBack: 12.5, camUp: 5.6, cruise: 6.5, lean: 0.2, twoWheeler: false,
    build: buildMicroModel,
  },
  tempo: {
    label: 'Tempo', accel: 10, maxSpeed: 22, revMax: -6, steer: 1.9,
    radius: 1.5, camBack: 9.8, camUp: 4.9, cruise: 8, lean: 0.5, twoWheeler: false,
    build: buildTempoModel,
  },
  police: {
    label: 'Police Cruiser', accel: 13, maxSpeed: 32, revMax: -8, steer: 1.9,
    radius: 1.7, camBack: 11, camUp: 5.1, cruise: 9.5, lean: 0.35, twoWheeler: false,
    build: buildPoliceModel,
  },
};

const DRAG = 0.9;
const BRAKE = 26;

// ---------- One vehicle ----------
export class Vehicle {
  constructor(kind, mode = 'ai') {
    this.kind = kind;
    this.spec = SPECS[kind];
    const built = this.spec.build();
    this.mesh = built.group;
    this.mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.mesh.userData.radius = this.spec.radius;
    this.mesh.userData.wheels = built.wheels;
    this.steer = built.steer || null;
    this.headlight = built.headlight || null;
    this.lightbar = built.lightbar || null;
    this.tailMat = built.tailMat || null;
    this.driver = built.driver || null;
    this.braking = false;
    this.mode = mode; // 'ai' | 'player' | 'parked'

    this.pos = new THREE.Vector3();   // world position (single source of truth)
    this.heading = 0;
    this.vel = new THREE.Vector3();
    this.speed = 0;
    this.drifting = false;
    this.driftTime = 0;
    this.crashCd = 0;
    this.spinTimer = 0;
    this.grip = 1;
    this.stopTimer = 0;
    this.onDriftScore = null;
    this.onCrash = null;
    this.health = 100;
    this.wrecked = false;
    this.puncture = 0;      // seconds of flat-tyre handling left
    this.wobblePhase = Math.random() * 10;
    this.onDamage = null;   // (vehicle, amount) when damaged but alive
    this.onDestroy = null;  // (vehicle) when it blows up

    // AI lane state
    this.axis = 'z';
    this.dir = 1;
    this.fixed = 0;
    this.along = 0;
    this.next = 0;
    this.maxSpeed = this.spec.cruise; // AI cruise speed
    if (mode === 'ai') this._respawn(true);

    this._fwd = new THREE.Vector3();
  }

  get forward() {
    return this._fwd.set(Math.sin(this.heading), 0, Math.cos(this.heading));
  }

  // Alias so camera/UI code can treat vehicles and the player uniformly.
  get model() { return this.mesh; }

  // Occupied (player driving)?
  get driven() { return this.mode === 'player'; }

  // ---------- lane-driving AI ----------
  _respawn(first = false) {
    this.axis = Math.random() < 0.5 ? 'x' : 'z';
    this.dir = Math.random() < 0.5 ? 1 : -1;
    const line = roads[Math.floor(Math.random() * roads.length)];
    this.fixed = line + LANE * this.dir * (this.axis === 'z' ? -1 : 1);
    this.along = roads[0] + Math.random() * (roads[roads.length - 1] - roads[0]);
    this._pickNext(true);
    this._syncFromLane();
    if (first) this.speed = this.maxSpeed * 0.6;
  }

  placeOn(axis, dir, line, along) {
    this.axis = axis;
    this.dir = dir;
    this.fixed = line + LANE * dir * (axis === 'z' ? -1 : 1);
    this.along = along;
    this._pickNext();
    this._syncFromLane();
  }

  // Teleport an out-of-range AI vehicle onto a lane near `near` (never within
  // 85 units, so it never pops in front of the camera).
  relocateNear(near, ramps = null) {
    const span = GRID_N * SPACING;
    for (let tries = 0; tries < 14; tries++) {
      this.axis = Math.random() < 0.5 ? 'x' : 'z';
      this.dir = Math.random() < 0.5 ? 1 : -1;
      const line = roads[Math.floor(Math.random() * roads.length)];
      this.fixed = line + LANE * this.dir * (this.axis === 'z' ? -1 : 1);
      const c = this.axis === 'z' ? near.z : near.x;
      this.along = THREE.MathUtils.clamp(c + (Math.random() - 0.5) * 230, -span, span);
      this._pickNext(true);
      this._syncFromLane();
      const dx = this.pos.x - near.x, dz = this.pos.z - near.z;
      if (dx * dx + dz * dz > 85 * 85) return true;
      // Never teleport INTO a ramp footprint (that was the van standing
      // inside the wedge flank in the s11 evidence shot)
      if (ramps && ramps.length) {
        let bad = false;
        for (const o of ramps) {
          if (Math.abs(this.pos.x - o.x) < o.hw + 2.5 && Math.abs(this.pos.z - o.z) < o.hz + 2.5) { bad = true; break; }
        }
        if (bad) continue;
      }
    }
    return false;
  }

  _syncFromLane() {
    if (this.axis === 'z') this.pos.set(this.fixed, 0, this.along);
    else this.pos.set(this.along, 0, this.fixed);
    this.heading = this.axis === 'z'
      ? (this.dir > 0 ? 0 : Math.PI)
      : (this.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
  }

  _laneToWorld() {
    if (this.axis === 'z') this.pos.set(this.fixed, 0, this.along);
    else this.pos.set(this.along, 0, this.fixed);
  }

  _pickNext(inclusive = false) {
    let target;
    if (this.dir > 0) {
      for (const r of roads) {
        if (inclusive ? r >= this.along : r > this.along) { target = r; break; }
      }
    } else {
      for (let i = roads.length - 1; i >= 0; i--) {
        const r = roads[i];
        if (inclusive ? r <= this.along : r < this.along) { target = r; break; }
      }
    }
    if (target === undefined) {
      this.next = this.dir > 0 ? roads[roads.length - 1] : roads[0];
      this._forceTurn = true;
    } else {
      this.next = target;
      this._forceTurn = false;
    }
  }

  _atIntersection() {
    return (this.dir > 0 && this.along >= this.next) || (this.dir < 0 && this.along <= this.next);
  }

  _turnOrStraight() {
    const nearBoundary = Math.abs(this.next) >= GRID_N * SPACING - 1;
    const mustTurn = this._forceTurn || (nearBoundary && Math.random() < 0.7);
    if (!mustTurn && Math.random() < 0.65) {
      this.next = this.dir > 0 ? this.next + SPACING : this.next - SPACING;
      if (Math.abs(this.next) > GRID_N * SPACING) this._pickNext();
      return;
    }
    const crossLine = this.next;
    const oldRoadLine = this.fixed - LANE * this.dir * (this.axis === 'z' ? -1 : 1);
    this.axis = this.axis === 'z' ? 'x' : 'z';
    this.dir = Math.random() < 0.5 ? 1 : -1;
    this.fixed = crossLine + LANE * this.dir * (this.axis === 'z' ? -1 : 1);
    this.along = oldRoadLine;
    this._pickNext();
  }

  // Ramp swing-out: a stunt ramp occupies the road centre of its segment, so
  // the normal lane (±2.6) clips its flank (blue van inside the wedge, s11).
  // While a ramp is ahead on this road, drift the lateral line toward the
  // kerb on the SAME side (never across the oncoming lane), then fall back.
  _rampSwing(ramps, dt) {
    if (!ramps || !ramps.length) return;
    const roadLine = (() => {
      // recover the centreline from the lane offset (LANE = 2.6)
      const lat = this.axis === 'z' ? this.fixed : this.fixed;
      let best = roads[0];
      for (const r of roads) if (Math.abs(r - lat) < Math.abs(best - lat)) best = r;
      return best;
    })();
    const lat = this.fixed - roadLine;                 // signed lane side
    let target = roadLine + Math.sign(lat || 1) * LANE; // default: normal lane
    for (const o of ramps) {
      const rampLat = this.axis === 'z' ? o.x : o.z;
      const rampAhead = this.axis === 'z'
        ? (o.z - this.along) * this.dir
        : (o.x - this.along) * this.dir;
      if (Math.abs(rampLat - roadLine) < 8 && rampAhead > -3 && rampAhead < 18) {
        // swing to the outer lane on our own side (kerb at ROAD_HALF=5)
        target = roadLine + Math.sign(lat || 1) * (ROAD_HALF - 1.2);
        break;
      }
    }
    this.fixed += (target - this.fixed) * Math.min(1, dt * 2.2);
  }

  updateAI(dt, playerPos, vehicles, lights, ramps = null, noTurn = false) {
    if (this.stopTimer > 0) {
      this.braking = true;
      this.stopTimer -= dt;
      this.speed = 0;
    } else {
      const fwd = this.forward;
      let brake = false;
      for (const o of vehicles) {
        if (o === this || o.mode === 'player') continue;
        const ahead = (o.pos.x - this.pos.x) * fwd.x + (o.pos.z - this.pos.z) * fwd.z;
        const side = Math.abs((o.pos.x - this.pos.x) * fwd.z - (o.pos.z - this.pos.z) * fwd.x);
        if (ahead > 0 && ahead < 7 && side < 2.0) { brake = true; break; }
      }
      if (!brake) {
        const ahead = (playerPos.x - this.pos.x) * fwd.x + (playerPos.z - this.pos.z) * fwd.z;
        const side = Math.abs((playerPos.x - this.pos.x) * fwd.z - (playerPos.z - this.pos.z) * fwd.x);
        if (ahead > 0 && ahead < 8 && side < 2.4) brake = true;
      }
      if (!brake && lights && lights.stateFor(this.axis) !== 'green') {
        const d = (this.next - this.along) * this.dir;
        if (d > -1.5 && d < 12) brake = true;
      }
      const target = brake ? 0 : this.maxSpeed;
      this.speed = THREE.MathUtils.lerp(this.speed, target, 1 - Math.pow(0.02, dt));
      this.braking = brake;
    }

    this.along += this.dir * this.speed * dt;
    if (this._atIntersection()) {
      if (noTurn) {
        // Tempo parade: the convoy is one procession — every member goes
        // straight through every junction (s97; the 65/35 coin-flip dispersed
        // a spawned line within two junctions, two members even overlapped).
        this.next = this.next + this.dir * SPACING;
      } else this._turnOrStraight();
    }
    this._laneToWorld();

    this.mesh.position.copy(this.pos);
    this.mesh.rotation.set(0, this.heading, 0);
    for (const w of this.mesh.userData.wheels) w.rotation.x -= (this.speed / 0.32) * dt;
  }

  // ---------- player physics (arcade) ----------
  applyImpact(impulse, spin = 0) {
    this.vel.add(impulse);
    this.spinTimer = Math.max(this.spinTimer, spin);
    if (this.crashCd <= 0 && this.onCrash) this.onCrash(Math.min(1, impulse.length() / 8));
    this.crashCd = 0.6;
  }

  updatePlayer(dt, input, smoke) {
    const fwd = this.forward;
    const spec = this.spec;
    this.braking = this.wrecked ? false : input.brake > 0;

    if (this.spinTimer > 0) {
      this.spinTimer -= dt;
      this.heading += dt * 9;
    }

    const forwardSpeed = this.vel.dot(fwd);
    let throttle = this.wrecked ? 0 : input.throttle;
    if (this.spinTimer > 0) throttle = 0;
    if (this.wrecked) {
      // Wrecks just roll to a stop
      this.vel.multiplyScalar(Math.max(0, 1 - 3 * dt));
      this.pos.addScaledVector(this.vel, dt);
      this.speed = 0;
      this.mesh.position.copy(this.pos);
      return;
    }
    if (throttle > 0) {
      const boost = this.drifting ? 1.15 : 1;
      this.vel.addScaledVector(fwd, spec.accel * boost * dt);
    }
    if (input.brake > 0) {
      const dec = BRAKE * dt;
      const sp = this.vel.dot(fwd);
      const delta = Math.min(Math.abs(sp), dec) * -Math.sign(sp);
      this.vel.addScaledVector(fwd, delta);
      if (sp < 0.5) this.vel.addScaledVector(fwd, -spec.accel * 0.45 * dt * input.brake);
    }
    const sp2 = this.vel.length();
    if (sp2 > 0) {
      const dragDec = Math.min(DRAG * dt, sp2);
      this.vel.addScaledVector(this.vel.clone().normalize(), -dragDec);
    }
    if (this.vel.length() > spec.maxSpeed) this.vel.setLength(spec.maxSpeed);
    if (this.vel.dot(fwd) < spec.revMax) {
      const excess = this.vel.dot(fwd) - spec.revMax;
      this.vel.addScaledVector(fwd, -excess);
    }

    const speedNow = this.vel.length();
    const steerEff = Math.min(1, speedNow / 4) * (this.drifting ? 1.35 : 1);
    const steerRate = spec.steer * steerEff;
    this.heading -= input.steer * steerRate * dt * Math.sign(forwardSpeed || 1);

    const lat = this.vel.clone().addScaledVector(fwd, -this.vel.dot(fwd));
    const latMag = lat.length();
    const handbrake = input.drift && speedNow > 6;
    let gripRate = this.spinTimer > 0 ? 1.2 : this.drifting || handbrake ? 1.6 : 5.2 * this.grip;
    // Flat tyre: capped speed, mushy grip, rhythmic pull toward one side
    if (this.puncture > 0) {
      this.puncture -= dt;
      this.wobblePhase += dt * 11;
      gripRate *= 0.45;
      if (speedNow > 9) this.vel.multiplyScalar(Math.max(0, 1 - 1.4 * dt));
      this.heading += Math.sin(this.wobblePhase) * 0.55 * dt;
    }
    this.drifting = handbrake || (latMag > 4.5 && speedNow > 8);
    lat.multiplyScalar(Math.max(0, 1 - gripRate * dt));
    const fSpeed = this.vel.dot(fwd);
    this.vel.copy(fwd).multiplyScalar(fSpeed).add(lat);
    if (window.__dbgNaN && (!Number.isFinite(this.vel.x + this.vel.z + this.pos.x + this.heading + fSpeed))) {
      window.__dbgNaN({ phase: 'post-drift', dt, vel: this.vel.x + ',' + this.vel.z, pos: this.pos.x + ',' + this.pos.z, heading: this.heading, fSpeed, latMag, grip: this.grip, spin: this.spinTimer, throttle: input.throttle, brake: input.brake, steer: input.steer, drift: input.drift });
      window.__dbgNaN = null;
    }

    if (this.drifting && speedNow > 8) {
      this.driftTime += dt;
      if (this.onDriftScore && this.driftTime > 0.15) this.onDriftScore(dt);
    } else {
      this.driftTime = 0;
    }

    if (this.drifting && speedNow > 6 && smoke) {
      const back = fwd.clone().multiplyScalar(-0.8).add(this.pos);
      smoke.emit(back, this.vel);
    }

    this.pos.addScaledVector(this.vel, dt);
    this.crashCd = Math.max(0, this.crashCd - dt);
    this.speed = this.vel.length();

    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.heading;
    const leanAmt = THREE.MathUtils.clamp(
      (spec.twoWheeler ? input.steer * 0.25 : input.steer * 0.08) - latMag * 0.02 * spec.lean,
      -0.5 * (spec.twoWheeler ? 1 : 0.5), 0.5 * (spec.twoWheeler ? 1 : 0.5)
    );
    this.mesh.rotation.z = THREE.MathUtils.lerp(this.mesh.rotation.z, leanAmt, 1 - Math.pow(0.001, dt));
    for (const w of this.mesh.userData.wheels) w.rotation.x -= (fSpeed / 0.32) * dt;
    if (this.steer) {
      const next = THREE.MathUtils.lerp(this.steer[0].rotation.y, -input.steer * 0.45, 1 - Math.pow(0.01, dt));
      for (const s of this.steer) s.rotation.y = next;
    }
  }

  // ---------- damage ----------
  // s33: a beaten vehicle read factory-fresh — ram a sedan five times and,
  // short of the exploding wreck, it looked untouched. Materials are
  // per-vehicle clones (deepClone), so soot them progressively toward dust
  // grey as health drops. Skips the scooter's SHARED 'scooter-rest' body
  // material (tinting it would darken every scooter in the city) and skinned
  // riders.
  _sootBase() {
    if (this._sootCache) return this._sootCache;
    const base = [];
    this.mesh.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mat of mats) {
        if (!mat || !mat.color) continue;
        if (mat === Assets.scooterRest || mat.name === 'scooter-rest') continue;
        base.push([mat, mat.color.clone(), Math.random() * 0.42, mat.roughness]);
      }
    });
    this._sootCache = base;
    return base;
  }

  applyDamageLook() {
    const k = this.wrecked ? 1 : THREE.MathUtils.clamp(1 - this.health / 100, 0, 1);
    if (k <= 0) {
      // repaired / fresh: restore every captured original
      for (const [mat, orig, jit, rough] of this._sootBase()) { mat.color.copy(orig); mat.roughness = rough; }
      return;
    }
    // s33 verdict followup: a flat lerp flattened the whole paint job to one
    // uniform olive. Real damage is patchy — per-material jitter (captured
    // once, stable frame to frame) varies the soot strength; the cap keeps
    // the body colour reading through. A roughness lift adds the chalky
    // dust-blasted look of a car that has been hammered around a bazaar.
    _sootColor.setHex(0x37342f);
    for (const [mat, orig, jit, rough] of this._sootBase()) {
      // probe-measured: at hp 20 the old envelope left white paint at ~0xb5
      // grey — nearly fresh under the noon sun. Widen it.
      mat.color.copy(orig).lerp(_sootColor, Math.min(0.72, k * (0.55 + jit * 0.5)));
      mat.roughness = Math.min(1, rough + k * 0.3);
    }
  }

  takeDamage(n) {
    if (this.wrecked) return false;
    this.health = Math.max(0, this.health - n);
    this.applyDamageLook();
    if (this.health <= 0) {
      this._wreck();
      return true; // destroyed
    }
    if (this.onDamage) this.onDamage(this, n);
    return false;
  }

  _wreck() {
    this.wrecked = true;
    this.health = 0;
    const wasPlayer = this.mode === 'player';
    this.mode = 'parked';
    this.vel.set(0, 0, 0);
    this.speed = 0;
    this.stopTimer = 3;
    // Charcoal the husk (materials are per-vehicle instances).
    // s36: one shared husk flattened the wreck into a single clay lump —
    // glass, wheels and panels all one tone (s36b wreck_close verdict).
    // Per-material husks restore panel separation: glossy black glass,
    // matte rubber, charcoal panels with a small per-material tone jitter
    // that reads as burnt-paint patchiness.
    const husks = new Map();
    const huskFor = (m) => {
      if (!husks.has(m)) {
        husks.set(m, /glass/i.test(m.name || '')
          ? new THREE.MeshStandardMaterial({ color: 0x0d0f11, roughness: 0.25, metalness: 0.55 })
          : new THREE.MeshStandardMaterial({
              color: new THREE.Color(0x201d20).offsetHSL(0, 0, (Math.random() - 0.5) * 0.05),
              roughness: 0.9 + Math.random() * 0.1, metalness: 0.05,
            }));
      }
      return husks.get(m);
    };
    this.mesh.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      if (Array.isArray(o.material)) o.material = o.material.map(huskFor);
      else o.material = huskFor(o.material);
    });
    if (wasPlayer && this.onForcedExit) this.onForcedExit(this);
    if (this.onDestroy) this.onDestroy(this);
  }

  // Parked: just keep the mesh placed (mesh stays where it is; pos is truth)
  parkAt(pos, heading) {
    this.mode = 'parked';
    this.pos.copy(pos);
    this.heading = heading;
    this.vel.set(0, 0, 0);
    this.speed = 0;
    this.mesh.position.copy(pos);
    this.mesh.rotation.set(0, heading, 0);
  }

  getPos(out) { return out.copy(this.pos); }
}

// ---------- Skid smoke (billboarded quads) ----------
const smokeTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

export let cameraBillboard = new THREE.Quaternion();
export function setCameraBillboard(q) { cameraBillboard = q; }

export class SmokePool {
  constructor(scene, n = 40) {
    this.parts = [];
    this.cursor = 0;
    const material = new THREE.MeshBasicMaterial({
      map: smokeTex, transparent: true, depthWrite: false, color: 0xdddddd,
      // billboard orientation lags the camera by a frame — don't cull the
      // back face (s31 finding on explosion smoke)
      side: THREE.DoubleSide,
    });
    const geo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, material.clone());
      m.visible = false;
      scene.add(m);
      this.parts.push({ mesh: m, life: 0, maxLife: 0 });
    }
  }
  emit(pos, vel = null, opts = {}) {
    const p = this.parts[this.cursor];
    this.cursor = (this.cursor + 1) % this.parts.length;
    p.mesh.visible = true;
    p.mesh.position.copy(pos);
    p.mesh.position.y += 0.15;
    p.mesh.rotation.z = Math.random() * Math.PI;
    p.mesh.scale.setScalar(opts.scale ?? 0.5);
    if (opts.color !== undefined) p.mesh.material.color.setHex(opts.color);
    p.mesh.material.opacity = 0.8;
    p.life = 0;
    p.maxLife = opts.life ?? 0.5 + Math.random() * 0.4;
    p.drift = vel ? vel.clone().multiplyScalar(0.2) : new THREE.Vector3((Math.random() - 0.5) * 0.6, opts.rise ?? 0.8, (Math.random() - 0.5) * 0.6);
  }
  update(dt) {
    for (const p of this.parts) {
      if (!p.mesh.visible) continue;
      p.life += dt;
      if (p.life >= p.maxLife) { p.mesh.visible = false; continue; }
      const k = p.life / p.maxLife;
      p.mesh.position.addScaledVector(p.drift, dt);
      p.mesh.scale.setScalar(0.5 + k * 1.4);
      p.mesh.material.opacity = 0.8 * (1 - k);
      p.mesh.quaternion.copy(cameraBillboard);
    }
  }
}

// ---------- The whole vehicle population ----------
export class VehicleSystem {
  constructor(scene, { count = 22, parked = 12, lights = null, smoke = null, ramps = null } = {}) {
    this.scene = scene;
    this.vehicles = [];
    this.lights = lights;
    this.smoke = smoke;
    this.playerVehicle = null;
    this.onDestroy = null; // set by main.js
    this.rampObstacles = ramps; // stunt ramp footprints (lane swing-out)

    const kinds = ['car', 'car', 'car', 'tempo', 'scooter', 'micro'];
    for (let i = 0; i < count; i++) {
      this.add(new Vehicle(kinds[i % kinds.length], 'ai'));
    }
    this._spawnParked(parked);
  }

  // True if (x,z) sits inside any ramp footprint expanded by m
  _nearRamp(x, z, m) {
    if (!this.rampObstacles) return false;
    for (const o of this.rampObstacles) {
      if (Math.abs(x - o.x) < o.hw + m && Math.abs(z - o.z) < o.hz + m) return true;
    }
    return false;
  }

  // Register a vehicle (traffic, parked, or police) so everyone shares the
  // same destruction hooks.
  add(v) {
    v.onDestroy = (veh) => { if (this.onDestroy) this.onDestroy(veh); };
    if (!v.mesh.parent) this.scene.add(v.mesh); // AI + parked spawns render
    this.vehicles.push(v);
    return v;
  }

  _spawnParked(n) {
    this._parkSlots = [];
    const span = roads[roads.length - 1] - roads[0];
    const kinds = ['scooter', 'car', 'tempo', 'micro', 'scooter', 'car', 'tempo'];
    let ki = 0;
    const spawnOne = (vertical, line, along, side, kindOverride = null) => {
      const v = new Vehicle(kindOverride || kinds[ki++ % kinds.length], 'parked');
      // Kerbside on the asphalt edge, Kathmandu-style: traffic squeezes past
      const off = line + side * (ROAD_HALF - 1.3);
      const px = vertical ? off : along;
      const pz = vertical ? along : off;
      if (this._nearRamp(px, pz, 2.5)) return; // never park inside a ramp's swing band
      // Slot de-dup: the guaranteed Thamel rows and the random scatter can
      // both pick the same kerb — overlapped car bodies read as a bug
      // (s21 street shot: two SUVs fused nose-to-tail).
      for (const t of this._parkSlots) {
        if (t.vertical !== vertical || t.line !== line || t.side !== side) continue;
        if (Math.abs(t.along - along) < 7.2) return;
      }
      this._parkSlots.push({ vertical, line, side, along });
      if (vertical) v.parkAt(new THREE.Vector3(off, 0, along), side * (Math.random() < 0.5 ? 0 : Math.PI));
      else v.parkAt(new THREE.Vector3(along, 0, off), side > 0 ? Math.PI / 2 : -Math.PI / 2);
      this.add(v);
    };
    // Guaranteed kerbside rows on the two Thamel streets through the centre
    const centre = roads[Math.floor(roads.length / 2)];
    // s70: two jackable patrol cruisers parked in the heart of Thamel (mode
    // 'parked' passes nearest(), which skips only ACTIVE mode-'police'
    // pursuers). First placed so the slot de-dup keeps normal rows clear.
    spawnOne(true, centre, -20.5, -1, 'police');
    spawnOne(false, centre, 20.5, -1, 'police');
    for (const [vertical, line] of [[true, centre], [false, centre]]) {
      for (const side of [-1, 1]) {
        for (let a = -34; a <= 34; a += 9.5) {
          if (Math.abs(a) < 5) continue; // keep the junction clear
          if (Math.random() < 0.3) continue;
          spawnOne(vertical, line, a + (Math.random() - 0.5) * 3, side);
        }
      }
    }
    // s44: guaranteed kerb rows on two outer roads too (census + street
    // shots: outer kerbs read bare while every centre kerb is lined) —
    // parked bikes/cars are what make a street read lived-in.
    // s56: rows at ±26 only covered a 52m stretch at each road's midpoint
    // while the ped tiles sit at ±69/±115 — a legal street view down an
    // outer road caught zero parked cars. Rows now sit AT the tile centres
    // (±115, ±69) with both orientations served, so every outer-street
    // view shares its frame with parked kerbs. Vehicles distance-cull at
    // 150m, so the extra rows cost draws only near the player.
    const outerLines = [roads[1], roads[roads.length - 2]];
    for (const line of outerLines) {
      for (const vertical of [true, false]) {
        for (const c of [-115, -69, 69, 115]) {
          for (const side of [-1, 1]) {
            for (let a = -13; a <= 13; a += 10.5) {
              if (Math.abs(a) < 5) continue;
              if (Math.random() < 0.45) continue;
              spawnOne(vertical, vertical ? line : c, vertical ? c + a : line, side);
            }
          }
        }
      }
    }
    for (let i = 0; i < n; i++) {
      const vertical = Math.random() < 0.5;
      const line = roads[1 + Math.floor(Math.random() * (roads.length - 2))];
      // Cluster along the road, denser in the centre (Thamel). s44: the
      // centre bias dropped 0.55 -> 0.35 — the census found edge streets
      // with no parked cars at all in view (their kerbs are exactly the
      // "empty wide roads" the rebuild is fighting).
      let along = Math.random() < 0.35
        ? centre + 23 + (Math.random() - 0.5) * 90
        : roads[0] + Math.random() * span;
      // Keep junction corners clear — a car nose-over-the-crosswalk at an
      // intersection reads as a placement bug, not parking.
      let nearest = roads[0];
      for (const r of roads) if (Math.abs(along - r) < Math.abs(along - nearest)) nearest = r;
      if (Math.abs(along - nearest) < 7.5) along = nearest + Math.sign(along - nearest || 1) * 8;
      spawnOne(vertical, line, along, Math.random() < 0.5 ? -1 : 1);
    }
  }

  update(dt, playerPos, extraObstacles = null) {
    // Player-driven vehicles are updated by main.js (which owns input);
    // the system only drives the AI traffic. Distant AI recycles near the
    // player so streets stay busy anywhere in the city.
    // extraObstacles: vehicles outside this list (tempo parade, s97) that
    // traffic must still yield to — a procession parts traffic, it doesn't
    // queue inside it.
    const scan = extraObstacles && extraObstacles.length ? this.vehicles.concat(extraObstacles) : this.vehicles;
    for (const v of this.vehicles) {
      // Distance-hide far traffic: keep the AI simulating so streets stay
      // coherent, but skip the draw + shadow cost beyond view distance.
      const dx = v.pos.x - playerPos.x, dz = v.pos.z - playerPos.z;
      const d2 = dx * dx + dz * dz;
      const vis = d2 < 150 * 150;
      if (v.mesh.visible !== vis) v.mesh.visible = vis;
      // Driver LOD: a cabin detail invisible past ~50m, but each one costs a
      // skinned draw + per-frame skinning CPU.
      if (v.driver && v.driver.visible !== (d2 < DRIVER_FADE)) v.driver.visible = d2 < DRIVER_FADE;
      if (v.mode !== 'ai') continue;
      if (d2 > 165 * 165) {
        v.relocateNear(playerPos, this.rampObstacles);
        continue;
      }
      v.updateAI(dt, playerPos, scan, this.lights, this.rampObstacles);
    }
  }

  // Closest enterable vehicle within maxDist of pos
  nearest(pos, maxDist = 3) {
    let best = null;
    let bestD = maxDist * maxDist;
    for (const v of this.vehicles) {
      if (v.mode === 'player' || v.mode === 'police') continue;
      const d2 = (v.pos.x - pos.x) ** 2 + (v.pos.z - pos.z) ** 2;
      if (d2 < bestD) { bestD = d2; best = v; }
    }
    return best;
  }

  // Push a walking player out of any vehicle footprint. Returns collision info.
  collidePlayer(playerPos, playerRadius, exclude = null) {
    for (const v of this.vehicles) {
      if (v === exclude) continue;
      const dx = playerPos.x - v.pos.x;
      const dz = playerPos.z - v.pos.z;
      const rr = this.speclessRadius(v) + playerRadius;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) {
        const d = Math.sqrt(d2) || 0.001;
        const nx = dx / d, nz = dz / d;
        playerPos.x = v.pos.x + nx * rr;
        playerPos.z = v.pos.z + nz * rr;
        if (v.mode !== 'parked') v.stopTimer = Math.max(v.stopTimer, 2.5);
        return { vehicle: v, normal: new THREE.Vector3(nx, 0, nz) };
      }
    }
    return null;
  }

  speclessRadius(v) { return v.mesh.userData.radius; }
}

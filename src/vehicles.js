import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { roads, SPACING, GRID_N, ROAD_HALF } from './city.js';
import { Assets } from './assets.js';

// Unified vehicle system: every vehicle (scooter, hatchback, microbus, tempo,
// police cruiser) is the same class in one of three modes:
//   'ai'     — lane-driving traffic
//   'player' — driven by the player
//   'parked' — sitting still, free to be entered (jacked)
// Cars, vans and trucks are real CC0 models (Kenney Car Kit). The scooter and
// the tempo (auto-rickshaw) are composed bodies — smooth extruded shells over
// real Kenney wheels — until CC0 GLB sources for them turn up.

export const LANE = 2.6;

// Nepal street fleet: sun-faded, dusty paint. Whites and silvers dominate
// real traffic; the Kenney catalogue colours (bright green/teal/purple) read
// as toys under this sun. Weighted by repetition.
const CAR_COLORS = [
  0xd9d6cd, 0xd9d6cd, 0xd9d6cd, // dusty white
  0xc3c6ca, 0xc3c6ca,           // silver
  0x99392e,                     // dusty red
  0x3c5a74, 0x3c5a74,           // steel blue
  0x31363b,                     // black
  0x8e9399,                     // grey
  0x6e7566,                     // olive
  0xb3a071,                     // faded gold
  0x516b5e,                     // faded green
];
const TEMPO_COLORS = [0x0f4c81, 0x9c6644, 0x606c38];
// Real-world bike paints — saturated toy hues read as plastic under sun
const SCOOTER_COLORS = [0xff6b35, 0xb3202a, 0x1d2126, 0xe8e3d5, 0x3d5a77, 0x7d8288];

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

// ---------- shared model helpers ----------

// Rear lights + front lamps placed from the model's bounding box, all sharing
// one emissive material per vehicle (driven per-frame in main.js).
function addVehicleLights(g) {
  // Children are positioned in g's LOCAL space; the world-space bbox must be
  // divided by the group scale before use.
  const box = new THREE.Box3().setFromObject(g);
  const s = g.scale.x || 1;
  const size = box.getSize(new THREE.Vector3()).divideScalar(s);
  const min = box.min.clone().divideScalar(s);
  const zRear = min.z - 0.02 / s;
  const zFront = min.z + size.z + 0.02 / s;
  const y = min.y + size.y * 0.42;
  // Lamp slabs: base colour is dark glass — the emissive channel (driven
  // per-frame from the day/night factor) does all the glowing. Pale lit
  // slabs read as glowing toys at noon.
  const tailMat = mat(0x301416, 0xff2a2a, 0.15);
  const headMat = mat(0x2e3236, 0xffc94d, 0.2);
  const w = size.x * 0.12, h = size.y * 0.1;
  for (const sx of [min.x + size.x * 0.28, min.x + size.x * 0.72]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), tailMat);
    t.position.set(sx, y, zRear);
    g.add(t);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), headMat);
    hl.position.set(sx, y, zFront);
    g.add(hl);
  }
  return { tailMat, headMat };
}

// A seated driver (static posed background human) dropped into the cabin.
// Seat height/depth are read from the body so every cabin fits.
function addDriver(g, side = 0.45, scale = 0.85) {
  // Local-space seat placement (see note in addVehicleLights).
  const box = new THREE.Box3().setFromObject(g);
  const s = g.scale.x || 1;
  const size = box.getSize(new THREE.Vector3()).divideScalar(s);
  const min = box.min.clone().divideScalar(s);
  const driver = Assets.cloneBg(Math.random() < 0.5 ? 'Male_Sitting' : 'Female_Sitting');
  driver.scale.multiplyScalar(scale);
  const dBox = new THREE.Box3().setFromObject(driver);
  driver.position.set(
    min.x + size.x * side,
    Math.max(0.02, min.y + size.y * 0.17 - dBox.min.y * scale),
    min.z + size.z * 0.52
  );
  g.add(driver);
  return driver;
}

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

// Delivery scooter: extruded side-profile shells (real scooter silhouette,
// not blobs), real wheels, rigged rider in the Sitting clip, delivery box.
export function buildScooterModel() {
  const group = new THREE.Group();
  const paint = paintMat(SCOOTER_COLORS[Math.floor(Math.random() * SCOOTER_COLORS.length)]);
  // Second panel tone — everything in one colour fused into a single blob
  // from 3m behind; classic scooters run a darker pressed-steel lower body.
  const paintDark = new THREE.MeshStandardMaterial({
    color: new THREE.Color(paint.color).multiplyScalar(0.62),
    roughness: paint.roughness,
  });
  const dark = trimMat();
  const chrome = new THREE.MeshStandardMaterial({ color: 0xc9d0da, roughness: 0.25, metalness: 0.8 });

  // Extrude a closed 2D profile (x = forward, y = up) into a shell of the
  // given width, bevelled so the edges read as pressed steel.
  const extrudeSide = (shape, width, material) => {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: width - 0.07, bevelEnabled: true, bevelThickness: 0.035,
      bevelSize: 0.035, bevelSegments: 3, curveSegments: 14,
    });
    // Shape x (forward) -> world z; extrude depth -> world x (lateral)
    geo.rotateY(-Math.PI / 2);
    geo.translate(width / 2, 0, 0);
    return new THREE.Mesh(geo, material);
  };
  const shell = (pts, width, material) => {
    const s = new THREE.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i];
      if (p.length === 4) s.quadraticCurveTo(p[0], p[1], p[2], p[3]);
      else s.lineTo(p[0], p[1]);
    }
    s.closePath();
    return extrudeSide(s, width, material);
  };

  // Rear body: short cowl under the seat (Honda-Cub layout) — the tail ends
  // before the wheel so the painted fender over the tyre stays visible from
  // behind instead of the body slab hiding it.
  const rear = shell([
    [-0.42, 0.30],
    [-0.46, 0.52, -0.40, 0.66],   // rounded tail
    [-0.20, 0.84, 0.00, 0.80],    // cowl crest
    [-0.04, 0.66, 0.04, 0.52],    // down to the seat lip
    [0.10, 0.40],                 // under-seat dip
    [0.06, 0.24],
    [-0.36, 0.24],
  ], 0.24, paintDark);
  group.add(rear);

  // Rear fender: painted arc hugging the tyre, exposed behind the body —
  // and WIDER than the body so it reads as a flared mudguard from directly
  // behind instead of vanishing behind the body's silhouette.
  const fender = (() => {
    const cx = -0.68, cy = WHEEL_R, rOut = WHEEL_R + 0.12, rIn = WHEEL_R + 0.03;
    const s = new THREE.Shape();
    s.absarc(cx, cy, rOut, -0.35, Math.PI + 0.35, false);
    s.absarc(cx, cy, rIn, Math.PI + 0.35, -0.35, true);
    s.closePath();
    return extrudeSide(s, 0.30, paint);
  })();
  group.add(fender);
  // Taillight lives ON the fender lip (was a floating red rectangle on the box)
  const tailMat = mat(0x5a1010, 0xff2a2a, 0.55);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.06, 0.04), tailMat);
  tail.position.set(0, 0.66, -1.00);
  tail.rotation.x = -2.35;
  group.add(tail);
  // White number plate below the taillight — a street-legal bike cue that
  // breaks up the painted mass behind the wheel
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.02), mat(0xf2f0e8));
  plate.position.set(0, 0.52, -1.02);
  plate.rotation.x = -0.3;
  group.add(plate);
  // Chrome grab rail behind the saddle — reads "motorcycle" from behind
  const rail = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.016, 8, 16, Math.PI), chrome);
  rail.position.set(0, 0.88, -0.52);
  rail.rotation.x = Math.PI / 2 - 0.35;
  group.add(rail);

  // Floorboard: flat pressed deck joining body and leg shield (darker tone
  // so shield / body / board read as three panels, not one mass).
  const floor = shell([
    [0.02, 0.24],
    [0.72, 0.30, 0.86, 0.52],     // kicks up into the shield
    [0.44, 0.38],
    [0.06, 0.38],
  ], 0.40, paintDark);
  group.add(floor);

  // Front leg shield: S-curve slab sweeping up to the handlebar base.
  const shield = shell([
    [0.62, 0.50],
    [0.86, 0.72, 0.90, 0.98],     // belly out, then up
    [0.86, 1.26, 0.72, 1.32],     // rounded top
    [0.60, 1.24],
    [0.52, 0.98, 0.56, 0.72],     // inner curve
  ], 0.30, paint);
  group.add(shield);

  // Handlebar cape: swept panel bridging shield top -> steering column so
  // the bar doesn't hover disconnected when seen from behind/above.
  const cape = shell([
    [0.50, 1.24],
    [0.72, 1.30, 0.74, 1.38],
    [0.66, 1.46, 0.56, 1.48],
    [0.30, 1.42, 0.22, 1.34],
    [0.24, 1.20],
    [0.42, 1.14],
  ], 0.22, paintDark);
  cape.position.set(0, 0, 0.06);
  group.add(cape);

  // Seat: proper scooter saddle — dished flat top, rounded nose and tail —
  // not a scaled capsule (which read as a pool noodle).
  const seat = shell([
    [-0.30, 0.90],
    [-0.22, 0.97, -0.10, 0.99],   // tail rises a touch
    [0.10, 0.96],
    [0.20, 0.88, 0.16, 0.82],     // nose rolls under
    [-0.10, 0.80],
    [-0.24, 0.82],
  ], 0.30, trimMat());
  seat.position.set(0, 0.05, -0.36);
  group.add(seat);

  // Steering column, bar, grips, mirrors, round headlamp in a painted cowl.
  const steerCol = new THREE.Group();
  steerCol.position.set(0, 0.95, 0.70);
  group.add(steerCol);
  const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.34, 10), chrome);
  colMesh.rotation.x = 0.5;
  colMesh.position.y = 0.08;
  steerCol.add(colMesh);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.82, 8), chrome);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 0.26;
  steerCol.add(bar);
  for (const sx of [-0.40, 0.40]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.13, 8), trimMat());
    grip.rotation.z = Math.PI / 2;
    grip.position.set(sx, 0.26, 0);
    steerCol.add(grip);
    // Mirrors on stalks — the clearest "motorbike, not toy" cue from behind.
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.16, 6), chrome);
    stalk.position.set(sx * 1.05, 0.42, -0.02);
    stalk.rotation.z = sx > 0 ? -0.35 : 0.35;
    steerCol.add(stalk);
    const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), dark);
    mirror.scale.set(1.35, 0.8, 0.45);
    mirror.position.set(sx * 1.18, 0.5, -0.03);
    steerCol.add(mirror);
  }
  const lampRing = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.12, 14), paint);
  lampRing.rotation.x = Math.PI / 2 - 0.35;
  lampRing.position.set(0, 0.14, 0.26);
  steerCol.add(lampRing);
  const headMat = mat(0x2e3236, 0xffc94d, 0.2);
  const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), headMat);
  headlight.scale.set(1, 1, 0.55);
  headlight.position.set(0, 0.14, 0.30);
  steerCol.add(headlight);

  // Delivery box on a rack over the fender — single pressed case with a
  // moulded lid seam (the old separate black slab read as glued-on), branded
  // back panel. Top sits below the rider's shoulders so the rider reads first.
  const delBox = shell([
    [-0.20, -0.21],
    [0.06, -0.23, 0.20, -0.12],   // rounded bottom-right corner
    [0.22, 0.10, 0.20, 0.21],     // rounded top-right corner
    [-0.06, 0.23, -0.20, 0.13],   // rounded top-left corner
    [-0.22, -0.08],
  ], 0.44, mat(0xf2ead8));
  delBox.position.set(0, 1.05, -0.62);
  delBox.rotation.x = -0.04;
  group.add(delBox);
  const lidSeam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.42), mat(0xd8cfb9));
  lidSeam.position.set(0, 1.24, -0.62);
  group.add(lidSeam);
  // Brand plate on the back of the case
  const brand = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.16), new THREE.MeshBasicMaterial({ map: makeBrandTexture() }));
  brand.position.set(0, 1.06, -0.875);
  brand.rotation.y = Math.PI;
  group.add(brand);
  // Rack tubes: body tail -> box underside
  for (const sx of [-0.14, 0.14]) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.44, 6), chrome);
    tube.rotation.x = 0.8;
    tube.position.set(sx, 0.74, -0.52);
    group.add(tube);
  }
  // Exhaust canister tucked along the fender's right side
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.44, 10), mat(0x9aa0a8));
  exhaust.rotation.x = Math.PI / 2 - 0.10;
  exhaust.position.set(0.10, 0.30, -0.50);
  group.add(exhaust);

  // Wheels (real Kenney wheels) — front one steers.
  const wheels = [];
  const wheelFront = new THREE.Group();
  wheelFront.position.set(0, WHEEL_R, 0.78);
  const wf = kenneyWheel();
  if (wf) wheelFront.add(wf);
  group.add(wheelFront);
  wheels.push(wheelFront);
  const wheelRear = new THREE.Group();
  wheelRear.position.set(0, WHEEL_R, -0.68);
  const wr = kenneyWheel('wheel-dark');
  if (wr) wheelRear.add(wr);
  group.add(wheelRear);
  wheels.push(wheelRear);

  group.userData.paint = paint;
  const riderParts = addRider(group);
  riderParts.rider.traverse((o) => { o.userData.keep = true; });
  steerCol.traverse((o) => { o.userData.keep = true; }); // handlebar steers
  mergeVehicleBody(group);
  // headlight must be the MATERIAL: the day/night loop drives
  // v.headlight.emissiveIntensity — passing the mesh left scooters glowing
  // amber at noon (the write landed on the Mesh, not the material).
  return { group, wheels, steer: [wheelFront], driver: riderParts.rider, headlight: headMat, tailMat, rider: riderParts };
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

const CAR_MODELS = ['sedan', 'sedan-sports', 'hatchback-sports', 'suv', 'suv-luxury'];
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
      if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') geo.deleteAttribute(attr);
    }
    const key = mats[0].uuid;
    if (!buckets.has(key)) buckets.set(key, { geos: [], mat: mats[0] });
    buckets.get(key).geos.push(geo);
    doomed.push(o);
  });
  if (doomed.length < 2) return;
  let merged = null;
  try {
    merged = new Map();
    for (const [key, b] of buckets) {
      merged.set(key, BufferGeometryUtils.mergeGeometries(b.geos, false));
    }
  } catch (e) {
    return; // attribute mismatch — leave the originals in place
  }
  for (const o of doomed) o.parent.remove(o);
  for (const [key, geo] of merged) {
    const mesh = new THREE.Mesh(geo, buckets.get(key).mat);
    mesh.name = 'merged-body';
    mesh.castShadow = true;
    g.add(mesh);
  }
}

// Hide the skinned driver beyond this distance — a cabin detail nobody can
// see across the street, but one that costs a skinned draw + skinning CPU.
const DRIVER_FADE = 55 * 55;

export function buildCarModel() {
  const name = CAR_MODELS[Math.floor(Math.random() * CAR_MODELS.length)];
  const paint = CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
  const built = Assets.cloneCar(name, 4.4, paint);
  const g = built.scene;
  const { wheels, steer } = collectWheels(g);
  const lights = addVehicleLights(g);
  const driver = addDriver(g);
  driver.traverse((o) => { o.userData.keep = true; });
  mergeVehicleBody(g);
  g.userData.paint = built.body && built.body.material ? built.body.material : mat(0x888888);
  return { group: g, wheels, steer, driver, tailMat: lights.tailMat, headlight: lights.headMat };
}

export function buildMicroModel() {
  const name = MICRO_MODELS[Math.floor(Math.random() * MICRO_MODELS.length)];
  // Ambulances stay white, garbage trucks olive; rest joins the dusty fleet.
  const paint = name === 'ambulance' ? 0xe8e6e0
    : name === 'garbage-truck' ? 0x516b5e
    : CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
  const built = Assets.cloneCar(name, 5.8, paint);
  const g = built.scene;
  const { wheels, steer } = collectWheels(g);
  const lights = addVehicleLights(g);
  const driver = addDriver(g, 0.55);
  driver.traverse((o) => { o.userData.keep = true; });
  mergeVehicleBody(g);
  g.userData.paint = built.body && built.body.material ? built.body.material : mat(0x888888);
  return { group: g, wheels, steer, driver, tailMat: lights.tailMat, headlight: lights.headMat };
}

// Auto-rickshaw: curved cab shell, canopy, three real wheels.
export function buildTempoModel() {
  const g = new THREE.Group();
  const c = TEMPO_COLORS[Math.floor(Math.random() * TEMPO_COLORS.length)];
  const paint = mat(c);
  const dark = mat(0x2a2a35);

  // Side profile of the cab: nose at +Z, cabin behind
  const profile = new THREE.Shape();
  profile.moveTo(-1.35, 0.3);
  profile.quadraticCurveTo(-1.45, 0.9, -1.2, 1.0);   // rear
  profile.quadraticCurveTo(-0.5, 1.12, 0.3, 1.1);    // roof
  profile.quadraticCurveTo(0.9, 1.05, 1.15, 0.75);   // windshield slope
  profile.quadraticCurveTo(1.45, 0.5, 1.5, 0.42);    // nose
  profile.quadraticCurveTo(1.55, 0.3, 1.4, 0.28);
  profile.quadraticCurveTo(0.5, 0.2, -0.8, 0.22);    // floor
  profile.quadraticCurveTo(-1.2, 0.22, -1.35, 0.3);
  const shell = new THREE.Mesh(new THREE.ExtrudeGeometry(profile, { depth: 1.15, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3 }), paint);
  shell.rotation.y = Math.PI / 2;
  shell.position.set(-0.575, 0.05, 0);
  g.add(shell);

  // Windshield + side windows (dark inset panels)
  const winMat = mat(0x35404f, 0x11161d, 0.1);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.45, 0.06), winMat);
  windshield.position.set(0, 0.95, 0.98);
  windshield.rotation.x = -0.35;
  g.add(windshield);
  for (const sx of [-0.48, 0.48]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.38, 0.9), winMat);
    side.position.set(sx, 0.95, 0.15);
    g.add(side);
  }

  // Front bumper
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.22), dark);
  frontBumper.position.set(0, 0.32, 1.58);
  g.add(frontBumper);

  // Wheels: one front, two rear (Kenney)
  const wheels = [];
  const wheelFront = new THREE.Group();
  wheelFront.position.set(0, WHEEL_R, 1.52);
  const wf = kenneyWheel();
  if (wf) wheelFront.add(wf);
  g.add(wheelFront);
  wheels.push(wheelFront);
  for (const sx of [-0.72, 0.72]) {
    const wheelRear = new THREE.Group();
    wheelRear.position.set(sx, WHEEL_R, -0.95);
    const wr = kenneyWheel('wheel-dark');
    if (wr) wheelRear.add(wr);
    g.add(wheelRear);
    wheels.push(wheelRear);
  }

  const tempoDriver = addDriver(g, 0.35, 0.75);
  tempoDriver.traverse((o) => { o.userData.keep = true; });
  const tailMat = mat(0x5a1010, 0xff2a2a, 0.15);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.06), tailMat);
  tail.position.set(0, 0.85, -1.48);
  g.add(tail);

  const headMat = mat(0x2e3236, 0xffc94d, 0.2);
  const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), headMat);
  headlight.scale.set(1, 1, 0.55);
  headlight.position.set(0, 0.62, 1.52);
  g.add(headlight);

  mergeVehicleBody(g);
  g.userData.paint = paint;
  // headlight = the material (see scooter note above) — the mesh variant
  // left tempos glowing amber at noon.
  return { group: g, wheels, steer: [wheelFront], driver: tempoDriver, headlight: headMat, tailMat };
}

export function buildPoliceModel() {
  const built = Assets.cloneCar('police', 4.5);
  const g = built.scene;
  const { wheels, steer } = collectWheels(g);
  const lights = addVehicleLights(g);
  // Light bar (red + blue halves) — flashed by the police AI when pursuing
  const box = new THREE.Box3().setFromObject(g);
  const s = g.scale.x || 1;
  const min = box.min.clone().divideScalar(s);
  const size = box.getSize(new THREE.Vector3()).divideScalar(s);
  const barY = min.y + size.y + 0.09;
  const barR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.3), mat(0xff3333, 0xff3333, 0.2));
  barR.position.set(-0.3, barY, min.z + size.z * 0.45);
  const barB = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.3), mat(0x3366ff, 0x3366ff, 0.2));
  barB.position.set(0.3, barY, min.z + size.z * 0.45);
  g.add(barR, barB);
  const driver = addDriver(g);
  driver.traverse((o) => { o.userData.keep = true; });
  barR.userData.keep = true;
  barB.userData.keep = true;
  mergeVehicleBody(g);
  g.userData.paint = built.body && built.body.material ? built.body.material : mat(0xf2f2f2);
  return { group: g, wheels, steer, driver, lightbar: [barR, barB], tailMat: lights.tailMat, headlight: lights.headMat };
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
  const steer = THREE.MathUtils.clamp(diff * 2.2, -1, 1);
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
  relocateNear(near) {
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

  updateAI(dt, playerPos, vehicles, lights) {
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
    if (this._atIntersection()) this._turnOrStraight();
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
  takeDamage(n) {
    if (this.wrecked) return false;
    this.health = Math.max(0, this.health - n);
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
    // Charcoal the husk (materials are per-vehicle instances)
    const husk = new THREE.MeshToonMaterial({ color: 0x18181c });
    this.mesh.traverse((o) => { if (o.isMesh) o.material = husk; });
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
    });
    const geo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, material.clone());
      m.visible = false;
      scene.add(m);
      this.parts.push({ mesh: m, life: 0, maxLife: 0 });
    }
  }
  emit(pos, vel = null) {
    const p = this.parts[this.cursor];
    this.cursor = (this.cursor + 1) % this.parts.length;
    p.mesh.visible = true;
    p.mesh.position.copy(pos);
    p.mesh.position.y += 0.15;
    p.mesh.rotation.z = Math.random() * Math.PI;
    p.mesh.scale.setScalar(0.5);
    p.mesh.material.opacity = 0.8;
    p.life = 0;
    p.maxLife = 0.5 + Math.random() * 0.4;
    p.drift = vel ? vel.clone().multiplyScalar(0.2) : new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.8, (Math.random() - 0.5) * 0.6);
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
  constructor(scene, { count = 22, parked = 12, lights = null, smoke = null } = {}) {
    this.scene = scene;
    this.vehicles = [];
    this.lights = lights;
    this.smoke = smoke;
    this.playerVehicle = null;
    this.onDestroy = null; // set by main.js

    const kinds = ['car', 'car', 'car', 'tempo', 'scooter', 'micro'];
    for (let i = 0; i < count; i++) {
      this.add(new Vehicle(kinds[i % kinds.length], 'ai'));
    }
    this._spawnParked(parked);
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
    const span = roads[roads.length - 1] - roads[0];
    const kinds = ['scooter', 'car', 'tempo', 'micro', 'scooter', 'car', 'tempo'];
    let ki = 0;
    const spawnOne = (vertical, line, along, side) => {
      const v = new Vehicle(kinds[ki++ % kinds.length], 'parked');
      // Kerbside on the asphalt edge, Kathmandu-style: traffic squeezes past
      const off = line + side * (ROAD_HALF - 1.3);
      if (vertical) v.parkAt(new THREE.Vector3(off, 0, along), side * (Math.random() < 0.5 ? 0 : Math.PI));
      else v.parkAt(new THREE.Vector3(along, 0, off), side > 0 ? Math.PI / 2 : -Math.PI / 2);
      this.add(v);
    };
    // Guaranteed kerbside rows on the two Thamel streets through the centre
    const centre = roads[Math.floor(roads.length / 2)];
    for (const [vertical, line] of [[true, centre], [false, centre]]) {
      for (const side of [-1, 1]) {
        for (let a = -34; a <= 34; a += 9.5) {
          if (Math.abs(a) < 5) continue; // keep the junction clear
          if (Math.random() < 0.3) continue;
          spawnOne(vertical, line, a + (Math.random() - 0.5) * 3, side);
        }
      }
    }
    for (let i = 0; i < n; i++) {
      const vertical = Math.random() < 0.5;
      const line = roads[1 + Math.floor(Math.random() * (roads.length - 2))];
      // Cluster along the road, denser in the centre (Thamel)
      const along = Math.random() < 0.55
        ? centre + 23 + (Math.random() - 0.5) * 90
        : roads[0] + Math.random() * span;
      spawnOne(vertical, line, along, Math.random() < 0.5 ? -1 : 1);
    }
  }

  update(dt, playerPos) {
    // Player-driven vehicles are updated by main.js (which owns input);
    // the system only drives the AI traffic. Distant AI recycles near the
    // player so streets stay busy anywhere in the city.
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
        v.relocateNear(playerPos);
        continue;
      }
      v.updateAI(dt, playerPos, this.vehicles, this.lights);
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

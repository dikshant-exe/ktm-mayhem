import * as THREE from 'three';
import { roads, SPACING, GRID_N, ROAD_HALF } from './city.js';

// Unified vehicle system: every vehicle (scooter, hatchback, microbus, tempo,
// police cruiser) is the same class in one of three modes:
//   'ai'     — lane-driving traffic
//   'player' — driven by the player
//   'parked' — sitting still, free to be entered (jacked)
// All names, designs and liveries are original.

export const LANE = 2.6;

const CAR_COLORS = [0xe63946, 0x457b9d, 0xf1c40f, 0x2a9d8f, 0xe76f51, 0x8338ec, 0xffffff, 0x588157];
const TEMPO_COLORS = [0x0f4c81, 0x9c6644, 0x606c38];
const SCOOTER_COLORS = [0xff6b35, 0x2a9d8f, 0x9d4edd, 0xe9c46a, 0x457b9d];

function mat(color, emissive = 0, emissiveIntensity = 0) {
  return new THREE.MeshToonMaterial({ color, emissive, emissiveIntensity });
}

// Pair of rear lights sharing one material — emissive intensity is driven
// per-frame (running lights at night, bright when braking, dead when wrecked).
function addTailLights(g, x, y, z, w = 0.26, h = 0.14) {
  const tailMat = mat(0x5a1010, 0xff2a2a, 0.15);
  for (const sx of [-x, x]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.09), tailMat);
    t.position.set(sx, y, z);
    g.add(t);
  }
  return tailMat;
}

// Small cartoon human figure used for riders/drivers/pedestrians.
// Arms hang from shoulder pivots, legs from hip pivots, so rotation.x on
// the pivot swings the limb naturally. Total height ≈ 1.35 × scale.
export function buildFigure({ shirt = 0x4dabf7, pants = 0x2a2a35, skin = 0xd99a6c, helmet = null, scale = 1 } = {}) {
  const g = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.42, 4, 8), mat(shirt));
  torso.position.y = 0.62;
  g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), mat(skin));
  head.position.set(0, 1.28, 0.06);
  g.add(head);
  if (helmet !== null) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), mat(helmet));
    h.position.set(0, 1.31, 0.06);
    g.add(h);
  }
  const arms = [];
  for (const sx of [-0.33, 0.33]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 1.0, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.4, 4, 6), mat(shirt));
    arm.position.y = -0.28;
    pivot.add(arm);
    g.add(pivot);
    arms.push(pivot);
  }
  const legs = [];
  for (const sx of [-0.15, 0.15]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 0.5, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.4, 4, 6), mat(pants));
    leg.position.y = -0.26;
    pivot.add(leg);
    g.add(pivot);
    legs.push(pivot);
  }
  g.scale.setScalar(scale);
  return { group: g, torso, head, arms, legs, torsoBaseY: 0.62 };
}

// ---------- Vehicle models ----------

function buildScooterModel() {
  const group = new THREE.Group();
  const paint = mat(SCOOTER_COLORS[Math.floor(Math.random() * SCOOTER_COLORS.length)]);
  const dark = mat(0x2a2a35);
  const chrome = mat(0xcfd6e0);
  const seatMat = mat(0x3a2a20);

  const add = (geo, material, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    group.add(m);
    return m;
  };

  add(new THREE.BoxGeometry(0.5, 0.35, 1.5), paint, 0, 0.55, 0);
  add(new THREE.BoxGeometry(0.55, 0.25, 0.7), paint, 0, 0.78, 0.55);
  add(new THREE.BoxGeometry(0.55, 0.4, 0.6), paint, 0, 0.85, -0.45);
  add(new THREE.BoxGeometry(0.5, 0.14, 0.85), seatMat, 0, 1.08, -0.35);
  add(new THREE.BoxGeometry(0.7, 0.6, 0.6), mat(0xffd94d), 0, 1.35, -0.55); // delivery box
  add(new THREE.BoxGeometry(0.72, 0.12, 0.62), dark, 0, 1.62, -0.55);
  group.userData.paint = paint;

  const headlight = add(
    new THREE.SphereGeometry(0.16, 10, 8),
    mat(0xfff3b0, 0xffc94d, 0.4), 0, 0.95, 0.98
  );
  headlight.scale.set(1, 1, 0.5);

  const steerCol = new THREE.Group();
  steerCol.position.set(0, 0.9, 0.6);
  group.add(steerCol);
  const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8), chrome);
  colMesh.rotation.x = 0.5;
  steerCol.add(colMesh);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 0.07), dark);
  bar.position.y = 0.28;
  steerCol.add(bar);
  for (const sx of [-0.42, 0.42]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 8), seatMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(sx, 0.28, 0);
    steerCol.add(grip);
  }

  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.16, 14);
  const wheels = [];
  const wheelFront = new THREE.Group();
  wheelFront.position.set(0, 0.32, 0.85);
  const wf = new THREE.Mesh(wheelGeo, dark);
  wf.rotation.z = Math.PI / 2;
  wheelFront.add(wf);
  const hubF = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.18, 10), chrome);
  hubF.rotation.z = Math.PI / 2;
  wheelFront.add(hubF);
  group.add(wheelFront);
  wheels.push(wf);

  const wheelRear = new THREE.Group();
  wheelRear.position.set(0, 0.32, -0.75);
  const wr = new THREE.Mesh(wheelGeo, dark);
  wr.rotation.z = Math.PI / 2;
  wheelRear.add(wr);
  const hubR = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.18, 10), chrome);
  hubR.rotation.z = Math.PI / 2;
  wheelRear.add(hubR);
  group.add(wheelRear);
  wheels.push(wr);

  const tailMat = addTailLights(group, 0.2, 0.6, -0.85, 0.18, 0.1);
  return { group, wheels, steer: wheelFront, headlight, tailMat };
}

function buildCarModel() {
  const g = new THREE.Group();
  const c = CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.7, 3.4), mat(c));
  body.position.y = 0.75;
  g.add(body);
  g.userData.paint = body.material;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 1.6), mat(0x35404f));
  cabin.position.set(0, 1.35, -0.2);
  g.add(cabin);
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10);
  const wm = mat(0x222229);
  const wheels = [];
  for (const [x, z] of [[-0.85, 1.1], [0.85, 1.1], [-0.85, -1.1], [0.85, -1.1]]) {
    const w = new THREE.Mesh(wheelGeo, wm);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.32, z);
    g.add(w);
    wheels.push(w);
  }
  const tailMat = addTailLights(g, 0.62, 0.8, -1.72);
  return { group: g, wheels, tailMat };
}

function buildMicroModel() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 6.5), mat(0x2f6f3e));
  body.position.y = 1.35;
  g.add(body);
  g.userData.paint = body.material;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.4, 6.5), mat(0xf1faee));
  stripe.position.y = 1.7;
  g.add(stripe);
  const win = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.6, 5.6), mat(0x35404f));
  win.position.y = 2.0;
  g.add(win);
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10);
  const wm = mat(0x222229);
  const wheels = [];
  for (const [x, z] of [[-1.05, 2.2], [1.05, 2.2], [-1.05, -2.2], [1.05, -2.2]]) {
    const w = new THREE.Mesh(wheelGeo, wm);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.42, z);
    g.add(w);
    wheels.push(w);
  }
  const tailMat = addTailLights(g, 0.92, 1.1, -3.28);
  return { group: g, wheels, tailMat };
}

function buildTempoModel() {
  const g = new THREE.Group();
  const c = TEMPO_COLORS[Math.floor(Math.random() * TEMPO_COLORS.length)];
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 2.6), mat(c));
  body.position.y = 1.0;
  g.add(body);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.8, 0.7), mat(c));
  nose.position.set(0, 0.7, 1.6);
  g.add(nose);
  g.userData.paint = body.material;
  const win = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.5, 1.4), mat(0x35404f));
  win.position.set(0, 1.45, 0.3);
  g.add(win);
  const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 10);
  const wm = mat(0x222229);
  const wheels = [];
  for (const [x, z] of [[-0.75, 1.3], [0.75, 1.3], [-0.75, -1.0], [0.75, -1.0]]) {
    const w = new THREE.Mesh(wheelGeo, wm);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.3, z);
    g.add(w);
    wheels.push(w);
  }
  const tailMat = addTailLights(g, 0.55, 1.0, -1.32);
  return { group: g, wheels, tailMat };
}

function buildPoliceModel() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 3.5), mat(0xf2f2f2));
  body.position.y = 0.75;
  g.add(body);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.28, 3.52), mat(0x1d4ed8));
  stripe.position.y = 0.62;
  g.add(stripe);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 1.7), mat(0x35404f));
  cabin.position.set(0, 1.35, -0.2);
  g.add(cabin);
  // Light bar (red + blue halves) — flashed by the police AI when pursuing
  const barR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.3), mat(0xff3333, 0xff3333, 0.2));
  barR.position.set(-0.3, 1.72, -0.2);
  const barB = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.3), mat(0x3366ff, 0x3366ff, 0.2));
  barB.position.set(0.3, 1.72, -0.2);
  g.add(barR, barB);
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10);
  const wm = mat(0x222229);
  const wheels = [];
  for (const [x, z] of [[-0.88, 1.15], [0.88, 1.15], [-0.88, -1.15], [0.88, -1.15]]) {
    const w = new THREE.Mesh(wheelGeo, wm);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.32, z);
    g.add(w);
    wheels.push(w);
  }
  const tailMat = addTailLights(g, 0.66, 0.8, -1.77);
  return { group: g, wheels, lightbar: [barR, barB], tailMat };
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
    radius: 0.9, camBack: 9.5, camUp: 5.2, cruise: 7, lean: 1, twoWheeler: true,
    build: buildScooterModel,
  },
  car: {
    label: 'Hatchback', accel: 11, maxSpeed: 30, revMax: -7, steer: 1.7,
    radius: 1.6, camBack: 11, camUp: 6, cruise: 9, lean: 0.3, twoWheeler: false,
    build: buildCarModel,
  },
  micro: {
    label: 'Microbus', accel: 8, maxSpeed: 24, revMax: -6, steer: 1.3,
    radius: 2.6, camBack: 13.5, camUp: 7, cruise: 6.5, lean: 0.2, twoWheeler: false,
    build: buildMicroModel,
  },
  tempo: {
    label: 'Tempo', accel: 10, maxSpeed: 22, revMax: -6, steer: 1.9,
    radius: 1.5, camBack: 10, camUp: 6, cruise: 8, lean: 0.5, twoWheeler: false,
    build: buildTempoModel,
  },
  police: {
    label: 'Police Cruiser', accel: 13, maxSpeed: 32, revMax: -8, steer: 1.9,
    radius: 1.7, camBack: 11.5, camUp: 6, cruise: 9.5, lean: 0.35, twoWheeler: false,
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
    if (this.steer) this.steer.rotation.y = THREE.MathUtils.lerp(this.steer.rotation.y, -input.steer * 0.45, 1 - Math.pow(0.01, dt));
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
    this.vehicles.push(v);
    return v;
  }

  _spawnParked(n) {
    const span = roads[roads.length - 1] - roads[0];
    const kinds = ['scooter', 'car', 'tempo', 'micro', 'scooter'];
    for (let i = 0; i < n; i++) {
      const v = new Vehicle(kinds[i % kinds.length], 'parked');
      const vertical = Math.random() < 0.5;
      const line = roads[1 + Math.floor(Math.random() * (roads.length - 2))];
      const along = roads[0] + Math.random() * span;
      const side = Math.random() < 0.5 ? -1 : 1;
      // Just off the road edge so traffic lanes stay clear
      const off = line + side * (ROAD_HALF + 1.6);
      if (vertical) v.parkAt(new THREE.Vector3(off, 0, along), side * (Math.random() < 0.5 ? 0 : Math.PI));
      else v.parkAt(new THREE.Vector3(along, 0, off), side > 0 ? Math.PI / 2 : -Math.PI / 2);
      this.add(v);
    }
  }

  update(dt, playerPos) {
    // Player-driven vehicles are updated by main.js (which owns input);
    // the system only drives the AI traffic. Distant AI recycles near the
    // player so streets stay busy anywhere in the city.
    for (const v of this.vehicles) {
      if (v.mode !== 'ai') continue;
      const dx = v.pos.x - playerPos.x, dz = v.pos.z - playerPos.z;
      if (dx * dx + dz * dz > 165 * 165) {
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

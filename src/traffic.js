import * as THREE from 'three';
import { roads, SPACING, GRID_N, ROAD_HALF } from './city.js';

const LANE = 2.6;

const CAR_COLORS = [0xe63946, 0x457b9d, 0xf1c40f, 0x2a9d8f, 0xe76f51, 0x8338ec, 0xffffff, 0x588157];
const BUS_COLOR = 0x2f6f3e;
const TEMPO_COLORS = [0x0f4c81, 0x9c6644, 0x606c38];

function mat(color) { return new THREE.MeshToonMaterial({ color }); }

function buildCar() {
  const g = new THREE.Group();
  const c = CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.7, 3.4), mat(c));
  body.position.y = 0.75;
  g.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 1.6), mat(0x35404f));
  cabin.position.set(0, 1.35, -0.2);
  g.add(cabin);
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10);
  const wm = mat(0x222229);
  for (const [x, z] of [[-0.85, 1.1], [0.85, 1.1], [-0.85, -1.1], [0.85, -1.1]]) {
    const w = new THREE.Mesh(wheelGeo, wm);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.32, z);
    g.add(w);
  }
  g.userData.radius = 1.6;
  g.userData.wheels = g.children.filter(m => m.geometry === wheelGeo);
  return g;
}

function buildBus() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 6.5), mat(BUS_COLOR));
  body.position.y = 1.35;
  g.add(body);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.4, 6.5), mat(0xf1faee));
  stripe.position.y = 1.7;
  g.add(stripe);
  const win = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.6, 5.6), mat(0x35404f));
  win.position.y = 2.0;
  g.add(win);
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10);
  const wm = mat(0x222229);
  for (const [x, z] of [[-1.05, 2.2], [1.05, 2.2], [-1.05, -2.2], [1.05, -2.2]]) {
    const w = new THREE.Mesh(wheelGeo, wm);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.42, z);
    g.add(w);
  }
  g.userData.radius = 2.6;
  g.userData.wheels = g.children.filter(m => m.geometry === wheelGeo);
  return g;
}

function buildTempo() {
  const g = new THREE.Group();
  const c = TEMPO_COLORS[Math.floor(Math.random() * TEMPO_COLORS.length)];
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 2.6), mat(c));
  body.position.y = 1.0;
  g.add(body);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.8, 0.7), mat(c));
  nose.position.set(0, 0.7, 1.6);
  g.add(nose);
  const win = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.5, 1.4), mat(0x35404f));
  win.position.set(0, 1.45, 0.3);
  g.add(win);
  const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 10);
  const wm = mat(0x222229);
  for (const [x, z] of [[-0.75, 1.3], [0.75, 1.3], [-0.75, -1.0], [0.75, -1.0]]) {
    const w = new THREE.Mesh(wheelGeo, wm);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.3, z);
    g.add(w);
  }
  g.userData.radius = 1.5;
  g.userData.wheels = g.children.filter(m => m.geometry === wheelGeo);
  return g;
}

// One AI vehicle.
export class Vehicle {
  constructor(kind, lights = null) {
    this.kind = kind;
    this.lights = lights;
    this.mesh = kind === 'bus' ? buildBus() : kind === 'tempo' ? buildTempo() : buildCar();
    this.maxSpeed = kind === 'bus' ? 6 : kind === 'tempo' ? 8 : 9 + Math.random() * 3;
    this.speed = this.maxSpeed;
    this.stopTimer = 0;
    // axis: 'x' | 'z' (movement axis); fixed = other coordinate; dir ±1
    this.axis = 'z';
    this.dir = 1;
    this.fixed = 0;
    this.pos = 0;
    this.next = 0;
    this._respawn(true);
  }

  _respawn(first = false) {
    this.axis = Math.random() < 0.5 ? 'x' : 'z';
    this.dir = Math.random() < 0.5 ? 1 : -1;
    const line = roads[Math.floor(Math.random() * roads.length)];
    this.fixed = line + LANE * this.dir * (this.axis === 'z' ? -1 : 1);
    this.pos = roads[0] + Math.random() * (roads[roads.length - 1] - roads[0]);
    this._pickNext(true);
    if (first) this.speed = this.maxSpeed * 0.6;
  }

  // Force the vehicle onto a specific road line, position, direction.
  placeOn(axis, dir, line, pos) {
    this.axis = axis;
    this.dir = dir;
    this.fixed = line + LANE * dir * (axis === 'z' ? -1 : 1);
    this.pos = pos;
    this._pickNext();
  }

  _pickNext(inclusive = false) {
    // Next intersection line coordinate along the movement axis
    let target;
    if (this.dir > 0) {
      for (const r of roads) {
        if (inclusive ? r >= this.pos : r > this.pos) { target = r; break; }
      }
    } else {
      for (let i = roads.length - 1; i >= 0; i--) {
        const r = roads[i];
        if (inclusive ? r <= this.pos : r < this.pos) { target = r; break; }
      }
    }
    if (target === undefined) {
      // Headed out of town — turn around at the boundary
      this.next = this.dir > 0 ? roads[roads.length - 1] : roads[0];
      this._forceTurn = true;
    } else {
      this.next = target;
      this._forceTurn = false;
    }
  }

  _atIntersection() {
    return (this.dir > 0 && this.pos >= this.next) || (this.dir < 0 && this.pos <= this.next);
  }

  _turnOrStraight() {
    const nearBoundary = Math.abs(this.next) >= GRID_N * SPACING - 1;
    const mustTurn = this._forceTurn || (nearBoundary && Math.random() < 0.7);
    if (!mustTurn && Math.random() < 0.65) {
      this.next = this.dir > 0 ? this.next + SPACING : this.next - SPACING;
      if (Math.abs(this.next) > GRID_N * SPACING) this._pickNext();
      return;
    }
    // Swap axis at this intersection
    const crossLine = this.next;          // road line being crossed (movement-axis coord)
    const oldRoadLine = this.fixed - LANE * this.dir * (this.axis === 'z' ? -1 : 1);
    this.axis = this.axis === 'z' ? 'x' : 'z';
    this.dir = Math.random() < 0.5 ? 1 : -1;
    this.fixed = crossLine + LANE * this.dir * (this.axis === 'z' ? -1 : 1);
    this.pos = oldRoadLine;
    this._pickNext();
  }

  update(dt, playerPos, vehicles) {
    if (this.stopTimer > 0) {
      this.stopTimer -= dt;
      this.speed = 0;
    } else {
      // Follow / avoid: brake if something ahead in our lane
      const myPos = this.getPos(_v1);
      const fwd = _v2.set(this.axis === 'z' ? 0 : this.dir, 0, this.axis === 'z' ? this.dir : 0);
      let brake = false;
      for (const o of vehicles) {
        if (o === this) continue;
        const oPos = o.getPos(_v3);
        const dx = oPos.x - myPos.x, dz = oPos.z - myPos.z;
        const ahead = dx * fwd.x + dz * fwd.z;
        const side = Math.abs(dx * fwd.z - dz * fwd.x);
        if (ahead > 0 && ahead < 7 && side < 2.2) { brake = true; break; }
      }
      if (!brake) {
        const dx = playerPos.x - myPos.x, dz = playerPos.z - myPos.z;
        const ahead = dx * fwd.x + dz * fwd.z;
        const side = Math.abs(dx * fwd.z - dz * fwd.x);
        if (ahead > 0 && ahead < 8 && side < 2.4) brake = true;
      }
      // Red light ahead: stop before the intersection (unless already inside it)
      if (!brake && this.lights && this.lights.stateFor(this.axis) !== 'green') {
        const d = (this.next - this.pos) * this.dir;
        if (d > -1.5 && d < 12) brake = true;
      }
      const target = brake ? 0 : this.maxSpeed;
      this.speed = THREE.MathUtils.lerp(this.speed, target, 1 - Math.pow(0.02, dt));
    }

    this.pos += this.dir * this.speed * dt;
    if (this._atIntersection()) this._turnOrStraight();

    // Place mesh
    const p = this.getPos(_v1);
    this.mesh.position.set(p.x, 0, p.z);
    const yaw = this.axis === 'z' ? (this.dir > 0 ? 0 : Math.PI) : (this.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    // Model faces +z; align: axis x, dir +1 means moving +x → yaw such that +z maps to +x = +PI/2
    this.mesh.rotation.y = yaw;
    for (const w of this.mesh.userData.wheels) w.rotation.x -= (this.speed / 0.32) * dt;
  }

  getPos(out) {
    if (this.axis === 'z') return out.set(this.fixed, 0, this.pos);
    return out.set(this.pos, 0, this.fixed);
  }
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();

export class Traffic {
  constructor(scene, count = 22, lights = null) {
    this.vehicles = [];
    this.lights = lights;
    for (let i = 0; i < count; i++) {
      const kind = i % 6 === 0 ? 'bus' : i % 5 === 0 ? 'tempo' : 'car';
      const v = new Vehicle(kind, lights);
      scene.add(v.mesh);
      this.vehicles.push(v);
    }
  }

  update(dt, playerPos) {
    for (const v of this.vehicles) v.update(dt, playerPos, this.vehicles);
  }

  // Returns {vehicle, normal} on player collision or null. Also knocks the vehicle.
  collidePlayer(playerPos, playerRadius) {
    for (const v of this.vehicles) {
      const p = v.getPos(_v1);
      const dx = playerPos.x - p.x;
      const dz = playerPos.z - p.z;
      const rr = v.mesh.userData.radius + playerRadius;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) {
        const d = Math.sqrt(d2) || 0.001;
        const nx = dx / d, nz = dz / d;
        playerPos.x = p.x + nx * rr;
        playerPos.z = p.z + nz * rr;
        v.stopTimer = 2.5;
        return { vehicle: v, normal: new THREE.Vector3(nx, 0, nz) };
      }
    }
    return null;
  }
}

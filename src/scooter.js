import * as THREE from 'three';

// ---------- Cartoon scooter + rider model ----------
export function buildScooter() {
  const group = new THREE.Group();

  const paint = new THREE.MeshToonMaterial({ color: 0xff6b35 });
  const dark = new THREE.MeshToonMaterial({ color: 0x2a2a35 });
  const chrome = new THREE.MeshToonMaterial({ color: 0xcfd6e0 });
  const skin = new THREE.MeshToonMaterial({ color: 0xd99a6c });
  const shirt = new THREE.MeshToonMaterial({ color: 0x4dabf7 });
  const seatMat = new THREE.MeshToonMaterial({ color: 0x3a2a20 });

  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    group.add(m);
    return m;
  };

  // Body / floorboard
  add(new THREE.BoxGeometry(0.5, 0.35, 1.5), paint, 0, 0.55, 0);
  add(new THREE.BoxGeometry(0.55, 0.25, 0.7), paint, 0, 0.78, 0.55); // front leg shield
  // Rear cowl
  add(new THREE.BoxGeometry(0.55, 0.4, 0.6), paint, 0, 0.85, -0.45);
  // Seat
  add(new THREE.BoxGeometry(0.5, 0.14, 0.85), seatMat, 0, 1.08, -0.35);
  // Delivery box on back
  add(new THREE.BoxGeometry(0.7, 0.6, 0.6), new THREE.MeshToonMaterial({ color: 0xffd94d }), 0, 1.35, -0.55);
  add(new THREE.BoxGeometry(0.72, 0.12, 0.62), dark, 0, 1.62, -0.55); // lid

  // Headlight
  const headlight = add(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshToonMaterial({ color: 0xfff3b0, emissive: 0xffc94d, emissiveIntensity: 0.4 }), 0, 0.95, 0.98);
  headlight.scale.set(1, 1, 0.5);

  // Handlebar steering column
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

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.16, 14);
  const wheelFront = new THREE.Group();
  wheelFront.position.set(0, 0.32, 0.85);
  const wf = new THREE.Mesh(wheelGeo, dark);
  wf.rotation.z = Math.PI / 2;
  wheelFront.add(wf);
  const hubF = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.18, 10), chrome);
  hubF.rotation.z = Math.PI / 2;
  wheelFront.add(hubF);
  group.add(wheelFront);

  const wheelRear = new THREE.Group();
  wheelRear.position.set(0, 0.32, -0.75);
  const wr = new THREE.Mesh(wheelGeo, dark);
  wr.rotation.z = Math.PI / 2;
  wheelRear.add(wr);
  const hubR = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.18, 10), chrome);
  hubR.rotation.z = Math.PI / 2;
  wheelRear.add(hubR);
  group.add(wheelRear);

  // Rider (simple cartoon)
  const rider = new THREE.Group();
  rider.position.set(0, 1.05, -0.3);
  group.add(rider);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.4, 4, 8), shirt);
  torso.position.y = 0.42;
  torso.rotation.x = 0.25;
  rider.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), skin);
  head.position.set(0, 0.95, 0.06);
  rider.add(head);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), new THREE.MeshToonMaterial({ color: 0xe63946 }));
  helmet.position.set(0, 0.98, 0.06);
  rider.add(helmet);
  for (const sx of [-0.24, 0.24]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.4, 4, 6), shirt);
    arm.position.set(sx, 0.55, 0.42);
    arm.rotation.x = 1.0;
    rider.add(arm);
  }
  for (const sx of [-0.18, 0.18]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.35, 4, 6), dark);
    leg.position.set(sx, 0.18, 0.1);
    leg.rotation.x = -0.9;
    rider.add(leg);
  }

  // Pillion buddy riding on the back
  const pillion = new THREE.Group();
  pillion.position.set(0, 1.0, -0.75);
  group.add(pillion);
  const pTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.35, 4, 8), new THREE.MeshToonMaterial({ color: 0x9d4edd }));
  pTorso.position.y = 0.4;
  pTorso.rotation.x = 0.35;
  pillion.add(pTorso);
  const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshToonMaterial({ color: 0xe8b48f }));
  pHead.position.set(0, 0.88, 0.02);
  pillion.add(pHead);
  const pHelmet = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), new THREE.MeshToonMaterial({ color: 0x2a9d8f }));
  pHelmet.position.set(0, 0.9, 0.02);
  pillion.add(pHelmet);
  for (const sx of [-0.2, 0.2]) {
    const pArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.25, 4, 6), new THREE.MeshToonMaterial({ color: 0x9d4edd }));
    pArm.position.set(sx, 0.62, 0.5);
    pArm.rotation.x = 1.1;
    pillion.add(pArm);
  }

  return { group, wheelFront, wheelRear, steerCol, headlight, rider, pillion };
}

// ---------- Skid smoke particles ----------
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

class SmokePool {
  constructor(scene, n = 40) {
    this.parts = [];
    this.cursor = 0;
    const mat = new THREE.MeshBasicMaterial({
      map: smokeTex, transparent: true, depthWrite: false, color: 0xdddddd,
    });
    const geo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, mat.clone());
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

// Set each frame by the game so smoke faces the camera.
export let cameraBillboard = new THREE.Quaternion();
export function setCameraBillboard(q) { cameraBillboard = q; }

// ---------- Physics + animation wrapper ----------
const ACCEL = 14;
const BRAKE = 26;
const MAX_SPEED = 26;        // m/s (~94 km/h cartoonish)
const REVERSE_MAX = -6;
const DRAG = 0.9;            // natural decel m/s^2 when coasting

export class Scooter {
  constructor(scene, pos = new THREE.Vector3(0, 0, 0)) {
    this.scene = scene;
    const built = buildScooter();
    this.model = built.group;
    this.wheelFront = built.wheelFront;
    this.wheelRear = built.wheelRear;
    this.steerCol = built.steerCol;
    this.rider = built.rider;
    this.pillion = built.pillion;
    this.headlight = built.headlight;
    scene.add(this.model);

    this.pos = pos.clone();
    this.heading = 0;              // yaw, radians. forward = (sin h, 0, cos h)
    this.vel = new THREE.Vector3(); // world-space velocity (y unused)
    this.speed = 0;
    this.drifting = false;
    this.driftTime = 0;
    this.crashTimer = 0;
    this.crashCd = 0;
    this.spinTimer = 0;            // out-of-control spin after big hits
    this.grip = 1;                 // 1 dry, less when wet — set externally
    this.smoke = new SmokePool(scene);
    this.onDriftScore = null;      // callback(meters)
    this.onCrash = null;           // callback(strength)

    this._fwd = new THREE.Vector3();
  }

  get forward() {
    return this._fwd.set(Math.sin(this.heading), 0, Math.cos(this.heading));
  }

  applyImpact(impulse, spin = 0) {
    this.vel.add(impulse);
    this.spinTimer = Math.max(this.spinTimer, spin);
    if (this.crashCd <= 0 && this.onCrash) this.onCrash(Math.min(1, impulse.length() / 8));
    this.crashCd = 0.6;
  }

  update(dt, input, bounds) {
    const fwd = this.forward;

    // --- Spin-out state (loss of control) ---
    if (this.spinTimer > 0) {
      this.spinTimer -= dt;
      this.heading += dt * 9;
    }

    // --- Longitudinal forces ---
    const forwardSpeed = this.vel.dot(fwd);
    let throttle = input.throttle;
    if (this.spinTimer > 0) throttle = 0;
    if (throttle > 0) {
      const boost = this.drifting ? 1.15 : 1;
      this.vel.addScaledVector(fwd, ACCEL * boost * dt);
    }
    if (input.brake > 0) {
      // Brake pulls velocity toward zero along forward; allows reverse
      const dec = BRAKE * dt;
      const sp = this.vel.dot(fwd);
      const delta = Math.min(Math.abs(sp), dec) * -Math.sign(sp);
      this.vel.addScaledVector(fwd, delta);
      if (sp < 0.5) this.vel.addScaledVector(fwd, -ACCEL * 0.45 * dt * input.brake);
    }
    // Drag
    const sp2 = this.vel.length();
    if (sp2 > 0) {
      const dragDec = Math.min(DRAG * dt, sp2);
      this.vel.addScaledVector(this.vel.clone().normalize(), -dragDec);
    }
    // Clamp top speed
    if (this.vel.length() > MAX_SPEED) this.vel.setLength(MAX_SPEED);
    if (this.vel.dot(fwd) < REVERSE_MAX) {
      const excess = this.vel.dot(fwd) - REVERSE_MAX;
      this.vel.addScaledVector(fwd, -excess);
    }

    // --- Steering ---
    const speedKmh = this.vel.length();
    const steerEff = Math.min(1, speedKmh / 4) * (this.drifting ? 1.35 : 1);
    const steerRate = 2.2 * steerEff;
    this.heading -= input.steer * steerRate * dt * Math.sign(forwardSpeed || 1);

    // --- Drift / grip: bleed lateral velocity ---
    const lat = this.vel.clone().addScaledVector(fwd, -this.vel.dot(fwd));
    const latMag = lat.length();
    const handbrake = input.drift && speedKmh > 6;
    const gripRate = this.spinTimer > 0 ? 1.2 : this.drifting || handbrake ? 1.6 : 5.2 * this.grip;
    this.drifting = handbrake || (latMag > 4.5 && speedKmh > 8);
    lat.multiplyScalar(Math.max(0, 1 - gripRate * dt));
    // Recompose velocity: forward part + damped lateral
    const fSpeed = this.vel.dot(fwd);
    this.vel.copy(fwd).multiplyScalar(fSpeed).add(lat);

    // Drift scoring
    if (this.drifting && speedKmh > 8) {
      this.driftTime += dt;
      if (this.onDriftScore && this.driftTime > 0.15) {
        this.onDriftScore(dt);
      }
    } else {
      this.driftTime = 0;
    }

    // Smoke while drifting / spinning
    if (this.drifting && speedKmh > 6) {
      const back = fwd.clone().multiplyScalar(-0.8).add(this.pos);
      this.smoke.emit(back, this.vel);
    }

    // --- Integrate ---
    this.pos.addScaledVector(this.vel, dt);
    this.crashCd = Math.max(0, this.crashCd - dt);
    if (bounds) {
      const hitX = Math.abs(this.pos.x) > bounds.x;
      const hitZ = Math.abs(this.pos.z) > bounds.z;
      if (hitX || hitZ) {
        if (this.crashCd <= 0 && this.onCrash) this.onCrash(0.4);
        this.crashCd = 0.6;
        this.pos.x = THREE.MathUtils.clamp(this.pos.x, -bounds.x, bounds.x);
        this.pos.z = THREE.MathUtils.clamp(this.pos.z, -bounds.z, bounds.z);
        this.vel.multiplyScalar(-0.3);
      }
    }

    this.speed = this.vel.length();

    // --- Visuals ---
    this.model.position.copy(this.pos);
    this.model.rotation.y = this.heading;
    // Lean into steering and drifts
    const lean = THREE.MathUtils.clamp(input.steer * 0.25 - latMag * 0.02, -0.5, 0.5);
    this.model.rotation.z = THREE.MathUtils.lerp(this.model.rotation.z, lean, 1 - Math.pow(0.001, dt));
    this.wheelFront.rotation.x -= (fSpeed / 0.32) * dt;
    this.wheelRear.rotation.x -= (fSpeed / 0.32) * dt;
    this.steerCol.rotation.y = THREE.MathUtils.lerp(this.steerCol.rotation.y, -input.steer * 0.45, 1 - Math.pow(0.01, dt));
    this.rider.rotation.x = THREE.MathUtils.lerp(this.rider.rotation.x, this.drifting ? 0.15 : 0, 0.1);
    // Pillion leans opposite and bobs with speed
    this.pillion.rotation.x = THREE.MathUtils.lerp(this.pillion.rotation.x, this.drifting ? -0.2 : 0, 0.1);
    this.pillion.position.y = 1.0 + Math.abs(Math.sin(this.speed * 2)) * 0.02;

    this.smoke.update(dt);
  }
}

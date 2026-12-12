import * as THREE from 'three';
import { roads, ROAD_HALF } from './city.js';

// Stunt ramps: drive up fast, catch air, land clean — score air time and
// distance. Airborne vehicles get simple ballistic physics handled by main.

const RAMP_LEN = 7;
const RAMP_W = 4;
const RAMP_H = 2.2;

export class Ramp {
  constructor(scene, x, z, angleY) {
    this.pos = new THREE.Vector3(x, 0, z);
    this.angle = angleY;         // facing (launch direction)
    const geo = new THREE.BoxGeometry(RAMP_W, 0.4, RAMP_LEN);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xc95d2c }));
    mesh.position.set(x, RAMP_H / 2, z);
    mesh.rotation.y = angleY;
    mesh.rotation.x = 0; // tilt handled via vertex trick below: use a wedge
    // Make it a wedge by rotating the box and sinking the low edge
    mesh.rotation.x = -Math.atan2(RAMP_H, RAMP_LEN);
    mesh.position.y = RAMP_H / 2 - 0.05;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    // Stripes on the approach
    const stripeGeo = new THREE.PlaneGeometry(RAMP_W * 0.8, 1.2);
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xffd94d });
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(stripeGeo, stripeMat);
      s.rotation.x = -Math.PI / 2;
      s.rotation.z = -angleY;
      const d = RAMP_LEN / 2 + 2 + i * 2.4;
      s.position.set(x + Math.sin(angleY) * d, 0.06, z + Math.cos(angleY) * d);
      scene.add(s);
    }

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

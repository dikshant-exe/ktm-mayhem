import * as THREE from 'three';
import { Vehicle, steerVehicle } from './vehicles.js';

// Street race: a repeatable 5-checkpoint circuit vs two AI rivals.
// Drive into the golden ring to start. Win ₨500.

const CP_RADIUS = 6;
const PRIZE = 500;

// Vertical fade so the checkpoint beam glows instead of reading as a flat
// pasted cylinder.
let cpAlpha = null;
function cpBeamAlpha() {
  if (cpAlpha) return cpAlpha;
  const c = document.createElement('canvas');
  c.width = 2; c.height = 64;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.45, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2, 64);
  cpAlpha = new THREE.CanvasTexture(c);
  return cpAlpha;
}

// Circuit: clockwise-ish loop around town on the road grid
const CIRCUIT = [
  new THREE.Vector3(-46, 0, -30),
  new THREE.Vector3(30, 0, -40),
  new THREE.Vector3(52, 0, 20),
  new THREE.Vector3(-10, 0, 40),
  new THREE.Vector3(-60, 0, 10),
  new THREE.Vector3(-23, 0, -23), // finish back at the plaza
];

const START = new THREE.Vector3(-18, 0, -23);

export class Races {
  constructor(scene, vehicleSystem, obstacles) {
    this.scene = scene;
    this.vehicles = vehicleSystem;
    this.obstacles = obstacles;
    this.state = 'idle'; // idle | countdown | racing | done
    this.cooldown = 0;
    this.timer = 0;
    this.cpIdx = 0;
    this.rivals = [];
    this.countdown = 0;
    this.onHud = null;    // (text) => void — race HUD line
    this.onFinish = null; // (won, position, time) => void
    this._time = 0;
    this.myTime = 0;

    // Start ring
    this.ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.2, 0.22, 8, 24),
      new THREE.MeshToonMaterial({ color: 0xffd94d, emissive: 0xffd94d, emissiveIntensity: 1.3 })
    );
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.set(START.x, 0.3, START.z);
    scene.add(this.ring);

    // Checkpoint markers (one reusable)
    this.cpMarker = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(CP_RADIUS, 0.35, 8, 28),
      new THREE.MeshToonMaterial({ color: 0x69f0ae, emissive: 0x69f0ae, emissiveIntensity: 1.3 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.3;
    this.cpMarker.add(ring);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(CP_RADIUS * 0.45, CP_RADIUS * 0.55, 7, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x69f0ae, transparent: true, opacity: 0.15,
        alphaMap: cpBeamAlpha(), blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide, depthWrite: false,
      })
    );
    beam.position.y = 3.6;
    this.cpMarker.add(beam);
    this.cpMarker.visible = false;
    scene.add(this.cpMarker);
  }

  get hud() {
    if (this.state === 'idle') return this.cooldown > 0 ? '🏁 Cooldown…' : '🏁 Race: drive into the ring!';
    if (this.state === 'countdown') return `🏁 Race starts in ${Math.ceil(this.countdown)}…`;
    if (this.state === 'racing') {
      const pos = this._position();
      return `🏁 CP ${this.cpIdx + 1}/${CIRCUIT.length} — ${pos} — ${Math.max(0, this.myTime).toFixed(1)}s`;
    }
    return '🏁 Race over';
  }

  _position() {
    // Compare checkpoint progress + distance to next cp against rivals
    const me = { cp: this.cpIdx, d: this._cpDist() };
    let ahead = 0;
    for (const r of this.rivals) {
      const them = { cp: r.cpIdx, d: r.cpDist };
      if (them.cp > me.cp || (them.cp === me.cp && them.d < me.d)) ahead++;
    }
    return ['1st 🥇', '2nd 🥈', '3rd 🥉'][ahead] || '3rd';
  }

  _cpDist() {
    return Math.hypot(this._myPos.x - CIRCUIT[this.cpIdx].x, this._myPos.z - CIRCUIT[this.cpIdx].z);
  }

  _spawnRivals() {
    for (let i = 0; i < 2; i++) {
      const v = new Vehicle('car', 'parked');
      v.parkAt(new THREE.Vector3(START.x - 3 + i * 3, 0, START.z - 5 - i * 2), 0);
      v.cpIdx = 0;
      v.cpDist = 999;
      this.scene.add(v.mesh);
      this.vehicles.add(v);
      this.rivals.push(v);
    }
  }

  _cleanupRivals() {
    for (const r of this.rivals) {
      this.scene.remove(r.mesh);
      const list = this.vehicles.vehicles;
      const i = list.indexOf(r);
      if (i >= 0) list.splice(i, 1);
    }
    this.rivals = [];
  }

  update(dt, pos, driving) {
    this._time += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this._myPos = pos;
    this.ring.rotation.z = this._time;

    if (this.state === 'idle') {
      this.ring.visible = this.cooldown <= 0;
      if (this.cooldown <= 0 && driving && Math.hypot(pos.x - START.x, pos.z - START.z) < 3.5) {
        this.state = 'countdown';
        this.countdown = 3.2;
        this._spawnRivals();
        this.cpIdx = 0;
        this.myTime = 0;
        this.cpMarker.position.copy(CIRCUIT[0]);
        this.cpMarker.visible = false;
      }
    } else if (this.state === 'countdown') {
      this.countdown -= dt;
      if (this.countdown <= 0) {
        this.state = 'racing';
        this.cpMarker.visible = true;
      }
    } else if (this.state === 'racing') {
      this.myTime += dt;
      // Checkpoint beam fades out up close so it never fills the screen
      const cpBeam = this.cpMarker.children.find((c) => c.geometry?.type === 'CylinderGeometry');
      if (cpBeam) {
        cpBeam.material.opacity = 0.3 * THREE.MathUtils.clamp(
          (this._cpDist() - CP_RADIUS * 1.2) / 22, 0.1, 1);
      }
      // Player checkpoint
      if (this._cpDist() < CP_RADIUS) {
        this.cpIdx += 1;
        if (this.cpIdx >= CIRCUIT.length) {
          this._finish();
          return;
        }
        this.cpMarker.position.copy(CIRCUIT[this.cpIdx]);
      }
      // Rivals chase their next checkpoint
      for (const r of this.rivals) {
        if (r.wrecked) continue;
        const cp = CIRCUIT[r.cpIdx];
        const d = steerVehicle(r, dt, cp.x, cp.z, { wantSpeed: 20, obstacles: this.obstacles, stopAt: 0.1 });
        r.cpDist = d;
        if (d < CP_RADIUS + 2) {
          r.cpIdx += 1;
          if (r.cpIdx >= CIRCUIT.length) { r.finished = true; r.cpDist = -1; }
        }
      }
      if (this.rivals.every(r => r.finished) && this.rivals.length) {
        // All rivals done and you're still driving — you lost this one
        this._finish();
        return;
      }
    }

    if (this.onHud) this.onHud(this.hud);
  }

  _finish() {
    // Compute final position from how many rivals already finished
    let ahead = 0;
    for (const r of this.rivals) if (r.finished) ahead++;
    const position = ahead === 0 ? 1 : ahead + 1;
    const time = this.myTime;
    this.state = 'done';
    this.cooldown = 15;
    this.cpMarker.visible = false;
    this._cleanupRivals();
    setTimeout(() => { if (this.state === 'done') this.state = 'idle'; }, 100);
    if (this.onFinish) this.onFinish(position === 1, position, time);
  }
}

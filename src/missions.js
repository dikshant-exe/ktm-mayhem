import * as THREE from 'three';
import { roads } from './city.js';

// Random point on a road (sidewalk edge), away from the player.
function randomRoadPoint(playerPos) {
  for (let tries = 0; tries < 20; tries++) {
    const vertical = Math.random() < 0.5;
    const line = roads[Math.floor(Math.random() * roads.length)];
    const along = roads[0] + Math.random() * (roads[roads.length - 1] - roads[0]);
    const side = Math.random() < 0.5 ? -1 : 1;
    const off = line + side * 6.5; // just off the road edge
    const p = vertical ? new THREE.Vector3(off, 0, along) : new THREE.Vector3(along, 0, off);
    if (!playerPos || p.distanceTo(playerPos) > 40) return p;
  }
  return new THREE.Vector3(0, 0, 0);
}

// Vertical alpha gradient so the marker beam fades out toward both ends —
// without it the flat cylinder reads as a giant pasted rectangle at distance.
function beamAlphaTexture() {
  const c = document.createElement('canvas');
  c.width = 2; c.height = 64;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.45, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2, 64);
  const t = new THREE.CanvasTexture(c);
  return t;
}

let beamAlpha = null;

function buildMarker(color) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.5, 0.16, 8, 24),
    new THREE.MeshToonMaterial({ color })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.3;
  g.add(ring);
  if (!beamAlpha) beamAlpha = beamAlphaTexture();
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.6, 3.8, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.2, alphaMap: beamAlpha,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false,
    })
  );
  beam.position.y = 2.0;
  g.add(beam);
  // Spinning diamond reads as "gameplay marker" — a plain cube read as a
  // mystery box glued to the skyline.
  const icon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32),
    new THREE.MeshToonMaterial({ color, emissive: color, emissiveIntensity: 1.5 })
  );
  icon.position.y = 1.9;
  g.add(icon);
  g.userData.icon = icon;
  g.userData.ring = ring;
  g.userData.beam = beam;
  g.userData.color = color; // base hex — the day/night loop re-derives from it
  g.visible = false;
  return g;
}

export class Missions {
  constructor(scene) {
    this.scene = scene;
    this.state = 'idle'; // idle | toPickup | toDropoff
    this.pickup = buildMarker(0xffc94d);
    this.dropoff = buildMarker(0x4caf50);
    scene.add(this.pickup, this.dropoff);

    // Guide arrow above the player — a slim tapered dart, not a billboard.
    this.arrow = new THREE.Group();
    const arrowMat = new THREE.MeshToonMaterial({ color: 0xffd94d, emissive: 0xffd94d, emissiveIntensity: 0.08 });
    this.arrowMat = arrowMat; // s23 daylight dial in update()
    // Tapering 4-sided shaft: thin at the tail, thick where it meets the head
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.19, 0.95, 4), arrowMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.18;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.55, 4), arrowMat);
    head.rotation.x = Math.PI / 2;
    head.position.z = 0.92;
    this.arrow.add(shaft, head);
    this.arrow.scale.setScalar(0.9);
    this.arrow.visible = false;
    scene.add(this.arrow);

    this.target = null;
    this.timer = 0;
    this.timeLimit = 1;
    this.cooldown = 1.5;
    this.onPickup = null;
    this.onDeliver = null;   // (reward, inTime)
    this.onExpire = null;
    this._next();
  }

  _next() {
    this.pickupPos = randomRoadPoint(null);
    this.dropPos = null;
    this.state = 'toPickup';
    this.target = this.pickupPos;
    const limit = 35;
    this.timeLimit = limit;
    this.timer = limit;
    // Without this the marker group sits at the world origin forever and the
    // player never sees where the parcel actually is
    this.pickup.position.set(this.pickupPos.x, 0, this.pickupPos.z);
    this.pickup.visible = true;
    this.dropoff.visible = false;
    this.arrow.visible = true;
  }

  get label() {
    if (this.state === 'toPickup') return '📦 Grab the parcel!';
    if (this.state === 'toDropoff') return '🏠 Deliver it!';
    return '…';
  }

  update(dt, playerPos, time) {
    // Markers sit dark in daylight (main.js sets nightFactor): an additive
    // yellow pillar at full strength at noon read as a glowing banana slab
    // over the street. Same class as the s12 neon-trim / traffic-lens fix.
    const night = this.nightFactor || 0;
    // Marker + arrow animation
    for (const m of [this.pickup, this.dropoff]) {
      if (!m.visible) continue;
      m.userData.icon.rotation.y = time * 2;
      m.userData.icon.position.y = 1.9 + Math.sin(time * 3) * 0.25;
      m.userData.icon.material.emissiveIntensity = 0.5 + night * 1.0;
      m.userData.beam.material.color.setHex(m.userData.color).multiplyScalar(0.45 + night * 0.55);
      // the toon ring too — saturated candy gold in full sun otherwise
      m.userData.ring.material.color.setHex(m.userData.color).multiplyScalar(0.16 + night * 0.84);
      // Beam is strong from afar (it's the wayfinding cue) but fades out up
      // close, where it would otherwise fill the screen like frosted glass
      const d = m.position.distanceTo(playerPos);
      m.userData.beam.material.opacity = 0.32 * THREE.MathUtils.clamp((d - 9) / 26, 0.1, 1);
    }
    if (this.state === 'idle') {
      this.cooldown -= dt;
      if (this.cooldown <= 0) this._next();
      return;
    }

    this.timer -= dt;
    if (this.timer <= 0) {
      // Failed — new job after a pause
      this.state = 'idle';
      this.target = null;
      this.cooldown = 2;
      this.pickup.visible = false;
      this.dropoff.visible = false;
      this.arrow.visible = false;
      if (this.onExpire) this.onExpire();
      return;
    }

    const t = this.state === 'toPickup' ? this.pickupPos : this.dropPos;
    // Arrow: hover above player, point at target. Shrinks when the chase
    // camera swings close to it — near the lens it filled the frame as a
    // giant yellow chevron.
    if (t) {
      this.arrow.position.set(playerPos.x, 4.6 + Math.sin(time * 4) * 0.15, playerPos.z);
      // s23: the arrow's constant 0.4 emissive slipped through the s13
      // daylight-glow sweep — at noon it read as an amber blob glowing over
      // the player/scooter. Same nightFactor dial as the markers.
      this.arrowMat.emissiveIntensity = 0.08 + night * 1.1;
      const ang = Math.atan2(t.x - playerPos.x, t.z - playerPos.z);
      this.arrow.rotation.y = ang;
      if (this.camera) {
        const d = this.arrow.position.distanceTo(this.camera.position);
        this.arrow.scale.setScalar(0.9 * THREE.MathUtils.clamp((d - 3) / 5, 0.15, 1));
      }
    }

    const reached = t && Math.hypot(t.x - playerPos.x, t.z - playerPos.z) < 3.2;
    if (reached && this.state === 'toPickup') {
      this.pickup.visible = false;
      this.dropPos = randomRoadPoint(playerPos);
      this.dropoff.position.copy(this.dropPos);
      this.dropoff.visible = true;
      this.state = 'toDropoff';
      this.target = this.dropPos;
      const dist = Math.hypot(this.dropPos.x - playerPos.x, this.dropPos.z - playerPos.z);
      this.timeLimit = 20 + dist / 7;
      this.timer = this.timeLimit;
      if (this.onPickup) this.onPickup();
    } else if (reached && this.state === 'toDropoff') {
      const reward = Math.round(120 + this.timer * 8);
      this.state = 'idle';
      this.target = null;
      this.cooldown = 2.5;
      this.dropoff.visible = false;
      this.arrow.visible = false;
      if (this.onDeliver) this.onDeliver(reward, this.timer / this.timeLimit);
    }
  }

  get distanceLeft() {
    if (!this.target) return 0;
    return Math.hypot(this.target.x - this.arrow.position.x, this.target.z - this.arrow.position.z);
  }
}

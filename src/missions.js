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

// Taped cardboard parcel (s52): tan kraft faces, packing-tape band, a
// marker-pen address scrawl. One shared material for every pickup ever
// spawned — zero per-instance cost.
let _parcelTex = null;
function parcelTexture() {
  if (_parcelTex) return _parcelTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a8845c';
  ctx.fillRect(0, 0, 128, 128);
  // flap seam + edge wear
  ctx.fillStyle = 'rgba(70,48,26,0.55)';
  ctx.fillRect(62, 0, 4, 128);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(0, 0, 128, 4);
  ctx.fillRect(0, 124, 128, 4);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(70,50,30,${Math.random() * 0.16})`;
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 5, 1 + Math.random() * 3);
  }
  // packing tape, slightly off-straight
  ctx.fillStyle = 'rgba(214,198,150,0.92)';
  ctx.fillRect(20, 0, 16, 128);
  ctx.fillStyle = 'rgba(150,134,92,0.7)';
  ctx.fillRect(20, 62, 16, 3);
  // marker-pen scrawl
  ctx.strokeStyle = 'rgba(40,36,60,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(52, 92);
  for (let x = 52; x < 108; x += 7) ctx.lineTo(x, 90 + Math.sin(x) * 4);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  _parcelTex = t;
  return t;
}

// Worn painted target disc under a marker (s25): bold outer band, thin
// inner ring, centre dot — drawn white and tinted by the material colour.
// Dust washes + scuffs keep it from reading as a candy decal in full sun.
let _discTex = null;
export function markerDiscTexture() {
  if (_discTex) return _discTex;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const cx = 128, cy = 128;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(cx, cy, 126, 0, Math.PI * 2); ctx.fill();
  // cut the interior back out (band, not a filled pie)
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath(); ctx.arc(cx, cy, 96, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(cx, cy, 66, 0, Math.PI * 2);
  ctx.lineWidth = 7; ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.fill();
  // tick marks at the compass points
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 9;
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44);
    ctx.lineTo(cx + Math.cos(a) * 60, cy + Math.sin(a) * 60);
    ctx.stroke();
  }
  // dust + scuff (soft erase)
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = 6 + Math.random() * 26;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(0,0,0,${0.10 + Math.random() * 0.22})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  _discTex = t;
  return t;
}

function buildMarker(color) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.5, 0.16, 8, 24),
    new THREE.MeshToonMaterial({ color })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.3;
  g.add(ring);
  // Painted ground target (s25): in full sun the day-dimmed ring + beam
  // were invisible past 30m — a goal you could not find. A Lambert disc
  // picks up real sun/shade, reads from the air and the street, and never
  // glows. One shared white pattern, tinted per colour.
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1.72, 28),
    new THREE.MeshLambertMaterial({ color, map: markerDiscTexture(), transparent: true })
  );
  disc.rotation.x = -Math.PI / 2;
  // sits above BOTH ground planes — goals land on the raised footpath
  // (top 0.22) as often as the road; at 0.06 the disc was buried under
  // the paving for footpath goals (s25)
  disc.position.y = 0.24;
  g.add(disc);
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
    new THREE.OctahedronGeometry(0.42),
    new THREE.MeshToonMaterial({ color, emissive: color, emissiveIntensity: 1.5 })
  );
  icon.position.y = 2.1;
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

    // The parcel itself (s52): "Grab the parcel!" pointed at an EMPTY ring —
    // nothing existed to pick up. A taped cardboard box now sits in the
    // ring (child of the pickup marker, so it hides when the job moves on).
    const parcel = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.4, 0.42),
      new THREE.MeshLambertMaterial({ map: parcelTexture() })
    );
    parcel.position.y = 0.46; // on the marker disc (y 0.24)
    parcel.rotation.y = 0.5;
    parcel.castShadow = true;
    this.pickup.add(parcel);

    // Guide arrow above the player — a slim tapered dart, not a billboard.
    this.arrow = new THREE.Group();
    const arrowMat = new THREE.MeshToonMaterial({ color: 0xffd94d, emissive: 0xffd94d, emissiveIntensity: 0.08 });
    this.arrowMat = arrowMat; // s23 daylight dial in update()
    // Tapering 4-sided shaft: thin at the tail, thick where it meets the head
    // s27: the old 0.19-radius shaft read as a fat gold cutout looming over
    // the scene on phone viewports — slimmed + lowered + scaled down.
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.12, 1.05, 4), arrowMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.2;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 4), arrowMat);
    head.rotation.x = Math.PI / 2;
    head.position.z = 1.0;
    this.arrow.add(shaft, head);
    this.arrow.scale.setScalar(0.72);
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
    // Markers sat dark in daylight (main.js sets nightFactor): an additive
    // yellow pillar at full strength at noon read as a glowing banana slab
    // over the street. But the s13 fix over-dimmed — the s25 evidence batch
    // couldn't SEE a goal past 30m (ring ×0.16 = swamp puddle, icon dark).
    // New split: the painted disc + near-full-colour ring + painted toon
    // icon carry DAY, the beam + emissive carry NIGHT.
    const night = this.nightFactor || 0;
    // s65: rain gloom dims the scene but the markers stayed at full noon
    // strength — rings glowed oddly against the dark wet road. Same dial
    // class as the night dim: day-carried terms scale with rain, night
    // terms don't (markers must stay findable, just not luminous).
    const rain = this.rainFactor || 0;
    const gloom = 1 - rain * 0.42;
    // Marker + arrow animation
    for (const m of [this.pickup, this.dropoff]) {
      if (!m.visible) continue;
      m.userData.icon.rotation.y = time * 2;
      m.userData.icon.position.y = 2.1 + Math.sin(time * 3) * 0.25;
      m.userData.icon.material.emissiveIntensity = 0.12 * gloom + night * 1.4;
      m.userData.beam.material.color.setHex(m.userData.color).multiplyScalar((0.3 + night * 0.7) * gloom);
      // painted steel ring, not a swamp puddle (was 0.16 at day)
      m.userData.ring.material.color.setHex(m.userData.color).multiplyScalar((0.78 + night * 0.22) * gloom);
      // Beam: faint hint by day, proper pillar at night — wayfinding with
      // the disc, never a flood slab up close
      const d = m.position.distanceTo(playerPos);
      m.userData.beam.material.opacity = (0.13 + night * 0.22) * gloom * THREE.MathUtils.clamp((d - 9) / 26, 0.1, 1);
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
      this.arrow.position.set(playerPos.x, 3.4 + Math.sin(time * 4) * 0.15, playerPos.z);
      // s23: the arrow's constant 0.4 emissive slipped through the s13
      // daylight-glow sweep — at noon it read as an amber blob glowing over
      // the player/scooter. Same nightFactor dial as the markers.
      this.arrowMat.emissiveIntensity = 0.08 * gloom + night * 1.1;
      const ang = Math.atan2(t.x - playerPos.x, t.z - playerPos.z);
      this.arrow.rotation.y = ang;
      if (this.camera) {
        const d = this.arrow.position.distanceTo(this.camera.position);
        this.arrow.scale.setScalar(0.72 * THREE.MathUtils.clamp((d - 3) / 5, 0.15, 1));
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

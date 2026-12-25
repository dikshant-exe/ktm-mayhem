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

// Painted cloth banner for the start gate: maroon field, gold rope trim,
// stencilled event lettering, sun-fade streaks. Muted + textured so the gate
// reads as a hung banner, not a glowing plastic plank.
let bannerTexCache = null;
function raceBannerTexture() {
  if (bannerTexCache) return bannerTexCache;
  const TEXT = 'KTM MAYHEM  •  GAIRI ID JATRA';
  // s15 verdict: "GAIRI ID JATRA" cropped at the right pole — the text was
  // measured at ~560px on a fixed 512px canvas. Size the canvas to the
  // MEASURED text plus pole-side margins so a crop is impossible. (Setting
  // canvas.width resets the 2d state, so the font is set before measuring
  // on a throwaway context and re-set after the resize.)
  const c = document.createElement('canvas');
  const measure = c.getContext('2d');
  measure.font = 'bold 30px sans-serif';
  c.width = Math.ceil(measure.measureText(TEXT).width) + 72;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#7a2430';
  ctx.fillRect(0, 0, c.width, 64);
  // subtle vertical cloth streaks
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(${Math.random() < 0.5 ? '255,235,200' : '30,10,14'},${0.03 + Math.random() * 0.05})`;
    ctx.fillRect(Math.random() * c.width, 0, 1 + Math.random() * 2, 64);
  }
  // top/bottom rope trim
  ctx.fillStyle = '#d9a13c';
  ctx.fillRect(0, 2, c.width, 4);
  ctx.fillRect(0, 58, c.width, 4);
  // dusty fade toward the poles (ends nearest the posts)
  const fade = ctx.createLinearGradient(0, 0, c.width, 0);
  fade.addColorStop(0, 'rgba(190,180,150,0.30)');
  fade.addColorStop(0.25, 'rgba(190,180,150,0)');
  fade.addColorStop(0.75, 'rgba(190,180,150,0)');
  fade.addColorStop(1, 'rgba(190,180,150,0.30)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, c.width, 64);
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f4d27a';
  ctx.fillText(TEXT, c.width / 2, 33);
  bannerTexCache = new THREE.CanvasTexture(c);
  bannerTexCache.colorSpace = THREE.SRGBColorSpace;
  return bannerTexCache;
}

// Circuit: a lap through the nw quarter of the road grid (roads sit at
// multiples of 46). Every leg runs axis-aligned ALONG a road — rivals steer
// straight at the next checkpoint, so diagonal legs would cut through
// building blocks. The old coordinates dated from the 7x7 grid: after the
// 9x9 expansion the start ring sat inside a block on bare dirt and every
// checkpoint landed in a courtyard between houses. s44: the lap grew onto
// the new outer ring (±138) so the race crosses the expanded districts.
const OUTER = 138; // roads[GRID_N + 3]
const CIRCUIT = [
  new THREE.Vector3(0, 0, -OUTER),   // north to the z=-138 ring road
  new THREE.Vector3(OUTER, 0, -OUTER), // east along the north ring
  new THREE.Vector3(OUTER, 0, 0),    // south down x=138
  new THREE.Vector3(-46, 0, 0),      // west along z=0, south of the plaza
  new THREE.Vector3(-46, 0, -OUTER), // north on x=-46
  new THREE.Vector3(0, 0, -OUTER),   // finish: lap closes at the first corner
];

const START = new THREE.Vector3(0, 0, -30);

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

    // Start gate: two slim posts + hanging gold banner + a subtle ground ring.
    // The old flat gold torus lying on the road read as a dropped coin from
    // any glancing angle. Group sits AT the start so minimap/logic reads
    // .position correctly; children are relative.
    this.ring = new THREE.Group();
    this.ring.position.copy(START);
    const postGeo = new THREE.CylinderGeometry(0.09, 0.12, 3.4, 8);
    const postMat = new THREE.MeshLambertMaterial({ color: 0x4a3f34 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffd94d });
    for (const sx of [-3, 3]) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(sx, 1.7, 0);
      post.castShadow = true;
      this.ring.add(post);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), glowMat);
      cap.position.set(sx, 3.42, 0);
      this.ring.add(cap);
    }
    // Banner across the top: painted cloth (maroon field, gold trim, event
    // lettering) hung with a slight sag. The old flat saturated-gold box read
    // as a toy crash barrier from way down the street.
    const bannerTex = raceBannerTexture();
    const bannerGeo = new THREE.PlaneGeometry(6.4, 0.62, 16, 2);
    {
      const p = bannerGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) / 3.2;                 // -1..1 across
        const s = Math.sin((x * 0.5 + 0.5) * Math.PI); // 0 at posts, 1 mid
        p.setZ(i, -s * 0.22);                      // sag back (toward approach)
        p.setY(i, p.getY(i) * (1 - s * 0.12));     // cloth relaxes at mid
      }
      bannerGeo.computeVertexNormals();
    }
    const bannerMat = new THREE.MeshLambertMaterial({
      map: bannerTex, side: THREE.DoubleSide,
      emissive: 0xffd94d, emissiveMap: bannerTex, emissiveIntensity: 0.14,
    });
    const banner = new THREE.Mesh(bannerGeo, bannerMat);
    // Back face: DoubleSide showed the SAME canvas MIRRORED from the -z
    // approach ("KTM MAYHEM" backwards — reads as a bug at a glance, s11).
    // Second cloth with u-flipped UVs reads correctly from behind; parked
    // 2cm forward of the front cloth so they never z-fight.
    const backGeo = bannerGeo.clone();
    {
      const uvs = backGeo.attributes.uv;
      for (let i = 0; i < uvs.count; i++) uvs.setX(i, 1 - uvs.getX(i));
      backGeo.computeVertexNormals();
    }
    const backBanner = new THREE.Mesh(backGeo, bannerMat);
    backBanner.position.set(0, 3.02, 0.08);
    this.ring.add(backBanner);
    banner.position.set(0, 3.02, 0.1);
    this.ring.add(banner);
    // Ground glow ring — additive so it dies into the asphalt at glancing
    // angles instead of reading as a solid coin. Slow spin kept here (the old
    // code spun the whole mesh; now it must not spin the posts).
    this.halo = new THREE.Mesh(
      new THREE.RingGeometry(1.9, 2.2, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffd94d, transparent: true, opacity: 0.32,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      })
    );
    this.halo.rotation.x = -Math.PI / 2;
    this.halo.position.set(0, 0.06, 0);
    this.ring.add(this.halo);
    scene.add(this.ring);

    // Checkpoint markers (one reusable)
    this.cpMarker = new THREE.Group();
    this.cpRingMat = new THREE.MeshToonMaterial({ color: 0x69f0ae, emissive: 0x69f0ae, emissiveIntensity: 1.3 });
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(CP_RADIUS, 0.35, 8, 28),
      this.cpRingMat
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.3;
    this.cpMarker.add(ring);
    this.cpBeamMat = new THREE.MeshBasicMaterial({
      color: 0x69f0ae, transparent: true, opacity: 0.15,
      alphaMap: cpBeamAlpha(), blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide, depthWrite: false,
    });
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(CP_RADIUS * 0.3, CP_RADIUS * 0.4, 5, 12, 1, true),
      this.cpBeamMat
    );
    beam.position.y = 2.6;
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

  // s43: the idle invite ("drive into the ring!") used to be pinned top-centre
  // city-wide, forever — every screenshot carried a green line that read as a
  // stuck toast. Advertise the race only near the start gate; once racing (or
  // cooling down) the label is relevant everywhere.
  get inviteVisible() {
    if (this.state !== 'idle' || this.cooldown > 0) return true;
    const p = this._myPos;
    return !p || Math.hypot(p.x - START.x, p.z - START.z) < 90;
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
    // s29: rivals used to spawn PAST the gate (north side) facing +Z — the
    // opposite end from CP1 straight down the x=0 road — and across the
    // (0,-46) junction-mouth zebra. The green light launched them into a
    // brake-and-U-turn through the crossing. Now they grid up BEHIND the
    // gate in two lanes, already facing the first checkpoint.
    for (let i = 0; i < 2; i++) {
      const v = new Vehicle('car', 'parked');
      v.parkAt(new THREE.Vector3(START.x - 1.5 + i * 3, 0, START.z + 3.5 + i * 3), Math.PI);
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
    if (this.halo) this.halo.rotation.z = this._time * 0.8;
    // Glow materials sit dark in daylight (main.js sets nightFactor) — the
    // additive halo used to read as a glowing gold coin on noon asphalt.
    const night = this.nightFactor || 0;
    // s65: rain gloom dial, same class as missions.js — rings at full noon
    // strength against a dark wet road read as luminous props.
    const gloom = 1 - (this.rainFactor || 0) * 0.42;
    this.halo.material.opacity = (0.05 + night * 0.27) * gloom;
    this.cpRingMat.emissiveIntensity = (0.5 + night * 0.8) * gloom;
    this.cpBeamMat.color.setHex(0x69f0ae).multiplyScalar((0.45 + night * 0.55) * gloom);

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
        cpBeam.material.opacity = 0.2 * THREE.MathUtils.clamp(
          (this._cpDist() - CP_RADIUS * 1.2) / 22, 0.08, 1);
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

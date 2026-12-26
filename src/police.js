import * as THREE from 'three';
import { Vehicle, SPECS } from './vehicles.js';
import { collideCircle, roads, ROAD_HALF } from './city.js';
import { Assets } from './assets.js';

// Wanted system + police pursuit.
// Crimes raise the wanted meter (0..5 stars). Cruisers spawn and chase,
// ramming the player. Evade (stay far / hide) and heat decays. Get caught
// on foot next to a cruiser and you're busted: half your cash is gone.

const MAX_WANTED = 5;
const SPAWN_DIST = 90;
const EVADE_DIST = 95;
const DECAY_DELAY = 8;        // seconds since last crime before decay starts
const DECAY_RATE = 0.12;      // stars per second
const CRUISERS_PER_STAR = 1;
const RB_MIN_STARS = 4;       // nakabandi roadblocks kick in at 4+ stars
const RB_COOLDOWN = 16;
const RB_LIFETIME = 20;
const RB_HIT_LINGER = 6;

// Nakabandi warning board: chevron band on top, white panel below with a
// stencilled TRAFFIC POLICE legend (s24: the bare boards read as road works).
function barrierBoardTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f1f1f1';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = '#e05a10';
  for (let x = -24; x < 256; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 44);
    ctx.lineTo(x + 12, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 12, 44);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#1c2f52';
  ctx.fillRect(0, 48, 256, 44);
  ctx.fillStyle = '#f4f4f4';
  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TRAFFIC POLICE', 128, 75);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; // s71: same bleach class as chai planks
  t.anisotropy = 4;
  return t;
}

// Uniform constable: fixed male char, ALL cloth forced to one navy so any
// two constables read as matching uniform (s24: a random cloneChar rolled a
// woman in a purple dress; a lerp left mismatched outfits). Warm skin tones
// survive; everything else — including dark hair, which reads as a cap —
// goes navy.
function navyConstable() {
  const { scene: model, rig } = Assets.cloneCharNamed('Male_Casual');
  const navy = new THREE.Color(0x24395e);
  model.traverse((o) => {
    if (o.isMesh || o.isSkinnedMesh) {
      o.castShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        const c = m.color;
        if (c && !(c.r > c.g && c.g > c.b && c.r > 0.35)) c.copy(navy);
      }
    }
  });
  rig.play('Idle', { fade: 0 });
  return { model, rig };
}

export class PoliceSystem {
  constructor(scene, vehicleSystem, obstacles, audio, plazaCenter = null) {
    this.scene = scene;
    this.vehicles = vehicleSystem;   // shared population (collisions etc.)
    this.obstacles = obstacles;
    this.audio = audio;
    this.plazaCenter = plazaCenter;  // roadblocks avoid spawning inside it
    this.cruisers = [];
    this.wanted = 0;                 // fractional; stars = ceil
    this.lastCrime = -999;
    this.bustedTimer = 0;
    this.sirenOn = false;
    this.onWantedChange = null;      // (stars) => void
    this.onBusted = null;            // (fine) => void
    this.onRoadblockHit = null;      // () => void — player ran the spikes
    this.roadblock = null;           // { group, cx, cz, vertical, hit, age }
    this.rbCooldown = 12;
    // s40 busted sequence: the arrest used to be a 2.2s toast while every
    // cruiser POPPED out of existence — half your cash for a text label.
    // Now the arresting cruiser stays parked beside you, one constable
    // steps out, and the beat runs ~3.5s before the street clears.
    this.bustedSeq = 0;
    this.bustedCruiser = null;
    this._bustedRigs = [];
    this._tmpA = new THREE.Vector3();
    this._tmpB = new THREE.Vector3();
  }

  get stars() { return Math.min(MAX_WANTED, Math.ceil(this.wanted - 0.01)); }

  addCrime(amount) {
    const before = this.stars;
    this.wanted = Math.min(MAX_WANTED, this.wanted + amount);
    this.lastCrime = 0; // seconds since crime
    if (this.stars !== before && this.onWantedChange) this.onWantedChange(this.stars);
  }

  _spawnCruiser(playerPos) {
    // Spawn on a road ring at SPAWN_DIST-ish from the player
    for (let tries = 0; tries < 12; tries++) {
      const vertical = Math.random() < 0.5;
      const line = roads[Math.floor(Math.random() * roads.length)];
      const along = (Math.random() - 0.5) * 260;
      const p = vertical ? new THREE.Vector3(line, 0, along) : new THREE.Vector3(along, 0, line);
      const d = p.distanceTo(playerPos);
      if (d > SPAWN_DIST * 0.6 && d < SPAWN_DIST * 1.6) {
        const v = new Vehicle('police', 'police');
        v.pos.copy(p);
        v.heading = Math.atan2(playerPos.x - p.x, playerPos.z - p.z);
        v.mesh.position.copy(p);
        this.scene.add(v.mesh);
        this.vehicles.vehicles.push(v);
        this.cruisers.push(v);
        return v;
      }
    }
    return null;
  }

  _retireCruiser(v) {
    this.scene.remove(v.mesh);
    const list = this.vehicles.vehicles;
    const i = list.indexOf(v);
    if (i >= 0) list.splice(i, 1);
    const j = this.cruisers.indexOf(v);
    if (j >= 0) this.cruisers.splice(j, 1);
  }

  // Manhattan waypoint: the next street-grid point that brings a cruiser
  // closer to the target without driving through block interiors. Within
  // ~25m (usually same street) they drop the waypoints and charge directly.
  _navPoint(v, t) {
    const nearRoad = (p) => roads.reduce((a, r) => Math.abs(r - p) < Math.abs(a - p) ? r : a, roads[0]);
    const rx = nearRoad(v.pos.x), rz = nearRoad(v.pos.z);
    const trx = nearRoad(t.x), trz = nearRoad(t.z);
    const lane = ROAD_HALF + 2.2;
    const onX = Math.abs(v.pos.x - rx) < lane; // riding an x=const street
    const onZ = Math.abs(v.pos.z - rz) < lane; // riding a z=const street
    if (onX && onZ) {
      // At an intersection: turn onto the axis with the longer leg to run
      return Math.abs(trx - rx) > Math.abs(trz - rz) ? { x: trx, z: rz } : { x: rx, z: trz };
    }
    if (onX) return { x: rx, z: trz };   // follow the z street toward target's cross street
    if (onZ) return { x: trx, z: rz };   // follow the x street toward target's cross street
    return { x: rx, z: rz };             // off the grid: head for the nearest corner
  }

  _chase(v, dt, targetPos, targetDriving) {
    // Steer toward an intercepted point ahead of the target
    const tv = targetDriving ? targetDriving.vel : null;
    const lead = tv ? this._tmpB.copy(tv).multiplyScalar(0.4) : this._tmpB.set(0, 0, 0);
    const dist0 = Math.hypot(targetPos.x - v.pos.x, targetPos.z - v.pos.z);
    const nav = dist0 < 25 ? targetPos : this._navPoint(v, targetPos);
    const aimX = nav.x + lead.x;
    const aimZ = nav.z + lead.z;
    const dx = aimX - v.pos.x;
    const dz = aimZ - v.pos.z;
    const dist = Math.hypot(dx, dz);
    const desired = Math.atan2(dx, dz);
    let diff = desired - v.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    // Speed control: close in fast, ease off near the target so we don't
    // overshoot into giant orbit loops.
    const wantSpeed = dist < 16 ? 5 : dist < 45 ? 15 : 32;
    const sharpTurn = Math.abs(diff) > 1.5;
    // s51: steer sign was INVERTED (same bug class as the s29 traffic fix) —
    // updatePlayer applies heading -= steer*rate, so +diff steered AWAY from
    // the target. Cruisers crawled at 8 m/s (sharpTurn brake), orbited and
    // beached on the world clamp at x/z=±150: the chase never converged.
    const steer = THREE.MathUtils.clamp(-diff * 2.2, -1, 1);
    const throttle = dist > 5 && v.speed < wantSpeed ? 1 : 0;
    const brake = v.speed > wantSpeed + 2 || (sharpTurn && v.speed > 8) ? 1 : 0;
    const drift = sharpTurn && v.speed > 11;

    v.updatePlayer(dt, { steer, throttle, brake, drift, sprint: false }, null);

    // Flap the light bar
    if (v.lightbar) {
      const on = Math.floor(this._time * 5) % 2 === 0;
      v.lightbar[0].material.emissiveIntensity = on ? 1.6 : 0.1;
      v.lightbar[1].material.emissiveIntensity = on ? 0.1 : 1.6;
    }

    // Building collision — crude: bounce off, keep chasing
    const hit = collideCircle(v.pos, v.mesh.userData.radius * 0.75, this.obstacles);
    if (hit) {
      const vn = v.vel.dot(hit);
      if (vn < 0) v.vel.addScaledVector(hit, -vn);
      v.heading += (Math.random() - 0.5) * 0.6;
    }
    v.pos.x = THREE.MathUtils.clamp(v.pos.x, -150, 150);
    v.pos.z = THREE.MathUtils.clamp(v.pos.z, -150, 150);
    return dist;
  }

  _time = 0;

  // ---------- nakabandi roadblock (4+ stars) ----------
  // A spike strip across the road ahead plus warning boards. Dodge it by
  // jumping the footpath, or eat a puncture.
  _spawnRoadblock(playerPos, playerVehicle) {
    const vel = playerVehicle.vel;
    if (vel.length() < 6) return;
    const ahead = this._tmpA.copy(playerPos).addScaledVector(vel, 65 / vel.length());
    const span = roads[roads.length - 1];
    let bestX = roads[0], bestZ = roads[0];
    for (const r of roads) {
      if (Math.abs(r - ahead.x) < Math.abs(bestX - ahead.x)) bestX = r;
      if (Math.abs(r - ahead.z) < Math.abs(bestZ - ahead.z)) bestZ = r;
    }
    const vertical = Math.abs(bestX - ahead.x) <= Math.abs(bestZ - ahead.z);

    const g = new THREE.Group();
    const boardMat = new THREE.MeshStandardMaterial({ map: barrierBoardTexture() });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x2c3138 });
    const flagMat = new THREE.MeshStandardMaterial({ color: 0xd62828, emissive: 0xd62828, emissiveIntensity: 0.35 });

    // Spike strip across the full road width (local z = along the road).
    // s24: the old 10cm x 1.1m beam with 22cm cones read as a black sawtooth
    // girder lying on the zebra crossing. Real spike strips are LOW.
    const strip = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.05, 0.8), darkMat);
    strip.position.y = 0.025;
    g.add(strip);
    const spikeGeo = new THREE.ConeGeometry(0.045, 0.15, 5);
    for (let i = 0; i < 16; i++) {
      const s = new THREE.Mesh(spikeGeo, darkMat);
      s.position.set(-4.7 + i * 0.63, 0.12, (Math.random() - 0.5) * 0.4);
      g.add(s);
    }
    // Warning boards on both footpath edges, flags on top
    for (const sx of [-(ROAD_HALF + 1), ROAD_HALF + 1]) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 0.12), boardMat);
      board.position.set(sx, 0.85, 0);
      board.castShadow = true;
      g.add(board);
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.1), darkMat);
      legL.position.set(sx - 0.9, 0.42, 0);
      const legR = legL.clone();
      legR.position.x = sx + 0.9;
      g.add(legL, legR);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.04), flagMat);
      flag.position.set(sx, 1.55, 0);
      g.add(flag);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 5), darkMat);
      mast.position.set(sx, 1.3, -0.15);
      g.add(mast);
    }

    // Two constables man the boards (s24: nothing said POLICE — the bare
    // strip + boards read as road works; a random cloneChar even rolled a
    // woman in a purple dress, judged as a bystander). Fixed male char, ALL
    // cloth forced to one navy so both read as matching uniform.
    this._constableRigs = [];
    for (const sx of [-(ROAD_HALF + 0.4), ROAD_HALF + 0.4]) {
      const { model, rig } = navyConstable();
      model.position.set(sx, 0, -1.6);
      model.rotation.y = Math.PI + (sx < 0 ? -0.35 : 0.35);
      g.add(model);
      this._constableRigs.push(rig);
    }

    let cx = vertical ? bestX : THREE.MathUtils.clamp(ahead.x, -span, span);
    let cz = vertical ? THREE.MathUtils.clamp(ahead.z, -span, span) : bestZ;
    // s31 carry-forward: a block computed near the temple square lands in the
    // middle of the market stalls — fully occluded from the approach and
    // unreadable as a roadblock. Push it past the plaza edge along the road,
    // staying on the side the player is coming from.
    if (this.plazaCenter) {
      const pz = this.plazaCenter.z, px = this.plazaCenter.x;
      const R = 32;
      if (vertical && Math.abs(cx - px) < R && Math.abs(cz - pz) < R) {
        cz = pz + (ahead.z >= pz ? R : -R);
      } else if (!vertical && Math.abs(cz - pz) < R && Math.abs(cx - px) < R) {
        cx = px + (ahead.x >= px ? R : -R);
      }
    }
    g.position.set(cx, 0, cz);
    if (!vertical) g.rotation.y = Math.PI / 2;
    this.scene.add(g);
    this.roadblock = { group: g, cx, cz, vertical, hit: false, age: 0 };
  }

  _removeRoadblock() {
    if (!this.roadblock) return;
    this.scene.remove(this.roadblock.group);
    this.roadblock = null;
    this._constableRigs = [];
    this.rbCooldown = RB_COOLDOWN;
  }

  _updateRoadblock(dt, playerPos, playerVehicle) {
    if (!this.roadblock) {
      this.rbCooldown -= dt;
      if (
        this.rbCooldown <= 0 && this.stars >= RB_MIN_STARS && playerVehicle &&
        !playerVehicle.wrecked && playerVehicle.vel.length() > 6
      ) {
        this._spawnRoadblock(playerPos, playerVehicle);
      }
      return;
    }
    const rb = this.roadblock;
    rb.age += dt;
    const dx = playerPos.x - rb.cx;
    const dz = playerPos.z - rb.cz;
    const inX = Math.abs(rb.vertical ? dx : dz) < ROAD_HALF + 0.4;
    const inZ = Math.abs(rb.vertical ? dz : dx) < 1.0;
    if (!rb.hit && playerVehicle && inX && inZ && playerVehicle.speed > 10) {
      rb.hit = true;
      playerVehicle.puncture = 6;
      if (this.onRoadblockHit) this.onRoadblockHit();
    }
    if (rb.age > (rb.hit ? RB_HIT_LINGER : RB_LIFETIME)) this._removeRoadblock();
    for (const rig of this._constableRigs) rig.update(dt);
  }

  update(dt, playerPos, playerVehicle) {
    this._time += dt;
    this.lastCrime += dt;

    // Wanted decay
    if (this.wanted > 0 && this.lastCrime > DECAY_DELAY) {
      let near = false;
      for (const c of this.cruisers) {
        if (c.pos.distanceTo(playerPos) < EVADE_DIST * 0.6) { near = true; break; }
      }
      if (!near) {
        const before = this.stars;
        this.wanted = Math.max(0, this.wanted - DECAY_RATE * dt);
        if (this.stars !== before && this.onWantedChange) this.onWantedChange(this.stars);
      }
    }

    // Manage fleet size (the held busted cruiser is exempt from retirement)
    const want = this.stars > 0 ? this.stars * CRUISERS_PER_STAR + 1 : 0;
    while (this.cruisers.length < want) {
      if (!this._spawnCruiser(playerPos)) break;
    }
    while (this.cruisers.length > want) {
      const v = [...this.cruisers].reverse().find((c) => c !== this.bustedCruiser);
      if (!v) break; // only the held cruiser remains
      this._retireCruiser(v);
    }

    // Busted beat: hold the arrest tableau, then clear the street
    if (this.bustedSeq > 0) {
      this.bustedSeq -= dt;
      const c = this.bustedCruiser;
      if (c) {
        c.speed = 0;
        c.vel.set(0, 0, 0);
        if (c.lightbar) {
          const on = Math.floor(this._time * 5) % 2 === 0;
          c.lightbar[0].material.emissiveIntensity = on ? 1.6 : 0.1;
          c.lightbar[1].material.emissiveIntensity = on ? 0.1 : 1.6;
        }
      }
      for (const { rig } of this._bustedRigs) rig.update(dt);
      if (this.bustedSeq <= 0) {
        if (c) this._retireCruiser(c);
        this.bustedCruiser = null;
        for (const { model } of this._bustedRigs) this.scene.remove(model);
        this._bustedRigs = [];
      }
    }

    // Siren
    const siren = this.stars > 0;
    if (siren !== this.sirenOn) {
      this.sirenOn = siren;
      this.audio.setSiren(siren);
    }

    // Nakabandi roadblocks at high heat
    this._updateRoadblock(dt, playerPos, playerVehicle);

    // Chase behaviour + busted check
    let closest = Infinity;
    let closestCruiser = null;
    for (const c of [...this.cruisers]) {
      if (c.wrecked) { this._retireCruiser(c); continue; }
      if (c === this.bustedCruiser) continue; // held for the busted beat
      const d = this._chase(c, dt, playerPos, playerVehicle);
      if (d < closest) { closest = d; closestCruiser = c; }
    }

    // Siren loudness/pan follow the closest cruiser (timer-free LFO handles
    // the wail; JS timers are throttled in background tabs / busy frames).
    if (this.sirenOn && closestCruiser && this.audio.updateSirenMix) {
      let pan = 0;
      const heading = playerVehicle ? playerVehicle.mesh.rotation.y : null;
      if (heading !== null && closest > 1) {
        const dx = closestCruiser.pos.x - playerPos.x;
        const dz = closestCruiser.pos.z - playerPos.z;
        // right-vector = (cos h, -sin h) for forward (sin h, cos h)
        pan = Math.max(-1, Math.min(1, (dx * Math.cos(heading) - dz * Math.sin(heading)) / closest));
      }
      this.audio.updateSirenMix(closest, pan);
    }

    // Busted: on foot, wanted, and a cruiser has you cornered
    if (!playerVehicle && this.stars > 0 && this.bustedSeq <= 0) {
      const cornered = closest < 4.5 && (closestCruiser ? closestCruiser.speed < 4 : false);
      this.bustedTimer = cornered ? this.bustedTimer + dt : 0;
      if (this.bustedTimer > 1.6) {
        this.bustedTimer = 0;
        const fine = Math.floor((this.getCash ? this.getCash() : 0) * 0.5);
        this.wanted = 0;
        if (this.onWantedChange) this.onWantedChange(0);
        if (this.onBusted) this.onBusted(fine);
        // s40: keep the arresting cruiser + a constable on scene for the
        // beat (the old version popped every cruiser the instant the toast
        // fired — the arrest read as nothing).
        for (const c of [...this.cruisers]) {
          if (c !== closestCruiser) this._retireCruiser(c);
        }
        if (closestCruiser) {
          this.bustedCruiser = closestCruiser;
          closestCruiser.speed = 0;
          closestCruiser.vel.set(0, 0, 0);
          const side = new THREE.Vector3(
            Math.cos(closestCruiser.heading), 0, -Math.sin(closestCruiser.heading)
          );
          const dir = this._tmpA.copy(playerPos).sub(closestCruiser.pos).setY(0).normalize();
          const spot = closestCruiser.pos.clone().addScaledVector(dir, 2.2).addScaledVector(side, 1.4);
          const { model: copModel, rig } = navyConstable();
          copModel.position.copy(spot);
          copModel.lookAt(playerPos.x, 0, playerPos.z);
          this.scene.add(copModel);
          this._bustedRigs.push({ model: copModel, rig });
          this.bustedSeq = 3.5;
        }
      }
    } else {
      this.bustedTimer = 0;
    }

    return { closest, stars: this.stars };
  }
}

export { MAX_WANTED };

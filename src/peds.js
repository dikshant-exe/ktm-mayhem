import * as THREE from 'three';
import { Assets } from './assets.js';
import { roads, ROAD_HALF, GRID_N, SPACING, collideCircle } from './city.js';

// Sidewalk life: rigged pedestrians strolling the footpaths and an animated
// street dog. Peds scatter (and switch to a run clip) when a horn blares or
// a vehicle bears down on them.

const SIDEWALK = ROAD_HALF + 1.1;
// Temple-square centre (same formula as city.js — between the middle roads)
const PLAZA = roads[Math.floor(roads.length / 2)] + SPACING / 2;
const PLAZA_R = 15; // stroll radius inside the temple square

// s74 CLOTHING UNIFORMITY (s73 crowd_18m verdict: "army of white/blue
// t-shirts"): the 6-template Quaternius pool leans hard on white and blue
// tops, so every crowd resolved as one washed-out uniform. Per-ped tint of
// the Shirt/Dress materials (materials are deep-cloned per ped, safe) from
// Kathmandu street colours — women's kurti/sari brights, men's muted shirt
// tones — with brightness jitter so adjacent same-hue peds don't twin.
const KURTA = [0x8c2f39, 0xc46a1b, 0x2e6d64, 0xa83a5a, 0x3f6b35, 0xd99b2b, 0x7a4a8c, 0xb5527a, 0x27698c];
const SHIRT = [0x6b5a3e, 0x7a3430, 0x3e5a48, 0x846a4a, 0x4a4a5e, 0x96502e, 0x5e6b46, 0x6e3d5c, 0x38566b, 0x9c8a54];
// s76 CROWD VERDICT: 3 of 9 KURTA entries sat in the magenta/purple/pink
// family, so every plaza crowd clustered into adjacent purple+rose pairs
// (s76_crowd_12m). Rebalanced with the tones real Thamel crowds actually
// carry — pale/cream kurtis are everywhere and they break up the brights —
// and the shirt pool gains the pale shirt + charcoal every street has.
KURTA.push(0xddc9a3, 0xe8e2d4, 0x9c3d2e, 0x557a6c); // cream, pale, brick, sage
SHIRT.push(0xd8d0be, 0x3a3f4a); // pale, charcoal
function tintClothes(model) {
  model.traverse((o) => {
    if (!(o.isMesh || o.isSkinnedMesh)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!/^(Shirt|Dress)/.test(m.name || '') || !m.color) continue;
      const pool = /^Dress/.test(m.name || '') ? KURTA : (Math.random() < 0.3 ? KURTA : SHIRT);
      const c = new THREE.Color(pool[Math.floor(Math.random() * pool.length)]);
      c.multiplyScalar(0.82 + Math.random() * 0.36); // SRGB-space jitter is fine for flat cloth
      m.color.copy(c);
    }
  });
}

class Ped {
  // `core` peds haunt the central Thamel streets; others roam anywhere.
  // `plaza` peds wander the temple square instead of the sidewalks — the
  // hero space used to read dead because nobody ever set foot on it.
  constructor(scene, obstacles, core = false, plaza = false, kora = false, tile = null) {
    const { scene: model, rig } = Assets.cloneChar();
    this.model = model;
    this.rig = rig;
    tintClothes(this.model); // s74: before the emissive pass below — it copies the tinted colour
    this.model.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) o.castShadow = true; });
    scene.add(this.model);
    this.obstacles = obstacles;
    this.core = core;
    this.plaza = plaza;
    this.kora = kora;
    this.tile = tile; // s44 edge-tile home stretch (non-core, non-plaza)
    // Pilgrims hold their own circuit radius between the plinth (~8m) and
    // the square's mid apron; each walks the whole day at their own pace.
    this.koraR = 10.5 + Math.random() * 3.2;
    this.koraA = Math.random() * Math.PI * 2;
    this.koraSp = (0.55 + Math.random() * 0.6) / this.koraR; // rad/s

    // Spawn on a random sidewalk, walking along its road
    this._newRoute(true);
    this.speed = 1.1 + Math.random() * 0.9;
    this.fleeTimer = 0;
    this.fleeDir = new THREE.Vector3();
    this.hitCd = 0;
    // Window-shopping pause: road peds stop for a few seconds now and then
    // (a street where everyone marches nonstop reads as a conveyor belt)
    this.pause = 0;
    // s55 night cloth lift (the s53 giver / s54 dog-cow class, people
    // edition — the largest night population never got it): with the street
    // lamps the only light, a ped's cloth read as a black lump away from a
    // pool. Cloth mats carry their own colour as emissive, dialled in
    // update() from the nightFactor. Skin/hair/eyes stay untouched — a lit
    // face would read as a lamp.
    this._cloth = [];
    this.model.traverse((o) => {
      if (!(o.isMesh || o.isSkinnedMesh)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!/^(Shirt|Dress|Pants)/.test(m.name || '')) continue;
        if (m.emissive) { m.emissive.copy(m.color); this._cloth.push(m); }
      }
    });
    this.rig.play('Walk', { fade: 0 });
  }

  _newRoute(randomPos = false) {
    if (this.kora) {
      this.pos = new THREE.Vector3(
        PLAZA + Math.cos(this.koraA) * this.koraR, 0,
        PLAZA + Math.sin(this.koraA) * this.koraR);
      // a increasing walks CLOCKWISE from above (a=0 -> +x, a=90° -> +z);
      // tangent velocity is (-sin a, cos a) and heading h must satisfy
      // (sin h, cos h) = (-sin a, cos a) -> h = -a.
      this.heading = -this.koraA;
      return;
    }
    if (this.plaza) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * PLAZA_R * 0.8;
      this.pos = new THREE.Vector3(PLAZA + Math.cos(a) * r, 0, PLAZA + Math.sin(a) * r);
      this.heading = Math.random() * Math.PI * 2;
      // s44: this branch used to leave vertical/dir/minA/maxA unset — the
      // update loop then integrated sp * undefined = NaN and every plaza
      // walker silently NaN'd out of the world until the next reposition.
      this.vertical = Math.random() < 0.5;
      this.dir = Math.random() < 0.5 ? 1 : -1;
      this.minA = PLAZA - PLAZA_R;
      this.maxA = PLAZA + PLAZA_R;
      return;
    }
    this.vertical = Math.random() < 0.5;
    // Central roads bordering the Thamel blocks
    const central = [roads[GRID_N - 1], roads[GRID_N], roads[GRID_N + 1]];
    // s44 HOME STRETCH: every road ped claims a stretch of sidewalk and
    // walks back and forth inside it (re-anchoring occasionally). Uniform
    // spread reads empty no matter the count — a 120m street view catches
    // ~1 ped at 1/84m; clustered home spans put whole GROUPS into view, and
    // gaps between them read as quiet blocks, which is how real streets
    // distribute anyway. Core peds anchor across the Thamel stretch; edge
    // peds anchor inside their assigned tile so every outer street has
    // people.
    const A0 = roads[0], A1 = roads[roads.length - 1];
    if (!this.anchor || (this.core ? Math.random() < 0.3 : Math.random() < 0.2)) {
      if (this.tile) {
        // Wide home spans (~110-170m, overlapping the neighbouring tile) —
        // the v1 probe showed tight ±20-36m clusters read as one dot in a
        // view between tiles; continuous coverage is what a street needs.
        // Orientation comes from the tile: a tile IS a road segment.
        this.anchor = {
          line: this.tile.line,
          vertical: this.tile.vertical,
          along: this.tile.along + (Math.random() - 0.5) * 24,
          // s56: span 38-64 (was 55-85 over a 153m third) — a 100m street
          // view must actually catch the cluster; too-wide spans put 1 ped
          // in frame and read as nobody home.
          span: 38 + Math.random() * 26,
        };
      } else {
        this.anchor = {
          line: central[Math.floor(Math.random() * central.length)],
          vertical: Math.random() < 0.5,
          along: this.core ? -85 + Math.random() * 170 : A0 + Math.random() * (A1 - A0),
          span: this.core ? 40 + Math.random() * 45 : 30 + Math.random() * 30,
        };
      }
    }
    const minA = Math.max(A0, this.anchor.along - this.anchor.span);
    const maxA = Math.min(A1, this.anchor.along + this.anchor.span);
    this.minA = minA;
    this.maxA = maxA;
    const line = this.anchor.line;
    this.vertical = this.anchor.vertical;
    const side = Math.random() < 0.5 ? -1 : 1;
    const off = line + side * SIDEWALK;
    this.dir = Math.random() < 0.5 ? 1 : -1;
    const along = minA + Math.random() * (maxA - minA);
    if (this.vertical) {
      this.pos = new THREE.Vector3(off, 0, randomPos ? along : (this.dir > 0 ? minA : maxA));
    } else {
      this.pos = new THREE.Vector3(randomPos ? along : (this.dir > 0 ? minA : maxA), 0, off);
    }
  }

  scatterFrom(pos) {
    if (this.fleeTimer > 0) return;
    this.fleeTimer = 1.4 + Math.random() * 0.8;
    const away = this.pos.clone().sub(pos);
    away.y = 0;
    if (away.lengthSq() < 0.01) away.set(1, 0, 0);
    this.fleeDir.copy(away.normalize());
  }

  update(dt, night = 0) {
    this.hitCd = Math.max(0, this.hitCd - dt);
    let vx, vz;
    if (this.fleeTimer > 0) {
      this.fleeTimer -= dt;
      vx = this.fleeDir.x * 4.2;
      vz = this.fleeDir.z * 4.2;
      // Face away from threat
      this.model.rotation.y = Math.atan2(vx, vz);
      this.rig.play('Run');
    } else if (this.kora) {
      // Pilgrim circuit: hold radius, drift along the ring, gently relax
      // back onto the worn path when nudged off it by collisions.
      const px0 = this.pos.x - PLAZA, pz0 = this.pos.z - PLAZA;
      const r0 = Math.hypot(px0, pz0) || 0.001;
      // After a flee (or a collision shove) resync the circuit angle to
      // where the ped actually stands — otherwise they snap-teleport back.
      const a0 = Math.atan2(pz0, px0);
      let d = a0 - this.koraA;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) > 0.5 || Math.abs(r0 - this.koraR) > 1.5) this.koraA = a0;
      this.koraA += this.koraSp * dt;
      const px = this.pos.x - PLAZA, pz = this.pos.z - PLAZA;
      const r = Math.hypot(px, pz) || 0.001;
      const err = this.koraR - r;
      // relax radius toward the ring at ~0.5 m/s of correction
      const nr = r + THREE.MathUtils.clamp(err, -0.5 * dt, 0.5 * dt);
      const cs = Math.cos(this.koraA), sn = Math.sin(this.koraA);
      this.pos.x = PLAZA + cs * nr;
      this.pos.z = PLAZA + sn * nr;
      this.heading = -this.koraA;
      this.model.rotation.y = this.heading;
      this.rig.play('Walk', { speed: THREE.MathUtils.clamp(this.koraSp * this.koraR / 1.4, 0.5, 1.1) });
      vx = vz = 0; // position driven directly above
    } else if (this.pause > 0 && !this.plaza) {
      // Window-shopping pause — stand still, look around
      this.pause -= dt;
      vx = vz = 0;
      this.rig.play('Idle');
    } else if (this.plaza) {
      // Temple-square stroll: gentle meander, stop to look at the stupa
      if (this.pause > 0) {
        this.pause -= dt;
        vx = vz = 0;
        this.rig.play('Idle');
      } else {
        const sp = this.speed * 0.8;
        this.heading += (Math.random() - 0.5) * dt * 1.6;
        vx = Math.sin(this.heading) * sp;
        vz = Math.cos(this.heading) * sp;
        this.model.rotation.y = this.heading;
        this.rig.play('Walk', { speed: 0.9 });
        if (Math.random() < dt * 0.22) this.pause = 1.5 + Math.random() * 4;
      }
      // Steer back toward the square if wandering out of it
      const dx = this.pos.x - PLAZA, dz = this.pos.z - PLAZA;
      if (Math.abs(dx) > PLAZA_R || Math.abs(dz) > PLAZA_R) {
        this.heading = Math.atan2(-dx, -dz);
      }
    } else {
      const sp = this.speed;
      if (this.vertical) { vx = 0; vz = sp * this.dir; }
      else { vx = sp * this.dir; vz = 0; }
      this.model.rotation.y = this.vertical ? (this.dir > 0 ? 0 : Math.PI) : (this.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      this.rig.play('Walk', { speed: THREE.MathUtils.clamp(sp / 1.4, 0.8, 1.5) });
      // Turn around at the ends of the ped's own stretch. s44: this was a
      // hard ±85 for EVERYONE while the city had grown to ±230 — the outer
      // 160m of the map was systematically drained of foot life (the
      // census at (0,-120) held 2-3 peds no matter how many spawned).
      const a = this.vertical ? this.pos.z : this.pos.x;
      if (a > this.maxA) this.dir = -1;
      else if (a < this.minA) this.dir = 1;
      // Randomly switch routes at intersections; occasionally just stop and
      // window-shop for a few seconds
      if (Math.random() < dt * 0.06) this._newRoute(true);
      if (Math.random() < dt * 0.05) this.pause = 1.5 + Math.random() * 4.5;
    }

    this.pos.x += vx * dt;
    this.pos.z += vz * dt;
    collideCircle(this.pos, 0.45, this.obstacles);
    const lim = roads[roads.length - 1] - 6;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, -lim, lim);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, -lim, lim);

    this.rig.update(dt);
    const k = 0.04 + night * 0.24;
    for (const m of this._cloth) m.emissiveIntensity = k;
    this.model.position.copy(this.pos);
  }
}

// The classic Kathmandu street dog — animated Quaternius dog, wandering,
// napping, and bolting when you bear down on it.
class Dog {
  constructor(scene, obstacles = null) {
    const { scene: model, rig } = Assets.cloneAnimal('Dog');
    this.model = model;
    this.rig = rig;
    this.obstacles = obstacles; // s54: dogs now get facade push-out (they
    // never collided with anything — walked straight through buildings)
    // s54 night lift (s53 giver fix class): the dog read as a black lump on
    // night streets. Coat-colour emissive, dialled in update().
    this._coat = [];
    this.model.traverse((o) => {
      if (!(o.isMesh || o.isSkinnedMesh)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!/^(Main|Main_Light|Muzzle|Hooves|Nose|Ear)/.test(m.name || '')) continue;
        if (m.emissive) { m.emissive.copy(m.color); this._coat.push(m); }
      }
    });
    this.model.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) o.castShadow = true; });
    scene.add(model);
    // s54: spawn on ROAD LINES across the whole city — the s44 pass fixed
    // this class for cows (and the dog clamp) but left the dog spawn at the
    // pre-expansion ±120, so outer-ring streets (±215) never had a dog.
    const _lim = roads[roads.length - 1];
    const _line = roads[Math.floor(Math.random() * roads.length)] + (Math.random() - 0.5) * ROAD_HALF;
    const _along = (Math.random() - 0.5) * 2 * (_lim - 10);
    const _vert = Math.random() < 0.5;
    this.pos = new THREE.Vector3(_vert ? _line : _along, 0, _vert ? _along : _line);
    this.heading = Math.random() * Math.PI * 2;
    this.speed = 0;
    this.idleTimer = Math.random() * 4;
    this.fleeTimer = 0;
    this.rig.play('Idle', { fade: 0 });
  }

  scatterFrom(pos) {
    this.fleeTimer = 1.6;
    const away = this.pos.clone().sub(pos);
    away.y = 0;
    if (away.lengthSq() > 0.01) this.heading = Math.atan2(away.x, away.z);
  }

  update(dt, night = 0) {
    if (this.fleeTimer > 0) {
      this.fleeTimer -= dt;
      this.speed = 5.5;
      this.rig.play('Gallop', { speed: 1.2 });
    } else if (this.idleTimer > 0) {
      this.idleTimer -= dt;
      this.speed = 0;
      this.rig.play('Idle');
    } else {
      this.speed = 1.4;
      this.heading += (Math.random() - 0.5) * dt * 2;
      if (Math.random() < dt * 0.2) this.idleTimer = 1 + Math.random() * 4;
      this.rig.play('Walk');
    }
    this.pos.x += Math.sin(this.heading) * this.speed * dt;
    this.pos.z += Math.cos(this.heading) * this.speed * dt;
    if (this.obstacles) collideCircle(this.pos, 0.45, this.obstacles);
    // s44: ±140 clamp was stale after the 11x11 growth — dogs never reached
    // the outer ring.
    const dl = roads[roads.length - 1] - 6;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, -dl, dl);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, -dl, dl);

    this.rig.update(dt);
    const k = 0.03 + night * 0.2;
    for (const m of this._coat) m.emissiveIntensity = k;
    this.model.position.copy(this.pos);
    this.model.rotation.y = this.heading;
  }
}

export class Peds {
  constructor(scene, obstacles, count = 16, dogs = 6) {
    this.peds = [];
    this.dogs = [];
    this.obstacles = obstacles;
    // ~12% of the crowd strolls the temple square instead of sidewalks;
    // most of those are KORA PILGRIMS — an orderly clockwise circuit around
    // the stupa (fb1 evidence: the hero square read as an empty brick apron
    // with people drifting aimlessly; a real kora is a flowing circle).
    const plazaCount = Math.max(4, Math.round(count * 0.12));
    const koraCount = Math.max(3, Math.round(plazaCount * 0.6));
    // s44 EDGE TILES: the outer districts read DEAD in every street shot —
    // census 1-9 peds per 60m circle vs 37-64 central, no parked cars, dogs
    // and cows clamped out by stale ±140 bounds. Uniform spread can't fix a
    // 120m street view catching ~1 ped, so the edge crowd is TILED: every
    // outer road splits into 3 ~160m tiles, each tile owns a small crowd
    // walking a ±(20-36m) home span. A view down any outer street now
    // catches a group, and the gaps read as quiet blocks — real street
    // rhythm. Only peds within 100m of the camera skin/render, so the cost
    // of the larger crowd is memory, not frames.
    const tiles = [];
    const A0 = roads[0], A1 = roads[roads.length - 1];
    for (let ri = 0; ri < roads.length; ri++) {
      if (ri < GRID_N - 1 || ri > GRID_N + 1) {
        // s56: 3 crowd centres per outer road (was 2) — the legal-camera
        // census still read the outer streets dead (10 peds within 60m of an
        // edge road vs 88 central; the whole street view caught nobody).
        for (let k = 0; k < 3; k++) {
          // orientation FIXED per tile: a tile is a segment of ONE road
          // (vertical x=line or horizontal z=line). v1 let each ped choose
          // an orientation, so half of every tile's crowd walked off across
          // town perpendicular to the road the tile lives on — the corridor
          // census halved.
          const c = A0 + (A1 - A0) * ((k + 0.5) / 3);
          tiles.push({ line: roads[ri], along: c, vertical: true });
          tiles.push({ line: roads[ri], along: c, vertical: false });
        }
      }
    }
    // s56: core share 0.42 -> 0.38 — the extra tile peds come out of the
    // centre crowd, which reads busy at 88-near vs the edge's 10.
    const coreCount = Math.max(4, Math.round((count - plazaCount) * 0.38));
    let ti = 0;
    for (let i = 0; i < count; i++) {
      const plaza = i < plazaCount;
      const kora = plaza && i < koraCount;
      const core = i >= plazaCount && i < plazaCount + coreCount;
      const tile = (!plaza && !core) ? tiles[ti++ % tiles.length] : null;
      this.peds.push(new Ped(scene, obstacles, core, plaza, kora, tile));
    }
    for (let i = 0; i < dogs; i++) this.dogs.push(new Dog(scene, obstacles));
    this.onPedBump = null; // () => void
  }

  // Horn blare / explosion near pos
  scare(pos, radius = 14) {
    for (const p of this.peds) {
      if (p.pos.distanceTo(pos) < radius) p.scatterFrom(pos);
    }
    for (const d of this.dogs) {
      if (d.pos.distanceTo(pos) < radius) d.scatterFrom(pos);
    }
  }

  update(dt, time, playerPos, playerSpeed, night = 0) {
    for (const p of this.peds) {
      const d2 = (p.pos.x - playerPos.x) ** 2 + (p.pos.z - playerPos.z) ** 2;
      // Far peds: skip skinning + rendering entirely (walk continues on
      // resume; routes keep them sane when they come back into range)
      const vis = d2 < 100 * 100;
      if (p.model.visible !== vis) p.model.visible = vis;
      if (!vis) continue;
      // Fast vehicle bearing down -> jump aside
      if (playerSpeed > 8 && d2 < 4.5 * 4.5 && p.fleeTimer <= 0) {
        p.scatterFrom(playerPos);
      }
      p.update(dt, night);
    }
    for (const d of this.dogs) {
      const vis = d.pos.distanceToSquared(playerPos) < 100 * 100;
      if (d.model.visible !== vis) d.model.visible = vis;
      if (!vis) continue;
      if (playerSpeed > 10 && d.pos.distanceTo(playerPos) < 4) d.scatterFrom(playerPos);
      d.update(dt, night);
    }
  }

  // Push player out of peds; returns bumped ped (for comedy + small heat)
  collidePlayer(playerPos, playerRadius) {
    for (const p of this.peds) {
      const dx = playerPos.x - p.pos.x;
      const dz = playerPos.z - p.pos.z;
      const rr = 0.5 + playerRadius;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && p.hitCd <= 0) {
        const d = Math.sqrt(d2) || 0.01;
        playerPos.x = p.pos.x + (dx / d) * rr;
        playerPos.z = p.pos.z + (dz / d) * rr;
        p.hitCd = 1.2;
        p.scatterFrom(playerPos);
        return p;
      }
    }
    return null;
  }
}

import * as THREE from 'three';
import { roads, SPACING, ROAD_HALF } from './city.js';
import { markerDiscTexture } from './missions.js';
import { Assets } from './assets.js';

// Story mode: an original comedy-crime campaign.
//
// Cast (all fictional):
//   Baa          — Kaju's long-suffering father, chai stall owner
//   Ratna Dai    — the momo black-marketeer with a heart of brass
//   Lakpa        — trekking-guide hustler, always out of time
//   Bhimsen      — scrap-yard kingpin, speaks mostly in engine metaphors
//
// Mission chain mixes driving, jacking, speed runs, wanted-level survival
// and wrecking, ending with Kaju crowned Kathmandu's most lovable menace.

function pointNearRoad(px, pz, off = ROAD_HALF + 3) {
  // Snap a rough point to the nearest road edge
  let best = null, bestD = Infinity;
  for (const r of roads) {
    const d = Math.abs(px - r);
    if (d < bestD) { bestD = d; best = { x: r + off, z: pz, v: true }; }
    const d2 = Math.abs(pz - r);
    if (d2 < bestD) { bestD = d2; best = { x: px, z: r + off, v: false }; }
  }
  return best;
}

// Shared vertical-fade texture so marker beams glow instead of reading as
// flat pasted rectangles at distance.
let beamAlpha = null;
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
  return new THREE.CanvasTexture(c);
}

function marker(color) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.5, 0.16, 8, 24),
    new THREE.MeshToonMaterial({ color })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.3;
  g.add(ring);
  // Painted ground target (s25): the day-dimmed ring/beam/icon were
  // invisible past 30m — same fix class as missions.js.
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
      color, transparent: true, opacity: 0.18, alphaMap: beamAlpha,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false,
    })
  );
  beam.position.y = 2.0;
  g.add(beam);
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
  return g;
}

// Mission definitions. Types: goto | deliver | jack | speed | survive | wreck
const STORY = [
  {
    id: 'chai-run', giver: 'Baa', spot: pointNearRoad(-20, 26),
    line: 'Kaju, beta! Three kettle-fuls of chai, and the mayor\'s office is thirsty. Don\'t spill your own dignity this time.',
    objective: 'Deliver chai to the office across town',
    type: 'deliver', reward: 200, limit: 75,
  },
  {
    id: 'momo-justice', giver: 'Ratna Dai', spot: pointNearRoad(30, -60),
    line: 'Nephew of my chai-wallah! My momo van \'disappeared\'. Borrow me one tempo — a FRESH one — and I\'ll remember it.',
    objective: 'Jack a tempo and keep it moving',
    type: 'jack', kind: 'tempo', reward: 300,
  },
  {
    id: 'gear-up', giver: 'Lakpa', spot: pointNearRoad(-70, 90),
    line: 'Tourists landed early! Get my gear box to Thamel-gate before they finish their selfie. RUN!',
    objective: 'Reach the gear drop before the timer',
    type: 'goto', reward: 350, limit: 45,
  },
  {
    id: 'hot-wheels', giver: 'Ratna Dai', spot: pointNearRoad(80, 40),
    line: 'Advertise the momo van! Fly past the thana (police station) so fast they only get a blur and a smell of buff momo.',
    objective: 'Hit 75 km/h to bluff the police',
    type: 'speed', kmh: 75, reward: 400,
  },
  {
    id: 'inspection-day', giver: 'Bhimsen', spot: pointNearRoad(-100, -100),
    line: 'Scrap needs customers, Kaju. Stir up two stars of trouble and stay free for a minute. Advertising, basically.',
    objective: 'Reach 2+ wanted stars and survive 45s',
    type: 'survive', stars: 2, seconds: 45, reward: 500,
  },
  {
    id: 'big-marathon', giver: 'Lakpa', spot: pointNearRoad(100, -20),
    line: 'Three checkpoints. One clock. Zero excuses. The trekking season waits for NOBODY.',
    objective: 'Hit all 3 checkpoints in time',
    type: 'race', reward: 600, limit: 90,
  },
  {
    id: 'grand-mayhem', giver: 'Bhimsen', spot: pointNearRoad(-30, 110),
    line: 'Last job, Kaju. My scrap yard is empty and my heart is hungry. Show Kathmandu what a scooter boy can do.',
    objective: 'Wreck 3 vehicles',
    type: 'wreck', count: 3, reward: 1000,
  },
];

// Giver identities (s52): "Meet Baa" used to spawn a bare marker ring —
// the dialog spoke from the void, no NPC existed anywhere. Each giver now
// stands at their spot on the Idle rig, cloth-tinted to a signature colour
// (the s24 constable trick: warm skin survives the filter, everything
// else is forced to the cloth colour).
const GIVER_LOOKS = {
  'Baa':        { template: 'Male_Shirt',    cloth: 0x6e4f30 }, // kurta brown
  'Ratna Dai':  { template: 'Female_Casual', cloth: 0x8a2f2f }, // momo-maroon sari
  'Lakpa':      { template: 'Male_Casual',   cloth: 0xc9681f }, // trekking orange
  'Bhimsen':    { template: 'Male_Casual',   cloth: 0x51606e }, // scrap-king slate (0x37414c read as a black lump)
};

export class Story {
  constructor(scene, obstacles = []) {
    this.scene = scene;
    this.obstacles = obstacles;   // city footprints {x, z, hw, hz} — s52
    this.idx = 0;                 // story progress
    this.state = 'to-giver';      // to-giver | dialog | active | done
    this.markerGiver = marker(0xffc94d);
    this.markerGoal = marker(0x4caf50);
    this.markerGoal.visible = false;
    scene.add(this.markerGiver, this.markerGoal);
    this.onDialog = null;         // (giver, line) => void
    this.onDialogEnd = null;
    this.onObjective = null;      // (text) => void
    this.onReward = null;         // (amount, missionId) => void
    this.onEvent = null;          // ('jack'|'wreck', info) => void — fed by main
    this._dialogTimer = 0;
    this._surviveTimer = 0;
    this._racePts = [];
    this._raceIdx = 0;
    this._rigs = [];              // giver Idle rigs, ticked in update()
    this._giverModel = null;
    this._giverCloth = [];        // cloth mats — night emissive dial in update()
    this._placeGiver();
    this._time = 0;
  }

  _def() { return STORY[Math.min(this.idx, STORY.length - 1)]; }

  // True if (x,z) sits inside an obstacle footprint with pad clearance.
  _inObstacle(x, z, pad) {
    for (const o of this.obstacles) {
      if (Math.abs(x - o.x) < o.hw + pad && Math.abs(z - o.z) < o.hz + pad) return true;
    }
    return false;
  }

  // Slide a blocked spot toward the road (then ring-search) until clear —
  // s52: chapter 0's giver marker spawned INSIDE Baa's chai stall (day and
  // night shots showed zero gold; the spot formula ignores occupied ground).
  _clearSpot(x, z, dirx, dirz) {
    if (!this._inObstacle(x, z, 1.6)) return [x, z];
    for (let d = 0.75; d <= 14; d += 0.75) {
      if (!this._inObstacle(x + dirx * d, z + dirz * d, 1.6)) return [x + dirx * d, z + dirz * d];
      if (!this._inObstacle(x - dirx * d, z - dirz * d, 1.6)) return [x - dirx * d, z - dirz * d];
    }
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      const px = x + Math.cos(ang) * 4, pz = z + Math.sin(ang) * 4;
      if (!this._inObstacle(px, pz, 1.6)) return [px, pz];
    }
    return [x, z]; // give up — better a buried marker than a crash
  }

  // Unit vector from a spot toward its nearest road centreline (the axis
  // that ISN'T on the road line is the offset axis).
  _roadDir(x, z) {
    let best = { d: Infinity, ax: 'x', s: 1 };
    for (const r of roads) {
      const dx = Math.abs(x - r);
      if (dx < best.d) best = { d: dx, ax: 'x', s: Math.sign(x - r) || 1 };
      const dz = Math.abs(z - r);
      if (dz < best.d) best = { d: dz, ax: 'z', s: Math.sign(z - r) || 1 };
    }
    return best.ax === 'x' ? [-best.s, 0] : [0, -best.s];
  }

  // Nearest vertical + horizontal road approaches to a marker: the marker
  // can be occluded along EITHER road line, not just the one it is offset
  // from (s52: chapter 0's marker sat 11m behind Baa's chai stall from the
  // north approach — the road it wasn't offset from).
  _roadApproaches(x, z) {
    let bx = roads[0], bz = roads[0];
    for (const r of roads) {
      if (Math.abs(x - r) < Math.abs(x - bx)) bx = r;
      if (Math.abs(z - r) < Math.abs(z - bz)) bz = r;
    }
    return [
      { x0: bx, z0: z, ax: 'z' }, // along the vertical road, shift on z
      { x0: x, z0: bz, ax: 'x' }, // along the horizontal road, shift on x
    ];
  }

  // Footprint LOS from a road approach point to the marker (s39vantage
  // method). Samples within 2.4m of the marker end are exempt — the
  // marker's own doorstep may touch a wall.
  _losClear(mx, mz, ap) {
    const dist = ap.ax === 'z' ? Math.abs(mx - ap.x0) : Math.abs(mz - ap.z0);
    const n = Math.max(2, Math.ceil(dist / 0.5));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = ap.ax === 'z' ? ap.x0 + (mx - ap.x0) * t : mx;
      const z = ap.ax === 'z' ? mz : ap.z0 + (mz - ap.z0) * t;
      if (Math.hypot(x - mx, z - mz) < 2.4) continue;
      if (this._inObstacle(x, z, 1.4)) return false;
    }
    return true;
  }

  _placeGiver() {
    const def = this._def();
    // Marker on a clear spot (s52 obstacle resolution)
    const [rdx, rdz] = this._roadDir(def.spot.x, def.spot.z);
    let [mx, mz] = this._clearSpot(def.spot.x, def.spot.z, rdx, rdz);
    // Slide along each road's own axis until both road approaches can SEE
    // the marker (a buried marker reads as "Meet Baa" pointing at a wall).
    for (const ap of this._roadApproaches(mx, mz)) {
      if (this._losClear(mx, mz, ap)) continue;
      for (const off of [2, -2, 4, -4, 6, -6, 8, -8, 10, -10, 12, -12, 14, -14]) {
        const cx = ap.ax === 'x' ? mx + off : mx;
        const cz = ap.ax === 'z' ? mz + off : mz;
        if (this._inObstacle(cx, cz, 1.6)) continue;
        if (this._losClear(cx, cz, ap)) { mx = cx; mz = cz; break; }
      }
    }
    // s53: the resolved spot could sit at road offset 4.7 — the ring half in
    // the lane and the giver standing IN traffic. Kerb clamp: marker stays
    // at/behind the kerb line, giver fully on the footpath.
    [mx, mz] = this._clampKerb(mx, mz, 5.2, 7.4);
    this._spot = { x: mx, z: mz }; // arrival check + minimap target follow the marker
    this.markerGiver.position.set(mx, 0, mz);
    this.markerGiver.visible = true;
    // Giver stands ON THE FOOTPATH behind the marker (the marker sits at the
    // kerb — a road-side offset put Ratna Dai standing in the traffic lane)
    // AND 1.3m along the road, so the marker beam doesn't cut through him
    // from most approaches (s52 verify: Lakpa washed pale behind the beam).
    // He faces the road, where the player arrives.
    const lx = rdz !== 0 ? 1 : 0, lz = rdx !== 0 ? 1 : 0;
    let [gx, gz] = [mx - rdx * 1.2 + lx * 1.3, mz - rdz * 1.2 + lz * 1.3];
    [gx, gz] = this._clampKerb(gx, gz, 5.95, 7.4);
    this._spawnGiver(def, gx, gz, rdx, rdz);
  }

  // Clamp a point AWAY from the traffic lane: push its road-offset-axis
  // distance from the nearest road centreline into [minOff, maxOff].
  // s53: _clearSpot/_losClear slides could leave the giver at offset 4.7
  // (ROAD_HALF is 5) — standing in the lane next to moving cars.
  _clampKerb(x, z, minOff, maxOff) {
    let best = { d: Infinity, ax: 'x', r: 0 };
    for (const r of roads) {
      if (Math.abs(x - r) < best.d) best = { d: Math.abs(x - r), ax: 'x', r };
      if (Math.abs(z - r) < best.d) best = { d: Math.abs(z - r), ax: 'z', r };
    }
    const s = best.ax === 'x' ? (Math.sign(x - best.r) || 1) : (Math.sign(z - best.r) || 1);
    const off = THREE.MathUtils.clamp(best.d, minOff, maxOff);
    return best.ax === 'x' ? [best.r + s * off, z] : [x, best.r + s * off];
  }

  _spawnGiver(def, gx, gz, rdx, rdz) {
    if (this._giverModel) {
      this.scene.remove(this._giverModel);
      this._giverModel = null;
      this._rigs.length = 0;
    }
    if (this.idx >= STORY.length) return; // campaign done — nobody waits
    const look = GIVER_LOOKS[def.giver] || GIVER_LOOKS['Baa'];
    const { scene: model, rig } = Assets.cloneCharNamed(look.template);
    // s53 rewrite of the s24 "constable trick": the old warm-colour heuristic
    // tinted Female_Casual's SKIN (0.17,0.11,0.06 fails the r>0.35 test), so
    // Ratna Dai read as a glossy red mannequin — face included. The Quaternius
    // materials are NAMED (Skin/Eyes/Hair/Shirt/Pants/Socks/Shoes), so tint
    // cloth BY NAME, keep skin + hair + eyes, add per-garment tone variance
    // (one flat shell reads as plastic) and raise roughness (gloss kill).
    this._giverCloth = [];
    const cloth = new THREE.Color(look.cloth);
    let gi = 0;
    model.traverse((o) => {
      if (o.isMesh || o.isSkinnedMesh) {
        o.castShadow = true;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (!/^(Shirt|Dress|Pants)/.test(m.name || '')) continue;
          const v = 0.84 + ((gi * 0.41) % 1) * 0.3; // per-garment brightness variance
          m.color.copy(cloth).multiplyScalar(v);
          if ('roughness' in m) m.roughness = Math.max(0.85, m.roughness);
          if (m.emissive) m.emissive.copy(cloth);
          this._giverCloth.push(m);
          gi += 1;
        }
      }
    });
    rig.play('Idle', { fade: 0 });
    // stand on the footpath beside the marker, facing the passing player
    let [cx, cz] = this._clearSpot(gx, gz, rdx, rdz);
    [cx, cz] = this._clampKerb(cx, cz, 5.95, 7.4);
    model.position.set(cx, 0, cz);
    model.rotation.y = Math.atan2(rdx, rdz); // face the road
    this._giverModel = model;
    this._rigs.push(rig);
    this.scene.add(model);
  }

  _hideGiver() {
    if (this._giverModel) { this.scene.remove(this._giverModel); this._giverModel = null; }
    this._rigs.length = 0;
    this._giverCloth = [];
  }

  get done() { return this.idx >= STORY.length; }

  _showDialog() {
    const def = this._def();
    this.state = 'dialog';
    this.markerGiver.visible = false;
    this._dialogTimer = 5.5;
    if (this.onDialog) this.onDialog(def.giver, def.line);
  }

  _startObjective() {
    const def = this._def();
    this.state = 'active';
    this._hideGiver(); // the job is taken — the giver walks back into the crowd
    if (this.onDialogEnd) this.onDialogEnd();
    switch (def.type) {
      case 'goto': {
        const t = pointNearRoad((Math.random() - 0.5) * 240, (Math.random() - 0.5) * 240);
        this._goal = new THREE.Vector3(t.x, 0, t.z);
        this.markerGoal.position.set(t.x, 0, t.z);
        this.markerGoal.visible = true;
        this._timer = def.limit;
        break;
      }
      case 'deliver': {
        const t = pointNearRoad((Math.random() - 0.5) * 220, (Math.random() - 0.5) * 220);
        this._goal = new THREE.Vector3(t.x, 0, t.z);
        this.markerGoal.position.set(t.x, 0, t.z);
        this.markerGoal.visible = true;
        this._timer = def.limit;
        break;
      }
      case 'race': {
        this._racePts = [];
        for (let i = 0; i < 3; i++) {
          const t = pointNearRoad((Math.random() - 0.5) * 230, (Math.random() - 0.5) * 230);
          this._racePts.push(new THREE.Vector3(t.x, 0, t.z));
        }
        this._raceIdx = 0;
        this._goal = this._racePts[0];
        this.markerGoal.position.copy(this._goal);
        this.markerGoal.visible = true;
        this._timer = def.limit;
        break;
      }
      case 'jack':
      case 'speed':
      case 'survive':
      case 'wreck':
        this.markerGoal.visible = false;
        this._goal = null;
        this._timer = def.type === 'survive' ? def.seconds : 0;
        this._surviveTimer = 0;
        this._wreckCount = 0;
        break;
    }
    if (this.onObjective) this.onObjective(this.objectiveText());
  }

  objectiveText() {
    const def = this._def();
    switch (def.type) {
      case 'race': return `${def.objective} (${this._raceIdx + 1}/3) — ${Math.max(0, Math.ceil(this._timer))}s`;
      case 'goto': case 'deliver': return `${def.objective} — ${Math.max(0, Math.ceil(this._timer))}s`;
      case 'survive': return `${def.objective} — ${Math.max(0, Math.ceil(this._timer))}s left`;
      case 'wreck': return `${def.objective} (${this._wreckCount}/${def.count})`;
      default: return def.objective;
    }
  }

  _complete() {
    const def = this._def();
    this.markerGoal.visible = false;
    this.state = 'to-giver';
    if (this.onReward) this.onReward(def.reward, def.id);
    this.idx += 1;
    if (this.done) {
      this.markerGiver.visible = false;
      this._hideGiver();
      if (this.onObjective) this.onObjective('');
      if (this.onReward) this.onReward(0, 'ALL-DONE');
      this.state = 'done';
    } else {
      this._placeGiver();
    }
  }

  _fail() {
    // Objective failed (timer) — re-offer the same mission at the giver
    this.markerGoal.visible = false;
    this.state = 'to-giver';
    this._placeGiver();
    if (this.onObjective) this.onObjective('');
    if (this.onEvent) this.onEvent('fail', this._def().giver);
  }

  // main.js feeds game events
  notify(type, info) {
    if (this.state !== 'active') return;
    const def = this._def();
    if (type === 'jack' && def.type === 'jack' && info === def.kind) this._complete();
    if (type === 'wreck' && def.type === 'wreck') {
      this._wreckCount = (this._wreckCount || 0) + 1;
      if (this._wreckCount >= def.count) this._complete();
    }
  }

  update(dt, pos, { driving, vehicleKmh, stars }) {
    this._time += dt;
    for (const rig of this._rigs) rig.update(dt);
    // s53: the giver read as a black silhouette on night streets (dark cloth
    // under dim ambient). A faint cloth-colour emissive lifts him just above
    // the street without turning him into a lamp.
    const night = this.nightFactor || 0;
    // s65: rain gloom dial, same class as missions.js
    const gloom = 1 - (this.rainFactor || 0) * 0.42;
    if (this._giverCloth.length) {
      const k = (0.035 + night * 0.26) * Math.max(gloom, 0.75);
      for (const m of this._giverCloth) m.emissiveIntensity = k;
    }
    // Markers sat dark in daylight (main.js sets nightFactor) — the s25
    // evidence batch showed a goal past 30m was unfindable (ring ×0.16,
    // dark icon). New split as in missions.js: disc + ring + painted icon
    // carry DAY, beam + emissive carry NIGHT.
    // marker bob + distance-faded beam
    for (const m of [this.markerGiver, this.markerGoal]) {
      if (!m.visible) continue;
      m.userData.icon.rotation.y = this._time * 2.2;
      m.userData.icon.position.y = 2.1 + Math.sin(this._time * 3) * 0.25;
      m.userData.icon.material.emissiveIntensity = 0.12 * gloom + night * 1.4;
      m.userData.beam.material.color.setHex(m.userData.color).multiplyScalar((0.3 + night * 0.7) * gloom);
      // painted steel ring, not a swamp puddle (was 0.16 at day)
      m.userData.ring.material.color.setHex(m.userData.color).multiplyScalar((0.78 + night * 0.22) * gloom);
      m.userData.beam.material.opacity = (0.13 + night * 0.22) * gloom * THREE.MathUtils.clamp((m.position.distanceTo(pos) - 9) / 26, 0.1, 1);
    }

    if (this.state === 'to-giver') {
      const d = Math.hypot(pos.x - this._spot.x, pos.z - this._spot.z);
      if (d < 4) this._showDialog();
      return;
    }

    if (this.state === 'dialog') {
      this._dialogTimer -= dt;
      if (this._dialogTimer <= 0) this._startObjective();
      return;
    }

    if (this.state !== 'active') return;
    const def = this._def();

    switch (def.type) {
      case 'goto':
      case 'deliver': {
        this._timer -= dt;
        if (this._timer <= 0) { this._fail(); return; }
        if (Math.hypot(pos.x - this._goal.x, pos.z - this._goal.z) < 3.5) this._complete();
        break;
      }
      case 'race': {
        this._timer -= dt;
        if (this._timer <= 0) { this._fail(); return; }
        if (Math.hypot(pos.x - this._goal.x, pos.z - this._goal.z) < 4.5) {
          this._raceIdx += 1;
          if (this._raceIdx >= this._racePts.length) { this._complete(); return; }
          this._goal = this._racePts[this._raceIdx];
          this.markerGoal.position.copy(this._goal);
        }
        break;
      }
      case 'jack':
        if (driving && def.kind === 'tempo') {
          // handled via notify('jack')
        }
        break;
      case 'speed':
        if (vehicleKmh >= def.kmh) this._complete();
        break;
      case 'survive': {
        if (stars >= def.stars) {
          this._timer -= dt;
          if (this._timer <= 0) this._complete();
        } else {
          this._timer = def.seconds; // reset if you chicken out
        }
        break;
      }
      case 'wreck':
        break; // notify-driven
    }
    if (this.onObjective && this.state === 'active') this.onObjective(this.objectiveText());
  }

  // Point the marker the player should currently head to (for minimap/arrow)
  currentTarget() {
    if (this.state === 'to-giver') {
      return this.idx < STORY.length ? new THREE.Vector3(this._spot.x, 0, this._spot.z) : null;
    }
    if (this.state === 'active') return this._goal;
    return null;
  }

  get label() {
    if (this.state === 'to-giver') return `📋 Meet ${this._def().giver}`;
    if (this.state === 'dialog') return `💬 ${this._def().giver} says…`;
    if (this.state === 'active') return this.objectiveText();
    return '🎉 CITY LEGEND';
  }
}

export { STORY };

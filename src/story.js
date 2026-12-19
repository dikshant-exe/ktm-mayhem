import * as THREE from 'three';
import { roads, SPACING, ROAD_HALF } from './city.js';
import { markerDiscTexture } from './missions.js';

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

export class Story {
  constructor(scene) {
    this.scene = scene;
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
    this._placeGiver();
    this._time = 0;
  }

  _def() { return STORY[Math.min(this.idx, STORY.length - 1)]; }

  _placeGiver() {
    const def = this._def();
    this.markerGiver.position.set(def.spot.x, 0, def.spot.z);
    this.markerGiver.visible = true;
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
    // Markers sat dark in daylight (main.js sets nightFactor) — the s25
    // evidence batch showed a goal past 30m was unfindable (ring ×0.16,
    // dark icon). New split as in missions.js: disc + ring + painted icon
    // carry DAY, beam + emissive carry NIGHT.
    const night = this.nightFactor || 0;
    // marker bob + distance-faded beam
    for (const m of [this.markerGiver, this.markerGoal]) {
      if (!m.visible) continue;
      m.userData.icon.rotation.y = this._time * 2.2;
      m.userData.icon.position.y = 2.1 + Math.sin(this._time * 3) * 0.25;
      m.userData.icon.material.emissiveIntensity = 0.12 + night * 1.4;
      m.userData.beam.material.color.setHex(m.userData.color).multiplyScalar(0.3 + night * 0.7);
      // painted steel ring, not a swamp puddle (was 0.16 at day)
      m.userData.ring.material.color.setHex(m.userData.color).multiplyScalar(0.78 + night * 0.22);
      m.userData.beam.material.opacity = (0.13 + night * 0.22) * THREE.MathUtils.clamp((m.position.distanceTo(pos) - 9) / 26, 0.1, 1);
    }

    if (this.state === 'to-giver') {
      const def = this._def();
      const d = Math.hypot(pos.x - def.spot.x, pos.z - def.spot.z);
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
      const def = this._def();
      return this.idx < STORY.length ? new THREE.Vector3(def.spot.x, 0, def.spot.z) : null;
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

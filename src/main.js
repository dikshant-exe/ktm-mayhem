import * as THREE from 'three';
import { Input } from './input.js';
import { Scooter, setCameraBillboard } from './scooter.js';
import { buildCity, collideCircle, WORLD_HALF, roads, ROAD_HALF } from './city.js';
import { Traffic } from './traffic.js';
import { Cows } from './cows.js';
import { Missions } from './missions.js';
import { Fireworks } from './fireworks.js';
import { DayNight } from './daynight.js';
import { Monsoon } from './monsoon.js';
import { Minimap } from './minimap.js';
import { GameAudio } from './audio.js';
import { ChaiStop } from './chai.js';
import { TempoSwarm } from './swarm.js';
import { TrafficLights } from './lights.js';

// ---------- Renderer / scene ----------
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = false;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87c5eb);
scene.fog = new THREE.Fog(0x87c5eb, 60, 220);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 500);

const hemi = new THREE.HemisphereLight(0xbfe3ff, 0x8a7a5a, 1.0);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2cc, 1.4);
sun.position.set(40, 60, 20);
scene.add(sun);

// ---------- Ground + city ----------
const WORLD = { half: WORLD_HALF };
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(WORLD.half * 2 + 40, WORLD.half * 2 + 40),
  new THREE.MeshToonMaterial({ color: 0x9fb286 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);
const city = buildCity(scene);
const trafficLights = new TrafficLights(scene);
const traffic = new Traffic(scene, 22, trafficLights);
const cows = new Cows(scene, city.obstacles, 9);

// ---------- Baa's chai stop ----------
const chaiStop = new ChaiStop(scene, city.obstacles, city.plazaCenter.clone().add(new THREE.Vector3(-14, 0, 14)));
chaiStop.onChai = () => {
  state.cash += 60;
  el.cash.textContent = String(state.cash);
  addScore(80);
  driftChain = 0;
  driftPending = 0;
  toast('☕ Chai break! +₨60');
  audio.pickupDing();
};

// ---------- Tempo parades ----------
const swarm = new TempoSwarm(scene);
swarm.onSwarm = (count) => {
  toast('🛺 TEMPO PARADE!', 1500);
  audio.chaosSting();
};

// ---------- Missions ----------
const missions = new Missions(scene);
const elMission = {
  panel: document.getElementById('mission'),
  text: document.getElementById('missionText'),
  timer: document.getElementById('missionTimer'),
};
missions.onPickup = () => {
  addScore(50);
  toast('📦 Parcel picked up!');
  audio.pickupDing();
};
missions.onDeliver = (reward) => {
  state.cash += reward;
  el.cash.textContent = String(state.cash);
  addScore(200);
  toast(`✅ Delivered! +₨${reward}`);
  fireworks.celebrate(scooter.pos);
  audio.deliverFanfare();
};
missions.onExpire = () => {
  toast('⏰ Too late! New job incoming…');
  audio.bell();
};

// ---------- Player ----------
const scooter = new Scooter(scene, new THREE.Vector3(0, 0, roads[0] + ROAD_HALF + 1));
// Drift scoring with combo: points accrue while sliding, banked when the drift ends
let driftChain = 0;
let driftPending = 0;
scooter.onDriftScore = (dt) => {
  const pts = 60 * dt * (1 + Math.min(driftChain, 5) * 0.25);
  driftPending += pts;
  addScore(pts);
};
// Bank the drift when it ends (scooter.onDriftScore stops being called)
setInterval(() => {
  if (driftPending > 8 && !scooter.drifting && !scooter.spinTimer) {
    driftChain += 1;
    toast(`🏎️ Drift +${Math.round(driftPending)}${driftChain > 1 ? ` (x${driftChain})` : ''}`, 900);
    driftPending = 0;
  } else if (!scooter.drifting) {
    driftPending = Math.max(0, driftPending - 1);
    if (driftPending <= 0) driftChain = 0;
  }
}, 250);

// ---------- Fireworks ----------
const fireworks = new Fireworks(scene);
let chaosCooldown = 0;
fireworks.onExplode = (pos, isChaos) => {
  shake = Math.max(shake, 0.25);
  audio.explosion();
  if (isChaos) {
    addScore(30);
    if (Math.random() < 0.3) toast('🎆 CHAOS! +30', 700);
  }
};

// ---------- Day/night ----------
const headlight = new THREE.PointLight(0xffe9a8, 0, 14, 1.5);
headlight.position.set(0, 1.2, 1.4);
scooter.model.add(headlight);
const dayNight = new DayNight({
  scene, sky: scene.background, fog: scene.fog, hemi, sun,
  buildingMats: city.buildingMats, headlight, groundMat: ground.material,
});
const urlTime = new URLSearchParams(location.search).get('time');
if (urlTime) dayNight.time = parseFloat(urlTime) || 0;

// ---------- Monsoon ----------
const monsoon = new Monsoon(scene);
const urlRain = new URLSearchParams(location.search).get('rain');
if (urlRain === '1') { monsoon.state = 'rain'; monsoon.timer = 9999; monsoon.rain = 0.9; }

// ---------- Score ----------
const state = { score: 0, cash: 0, started: false };
const el = {
  score: document.getElementById('score'),
  cash: document.getElementById('cash'),
  speedNum: document.getElementById('speedNum'),
  toast: document.getElementById('toast'),
  shift: document.getElementById('shiftTime'),
};
let toastTimer = null;
function toast(msg, ms = 1200) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), ms);
}
function addScore(n) {
  state.score += n;
  el.score.textContent = String(Math.round(state.score));
}

// ---------- Camera follow ----------
const camPos = new THREE.Vector3(0, 6, -10);
const camTarget = new THREE.Vector3(0, 1.2, 0);
let shake = 0;

scooter.onCrash = (strength) => {
  shake = Math.max(shake, 0.3 + strength * 0.9);
  addScore(-Math.round(20 + strength * 80));
  toast('💥 Ouch!');
  audio.crash();
};

function updateCamera(dt) {
  const g = scooter.model;
  const back = new THREE.Vector3(0, 5.2, -9.5).applyQuaternion(g.quaternion).add(scooter.pos);
  camPos.lerp(back, 1 - Math.pow(0.0008, dt));
  const look = new THREE.Vector3(0, 1.4, 3).applyQuaternion(g.quaternion).add(scooter.pos);
  camTarget.lerp(look, 1 - Math.pow(0.0001, dt));
  camera.position.copy(camPos);
  if (shake > 0) {
    shake = Math.max(0, shake - dt * 2.2);
    camera.position.x += (Math.random() - 0.5) * shake;
    camera.position.y += (Math.random() - 0.5) * shake * 0.6;
    camera.position.z += (Math.random() - 0.5) * shake;
  }
  camera.lookAt(camTarget);
  setCameraBillboard(camera.quaternion);
}

// ---------- Input ----------
const input = new Input();
if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
  input.bindTouchButtons();
}

// ---------- Main loop ----------
const clock = new THREE.Clock();
const _tmp = new THREE.Vector3();
const _rainSky = new THREE.Color(0x5d6e80);
const minimap = new Minimap(document.getElementById('minimap'));
const audio = new GameAudio();

let minimapTick = 0;
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const actions = input.update();

  if (state.started) {
    state.shiftTime -= dt;
    if (state.shiftTime <= 0) {
      state.shiftTime = 0;
      endShift();
    }
    const m = Math.floor(state.shiftTime / 60);
    const s = Math.floor(state.shiftTime % 60);
    el.shift.textContent = `${m}:${String(s).padStart(2, '0')}`;
  }

  scooter.update(dt, input, { x: WORLD.half, z: WORLD.half });
  const hit = collideCircle(scooter.pos, 0.8, city.obstacles);
  if (hit) {
    const vn = scooter.vel.dot(hit);
    if (vn < 0) scooter.vel.addScaledVector(hit, -vn);
    if (scooter.crashCd <= 0) scooter.applyImpact(hit.clone().multiplyScalar(2.5), 0.4);
  }

  trafficLights.update(dt);
  traffic.update(dt, scooter.pos);
  swarm.update(dt, scooter.pos, traffic.vehicles);
  cows.update(dt, clock.elapsedTime);

  const tv = traffic.collidePlayer(scooter.pos, 0.8);
  if (tv && scooter.crashCd <= 0) {
    scooter.applyImpact(tv.normal.clone().multiplyScalar(6), 0.5);
    addScore(-120);
    toast('🚗 Crash! -120');
  }
  const cow = cows.collidePlayer(scooter.pos, 0.8);
  if (cow && scooter.crashCd <= 0) {
    scooter.applyImpact(new THREE.Vector3(scooter.vel.x, 0, scooter.vel.z).multiplyScalar(-0.8), 0.9);
    addScore(-150);
    toast('🐄 MOOO! -150');
    audio.moo();
    audio.bell();
  }
  const sv = swarm.collidePlayer(scooter.pos, 0.8);
  if (sv && scooter.crashCd <= 0) {
    scooter.applyImpact(sv.normal.clone().multiplyScalar(7), 0.6);
    addScore(-150);
    toast('🛺 Tempo hit! -150');
  }

  chaiStop.update(dt, scooter.pos, scooter, clock.elapsedTime);
  missions.update(dt, scooter.pos, clock.elapsedTime);

  monsoon.update(dt, scooter.pos);
  scooter.grip = monsoon.gripFactor;
  dayNight.update(dt);
  {
    const wEl = document.getElementById('weather');
    const mLabel = monsoon.label;
    const base = mLabel ? `${mLabel} · ${dayNight.label}` : dayNight.label;
    wEl.textContent = dayNight.loadshedding ? `🕯️ Loadshedding · ${base}` : base;
    // Rain dims the sky and thickens the fog
    if (monsoon.rain > 0.02) {
      scene.background.lerp(_rainSky, monsoon.rain * 0.75);
      scene.fog.color.lerp(_rainSky, monsoon.rain * 0.75);
      scene.fog.near = THREE.MathUtils.lerp(scene.fog.near, 18, monsoon.rain * 0.9);
      scene.fog.far = THREE.MathUtils.lerp(scene.fog.far, 110, monsoon.rain * 0.9);
    } else {
      scene.fog.near = THREE.MathUtils.lerp(scene.fog.near, 60, 1 - Math.pow(0.3, dt));
      scene.fog.far = THREE.MathUtils.lerp(scene.fog.far, 220, 1 - Math.pow(0.3, dt));
    }
  }
  scooter.headlight.material.emissiveIntensity = 0.4 + dayNight.nightFactor * 1.6;

  chaosCooldown = Math.max(0, chaosCooldown - dt);
  if (actions.firework && !fireworks.chaosActive && chaosCooldown <= 0) {
    fireworks.startChaos(12);
    chaosCooldown = 16;
    toast('🎆 FIREWORKS CHAOS!');
    audio.chaosSting();
  }
  fireworks.update(dt, scooter.pos, (pos, radius) => {
    for (const v of traffic.vehicles) {
      if (v.getPos(_tmp).distanceTo(pos) < radius) v.stopTimer = Math.max(v.stopTimer, 1.5);
    }
    for (const c of cows.cows) {
      if (c.pos.distanceTo(pos) < radius * 0.6) c.startle();
    }
  });
  elMission.panel.style.display = missions.state === 'idle' ? 'none' : 'block';
  if (missions.state !== 'idle') {
    elMission.text.textContent = missions.label;
    elMission.timer.textContent = missions.timer.toFixed(1);
    elMission.panel.classList.toggle('urgent', missions.timer < 8);
  }
  updateCamera(dt);

  el.speedNum.textContent = String(Math.round(scooter.speed * 3.6));
  if (actions.horn) { toast('📢 BEEEP!'); audio.horn(); }
  audio.setEngine(Math.min(1, scooter.speed / 26), input.throttle > 0);
  audio.setRain(monsoon.rain);

  minimapTick = (minimapTick + 1) % 3;
  if (minimapTick === 0) minimap.draw(scooter, traffic, cows, missions);

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const startBtn = document.getElementById('startBtn');
startBtn.addEventListener('click', () => {
  document.getElementById('center').classList.add('hidden');
  state.started = true;
  audio.start();
});

// Debug/test hook
window.__game = { scooter, state, missions, traffic, cows, city, chaiStop, swarm };

// ---------- Shift timer / game over ----------
const SHIFT_SECONDS = 240;
const urlShift = new URLSearchParams(location.search).get('shift');
state.shiftTime = urlShift ? Number(urlShift) : SHIFT_SECONDS;
const BEST_KEY = 'ktm-mayhem-best';
const bestScore = Number(localStorage.getItem(BEST_KEY) || 0);
if (bestScore > 0) {
  document.getElementById('hsLine').textContent = `Best score: ${bestScore}`;
}

function endShift() {
  state.started = false;
  const score = Math.round(state.score);
  const isBest = score > bestScore;
  if (isBest) localStorage.setItem(BEST_KEY, String(score));
  document.getElementById('titleMain').textContent = 'SHIFT OVER!';
  document.getElementById('titleSub').textContent = isBest ? '🏆 New personal best!' : 'Baa says: chai break time.';
  document.getElementById('titleKeys').style.display = 'none';
  const rl = document.getElementById('resultLine');
  rl.style.display = 'block';
  rl.innerHTML = `₨${state.cash} earned · Score ${score}` + (isBest ? ' 🏆' : '');
  startBtn.textContent = 'RIDE AGAIN';
  // Swap the button for a clone to drop the old click handler, then reload on click
  const fresh = startBtn.cloneNode(true);
  startBtn.replaceWith(fresh);
  fresh.addEventListener('click', () => location.reload());
  document.getElementById('center').classList.remove('hidden');
  audio.deliverFanfare();
}

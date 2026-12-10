import * as THREE from 'three';
import { Input } from './input.js';
import { buildScooter } from './scooter.js';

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

// ---------- Ground placeholder (city comes later) ----------
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(400, 400),
  new THREE.MeshToonMaterial({ color: 0x9fb286 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// ---------- Player scooter ----------
const player = buildScooter();
player.group.position.set(0, 0, 0);
scene.add(player.group);

// ---------- Camera follow ----------
const camPos = new THREE.Vector3(0, 6, -10);
const camTarget = new THREE.Vector3(0, 1.2, 0);

function updateCamera(dt) {
  const g = player.group;
  // Behind the scooter, relative to its heading
  const back = new THREE.Vector3(0, 4.2, -7.5).applyQuaternion(g.quaternion).add(g.position);
  camPos.lerp(back, 1 - Math.pow(0.0008, dt));
  const look = new THREE.Vector3(0, 1.4, 3).applyQuaternion(g.quaternion).add(g.position);
  camTarget.lerp(look, 1 - Math.pow(0.0001, dt));
  camera.position.copy(camPos);
  camera.lookAt(camTarget);
}

// ---------- HUD ----------
const hud = {
  speedNum: document.getElementById('speedNum'),
};

// ---------- Input ----------
const input = new Input();
if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
  input.bindTouchButtons();
}

// ---------- Main loop ----------
const clock = new THREE.Clock();
let started = false;

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  // Gentle idle demo before start
  player.group.position.y = 0;
  player.group.rotation.y = Math.sin(t * 0.2) * 0.3;
  const spin = started ? input.throttle * dt * 6 + dt : dt * 0.5;
  player.wheelFront.rotation.x -= spin;
  player.wheelRear.rotation.x -= spin;
  player.steerCol.rotation.y = -input.steer * 0.4;

  const { horn } = input.update();
  if (horn) hud.speedNum.textContent = '📢';

  updateCamera(dt);
  const kmh = Math.round(input.throttle * 45);
  if (!horn) hud.speedNum.textContent = String(kmh);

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
  started = true;
});

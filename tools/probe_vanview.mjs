// Minimal GLB viewer: render delivery/sedan/suv GLBs isolated, side view,
// to judge stock proportions vs how they read in-game.
// Page lives in public/ (dev-server root) so bare 'three' imports resolve.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
writeFileSync('public/__probe_cars.html', `<!doctype html><body style="margin:0">
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9db4c4);
const cam = new THREE.PerspectiveCamera(30, 1.78, 0.1, 200);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(1280, 720); document.body.appendChild(r.domElement);
scene.add(new THREE.HemisphereLight(0xffffff, 0x888899, 1.8));
const dl = new THREE.DirectionalLight(0xffffff, 2.0); dl.position.set(3, 6, 4); scene.add(dl);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshLambertMaterial({ color: 0x63616b }));
ground.rotation.x = -Math.PI / 2; scene.add(ground);
window.__shots = async (names) => {
  const loader = new GLTFLoader();
  let x = 0;
  const sizes = [];
  for (const n of names) {
    const g = await loader.loadAsync('/assets/models/car/' + n + '.glb');
    const m = g.scene;
    const box = new THREE.Box3().setFromObject(m);
    const size = box.getSize(new THREE.Vector3());
    sizes.push(n + ': ' + size.x.toFixed(2) + ' x ' + size.y.toFixed(2) + ' x ' + size.z.toFixed(2));
    m.position.set(x, 0, 0);
    scene.add(m);
    x -= size.x + 2;
  }
  cam.position.set(-x / 2 - 2, 3.0, 13);
  cam.lookAt(-x / 2 - 2, 0.8, 0);
  r.render(scene, cam);
  return sizes.join(' | ');
};
window.__ready = true;
</script></body>`);

const server = spawn('npx', ['vite', '--port', '5199', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 3500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
await page.goto('http://localhost:5199/__probe_cars.html', { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
const out = await page.evaluate(() => window.__shots(['delivery', 'sedan', 'suv']));
await page.screenshot({ path: 'shots/glb_cars.png' });
console.log(out);
console.log(errors.join('\n') || 'no errors');
await browser.close();
server.kill();
process.exit(0);

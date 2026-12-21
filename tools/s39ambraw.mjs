// s39: render the RAW ambulance + garbage-truck GLBs with their own colormap,
// next to the baked colormap for reference. No game pipeline involved.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const PORT = 4295;
const server = spawn('npx', ['vite', 'dev', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
page.on('console', m => { if (m.type() === 'error') console.log('LOG', m.text()); });

const html = `<!doctype html><body style="margin:0">
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fa0b0);
const cam = new THREE.PerspectiveCamera(35, 1.6, 0.05, 100);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(1280, 800); document.body.appendChild(r.domElement);
scene.add(new THREE.HemisphereLight(0xffffff, 0x888899, 1.6));
const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(4, 7, 5); scene.add(d);
const loader = new GLTFLoader();
loader.setPath('/assets/models/car/');
for (const n of ['ambulance']) {
  const g = await loader.loadAsync(n + '.glb');
  const o = g.scene;
  o.position.x = -3.2;
  scene.add(o);
}
// the baked colormap itself, mapped on a quad for reference
const tex = await loader.loadAsync('Textures/colormap.png').catch(e => null);
const tex2 = new THREE.TextureLoader().load('/assets/models/car/Textures/colormap.png');
tex2.magFilter = THREE.NearestFilter; tex2.colorSpace = THREE.SRGBColorSpace;
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: tex2 }));
quad.position.set(2.8, 1, 0);
scene.add(quad);
scene.updateMatrixWorld(true);
const b2 = new THREE.Box3().setFromObject(scene);
const c = b2.getCenter(new THREE.Vector3()), s = b2.getSize(new THREE.Vector3());
cam.position.set(c.x + 4.5, c.y + 1.2, c.z - 4.5);
cam.lookAt(c.x, c.y + 0.6, c.z);
r.render(scene, cam);
document.title = 'done';
</script></body>`;
writeFileSync('tools/s39ambraw.html', html);
await page.goto(`http://localhost:${PORT}/tools/s39ambraw.html`, { waitUntil: 'load' });
await page.waitForFunction(() => document.title === 'done', null, { timeout: 30000 });
await page.screenshot({ path: 'shots/s39_amb_raw_side.png' });
console.log('shot done');
await browser.close();
server.kill();
process.exit(0);

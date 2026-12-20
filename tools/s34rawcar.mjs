// s34f: render the RAW Kenney GLB (with its own texture, no pipeline) next to
// the pipeline output, to see where the windows go.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const PORT = 4255;
const server = spawn('npx', ['vite', 'dev', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
page.on('console', m => { if (m.type() === 'error' || m.text().startsWith('CAR')) console.log('LOG', m.text()); });

const html = `<!doctype html><body style="margin:0">
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x707c88);
const cam = new THREE.PerspectiveCamera(35, 1.6, 0.1, 100);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(1280, 800); document.body.appendChild(r.domElement);
scene.add(new THREE.HemisphereLight(0xffffff, 0x888899, 1.6));
const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(4, 7, 5); scene.add(d);
const loader = new GLTFLoader();
for (const n of ['sedan', 'hatchback-sports']) {
  const g = await loader.loadAsync('/assets/models/car/' + n + '.glb');
  const o = g.scene;
  o.scale.setScalar(0.06);
  scene.add(o);
  const names = [];
  o.traverse(m => { if (m.isMesh) { names.push(m.name); const mats = Array.isArray(m.material) ? m.material : [m.material]; for (const mm of mats) console.log('CAR', n, m.name, 'matname:', mm.name, 'map:', !!mm.map, 'color:', mm.color?.getHexString(), 'uv:', !!m.geometry.attributes.uv); } });
}
const box = new THREE.Box3().setFromObject(scene.children[0]);
scene.updateMatrixWorld(true);
const b2 = new THREE.Box3().setFromObject(scene);
const c = b2.getCenter(new THREE.Vector3()), s = b2.getSize(new THREE.Vector3());
cam.position.set(c.x + s.x * 0.9, c.y + s.y * 0.55, c.z + s.z * 1.1);
cam.lookAt(c);
r.render(scene, cam);
document.title = 'done';
</script></body>`;
writeFileSync('tools/s34rawcar.html', html);
await page.goto(`http://localhost:${PORT}/tools/s34rawcar.html`, { waitUntil: 'load' });
await page.waitForFunction(() => document.title === 'done', null, { timeout: 30000 });
await page.screenshot({ path: 'shots/s34_rawcar.png' });
console.log('shot done');
await browser.close();
server.kill();
process.exit(0);

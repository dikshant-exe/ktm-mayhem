// Render specific city kit modules in isolation via the vite dev server.
// Usage: node tools/kitview.mjs out.png Module_A,Module_B,...
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync, unlinkSync } from 'node:fs';

const [out, names] = process.argv.slice(2);
const page_ = `<!doctype html><body style="margin:0">
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const names = ${JSON.stringify(names.split(','))};
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x404850);
const cam = new THREE.PerspectiveCamera(40, 1.6, 0.1, 100);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(1280, 800); document.body.appendChild(r.domElement);
scene.add(new THREE.HemisphereLight(0xffffff, 0x888899, 1.4));
const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(3, 6, 4); scene.add(d);
const loader = new GLTFLoader();
let x = 0;
const box = new THREE.Box3();
for (const n of names) {
  const g = await loader.loadAsync('/assets/models/city/' + n + '.glb');
  const o = g.scene;
  o.position.x = x;
  scene.add(o);
  const b = new THREE.Box3().setFromObject(o);
  box.union(b);
  x += (b.max.x - b.min.x) + 0.5;
  o.traverse(m => { if (m.isMesh) console.log('MOD', n, 'groups:', m.geometry.groups?.length || 0, 'mats:', (Array.isArray(m.material) ? m.material.length : 1), 'vc:', !!m.geometry.attributes.color, 'matVC:', (Array.isArray(m.material) ? m.material : [m.material]).map(mm => !!mm.vertexColors).join('/'), 'uv:', !!m.geometry.attributes.uv, 'matMap:', (Array.isArray(m.material) ? m.material : [m.material]).map(mm => !!mm.map).join('/')); });
}
const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
cam.position.set(c.x, c.y + s.y * 0.6, c.z + Math.max(s.x, s.y, s.z) * 1.9);
cam.lookAt(c);
r.render(scene, cam);
document.title = 'done';
</script></body>`;
writeFileSync('tools/kitview.html', page_);

const server = spawn('npx', ['vite', '--port', '4199', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('console', m => console.log(m.text()));
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('http://localhost:4199/tools/kitview.html', { waitUntil: 'load' });
await page.waitForFunction(() => document.title === 'done', { timeout: 15000 }).catch(() => {});
try { await page.screenshot({ path: `shots/${out}.png` }); console.log('SHOT OK'); } catch (e) { console.log('SHOT FAIL', e.message); }
await browser.close(); server.kill(); unlinkSync('tools/kitview.html'); process.exit(0);

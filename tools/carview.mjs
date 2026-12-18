// Render each car kind through the game's real build pipeline (cloneCar +
// addDriver + lights), side + 3/4 views — diagnose body/driver/wheel issues.
// Usage: node tools/carview.mjs outPrefix
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const prefix = process.argv[2] || 'carview';
const server = spawn('npx', ['vite', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
// Poll until the dev server actually answers (npx cold start can be slow).
for (let i = 0; i < 60; i++) {
  try {
    const rs = await fetch('http://localhost:4173/src/assets.js');
    if (rs.ok) break;
  } catch {}
  await new Promise(r => setTimeout(r, 1000));
}

const page_ = `<!doctype html><body style="margin:0">
<script type="module">
import * as THREE from 'three';
import { buildCarModel, buildMicroModel } from '/src/vehicles.js';
import { Assets } from '/src/assets.js';
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9db4c4);
const cam = new THREE.PerspectiveCamera(35, 1.6, 0.1, 200);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(1280, 800); document.body.appendChild(r.domElement);
scene.add(new THREE.HemisphereLight(0xffffff, 0x888899, 1.6));
const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(3, 6, 4); scene.add(d);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: 0x63616b }));
ground.rotation.x = -Math.PI / 2; scene.add(ground);
window.__ready = (async () => {
  await Assets.init();
  // one of each car kind
  const kinds = ['sedan', 'sedan-sports', 'hatchback-sports', 'suv', 'suv-luxury'];
  const savedRandom = Math.random;
  let idx = 0; Math.random = () => { idx = (idx + 1) % kinds.length; return (idx - 1) / kinds.length; };
  const groups = [];
  for (let i = 0; i < 6; i++) {
    const g = i < 5 ? buildCarModel() : buildMicroModel();
    // force model: rebuild deterministic not trivial — instead just record name
    groups.push(g);
    scene.add(g.group);
  }
  Math.random = savedRandom;
  // lay them out
  let x = 0;
  const box = new THREE.Box3();
  for (const g of groups) {
    const b = new THREE.Box3().setFromObject(g.group);
    const w = b.max.x - b.min.x;
    g.group.position.x = x - b.min.x;
    box.union(b.clone().translate(new THREE.Vector3(x - b.min.x, 0, 0)));
    x += w + 1.2;
  }
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  window.__shots = async () => {
    const out = [];
    cam.position.set(c.x, c.y + 2.2, c.z + s.z * 0.5 + s.x * 0.32);
    cam.lookAt(c.x, 0.8, c.z);
    r.render(scene, cam); out.push(r.domElement.toDataURL('image/png'));
    cam.position.set(c.x, 6.5, c.z + s.x * 0.12);
    cam.lookAt(c.x, 0.7, c.z);
    r.render(scene, cam); out.push(r.domElement.toDataURL('image/png'));
    return out;
  };
  document.title = 'ready';
})();
</script></body>`;
// Write to the repo ROOT: assets.js uses relative 'assets/...' URLs, and a
// page under /tools/ resolved them to /tools/assets/... -> 404 (s18).
writeFileSync('carview_tmp.html', page_);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => console.log('PG:', m.type(), m.text().slice(0,200))); page.on('requestfailed', rq => console.log('FAIL:', rq.url())); page.on('response', rs => { if (rs.status() >= 400) console.log('HTTP', rs.status(), rs.url()); });
await page.goto('http://localhost:4173/carview_tmp.html', { waitUntil: 'load' }).catch(e => console.log('GOTO FAIL:', e.message));
await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
const shots = await page.evaluate(() => window.__shots());
for (let i = 0; i < shots.length; i++) {
  await page.setContent(`<img src="${shots[i]}" style="width:1280px">`);
  await page.screenshot({ path: `shots/${prefix}_${i}.png`, clip: { x: 0, y: 0, width: 1280, height: 800 } });
}
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

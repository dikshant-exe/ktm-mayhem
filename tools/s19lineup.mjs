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
  window.__raycast = () => {
    const rc = new THREE.Raycaster();
    const out = [];
    const seen = new Set();
    // confetti cube in shot 0 sits around x 205-275, y 470-530
    for (let px = 200; px <= 290; px += 4) {
      for (let py = 460; py <= 545; py += 4) {
        rc.setFromCamera(new THREE.Vector2((px / 1280) * 2 - 1, -(py / 800) * 2 + 1), cam);
        const hits = rc.intersectObjects(scene.children, true);
        if (!hits.length) continue;
        const h = hits[0];
        const o = h.object;
        let uvBox = null;
        if (o.geometry && o.geometry.attributes.uv && h.face) {
          const uv = o.geometry.attributes.uv, idx = o.geometry.index;
          const ia = idx ? idx.getX(h.face.a) : h.face.a;
          const ib = idx ? idx.getX(h.face.b) : h.face.b;
          const ic = idx ? idx.getX(h.face.c) : h.face.c;
          const us = [uv.getX(ia), uv.getX(ib), uv.getX(ic)], vs = [uv.getY(ia), uv.getY(ib), uv.getY(ic)];
          uvBox = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)].map(v => +v.toFixed(3));
        }
        const key = o.uuid + ':' + JSON.stringify(uvBox);
        if (seen.has(key)) continue;
        seen.add(key);
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        out.push({ mesh: o.name || '(unnamed)', parent: o.parent && o.parent.name || '', uvBox,
          matType: m && m.type, matColor: m && m.color && m.color.getHexString(), map: m && m.map ? (m.map.name || 'tex') : 'none',
          vColors: !!(m && m.vertexColors), emissiveMap: !!(m && m.emissiveMap), isInstanced: !!o.isInstancedMesh,
          geoType: o.geometry && o.geometry.type, pos: o.getWorldPosition(new THREE.Vector3()).toArray().map(v=>+v.toFixed(2)),
          scale: o.scale.toArray().map(v=>+v.toFixed(2)) });
      }
    }
    return { shots: out, info };
  };
  window.__shotsWithRay = async () => {
    const out = [];
    cam.position.set(c.x, c.y + 2.2, c.z + s.z * 0.5 + s.x * 0.32);
    cam.lookAt(c.x, 0.8, c.z);
    r.render(scene, cam);
    const png0 = r.domElement.toDataURL('image/png');
    const rc = new THREE.Raycaster();
    const info = [];
    const seen = new Set();
    for (let px = 200; px <= 290; px += 4) {
      for (let py = 460; py <= 545; py += 4) {
        rc.setFromCamera(new THREE.Vector2((px / 1280) * 2 - 1, -(py / 800) * 2 + 1), cam);
        const hits = rc.intersectObjects(scene.children, true);
        if (!hits.length) { info.push({ px, py, hit: 'none' }); continue; }
        const h = hits[0], o = h.object;
        let uvBox = null;
        if (o.geometry && o.geometry.attributes.uv && h.face) {
          const uv = o.geometry.attributes.uv, idx = o.geometry.index;
          const ia = idx ? idx.getX(h.face.a) : h.face.a;
          const ib = idx ? idx.getX(h.face.b) : h.face.b;
          const ic = idx ? idx.getX(h.face.c) : h.face.c;
          const us = [uv.getX(ia), uv.getX(ib), uv.getX(ic)], vs = [uv.getY(ia), uv.getY(ib), uv.getY(ic)];
          uvBox = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)].map(v => +v.toFixed(3));
        }
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        const key = o.uuid + ':' + JSON.stringify(uvBox);
        if (seen.has(key)) continue;
        seen.add(key);
        info.push({ mesh: o.name || '(unnamed)', parent: o.parent && o.parent.name || '', uvBox,
          matType: m && m.type, matColor: m && m.color && m.color.getHexString(), map: m && m.map ? (m.map.name || 'tex') : 'none',
          pos: o.getWorldPosition(new THREE.Vector3()).toArray().map(v => +v.toFixed(2)) });
      }
    }
    out.push(png0);
    cam.position.set(c.x, 6.5, c.z + s.x * 0.12);
    cam.lookAt(c.x, 0.7, c.z);
    r.render(scene, cam); out.push(r.domElement.toDataURL('image/png'));
    return { shots: out, info };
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
const out = await page.evaluate(() => window.__shotsWithRay());
  console.log('RAYCAST:', JSON.stringify(out.info, null, 1));
  const shots = out.shots;
for (let i = 0; i < shots.length; i++) {
  await page.setContent(`<img src="${shots[i]}" style="width:1280px">`);
  await page.screenshot({ path: `shots/${prefix}_${i}.png`, clip: { x: 0, y: 0, width: 1280, height: 800 } });
}
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

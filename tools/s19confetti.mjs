// s19: identify the exact mesh/tri/material behind the bumper confetti.
// Builds one sedan-sports, aims the camera at the front bumper, raycasts
// the confetti pixels, prints mesh + face UVs + material info.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const PORT = 4323;
const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
for (let i = 0; i < 60; i++) {
  try { const rs = await fetch(`http://localhost:${PORT}/src/assets.js`); if (rs.ok) break; } catch {}
  await new Promise(r => setTimeout(r, 1000));
}
const page_ = `<!doctype html><body style="margin:0">
<script type="module">
import * as THREE from 'three';
import { Assets } from '/src/assets.js';
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9db4c4);
const cam = new THREE.PerspectiveCamera(35, 1.6, 0.1, 200);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(1280, 800); document.body.appendChild(r.domElement);
scene.add(new THREE.HemisphereLight(0xffffff, 0x888899, 1.6));
const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(3, 6, 4); scene.add(dl);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: 0x63616b }));
ground.rotation.x = -Math.PI / 2; scene.add(ground);
window.__go = async () => {
  await Assets.init();
  const built = Assets.cloneCar('sedan-sports', 4.4, 0xd95d3f);
  const g = built.scene;
  scene.add(g);
  const box = new THREE.Box3().setFromObject(g);
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  // front bumper: front is +Z; camera low in front of the car
  cam.position.set(c.x, 0.75, c.z + s.z * 0.9);
  cam.lookAt(c.x, 0.55, c.z);
  r.render(scene, cam);
  await new Promise(r2=>setTimeout(r2,300));
  const png1 = r.domElement.toDataURL('image/png');
  window.__png = () => png1;
  // raycast a grid over the bumper area of the frame
  const out = [];
  const seen = new Set();
  for (let px = 380; px <= 900; px += 8) {
    for (let py = 380; py <= 700; py += 8) {
      const ndc = new THREE.Vector2((px / 1280) * 2 - 1, -(py / 800) * 2 + 1);
      const rc = new THREE.Raycaster();
      rc.setFromCamera(ndc, cam);
      const hits = rc.intersectObject(g, true);
      if (!hits.length) continue;
      const h = hits[0];
      const key = h.object.uuid + ':' + (h.face ? h.face.fIndex ?? h.faceIndex : -1);
      if (seen.has(key)) continue;
      seen.add(key);
      const mesh = h.object;
      let uvs = null;
      if (mesh.geometry.attributes.uv && h.face) {
        const uv = mesh.geometry.attributes.uv, idx = mesh.geometry.index;
        const a = idx ? idx.getX(h.face.a) : h.face.a;
        const b = idx ? idx.getX(h.face.b) : h.face.b;
        const cc = idx ? idx.getX(h.face.c) : h.face.c;
        uvs = [[uv.getX(a), uv.getY(a)], [uv.getX(b), uv.getY(b)], [uv.getX(cc), uv.getY(cc)]].map(p => p.map(v => +v.toFixed(3)));
      }
      out.push({
        mesh: mesh.name || '(unnamed)',
        faceIndex: h.faceIndex,
        uvs,
        map: mesh.material.map ? (mesh.material.map.name || 'unnamed-tex') : 'NO MAP',
        nMeshes: undefined,
      });
    }
  }
  // compact: only distinct meshes + uv bbox per face
  const compact = {};
  for (const o of out) {
    const k = o.mesh;
    if (!compact[k]) compact[k] = { faces: 0, uvBoxes: [], map: o.map };
    compact[k].faces++;
    if (o.uvs) {
      const us = o.uvs.map(p => p[0]), vs = o.uvs.map(p => p[1]);
      const bb = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)].map(v => +v.toFixed(3));
      if (compact[k].uvBoxes.length < 12) compact[k].uvBoxes.push(bb);
    }
  }
  return compact;
};
document.title = 'ready';
</script></body>`;
writeFileSync('carview_tmp.html', page_);
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto(`http://localhost:${PORT}/carview_tmp.html`, { waitUntil: 'load' });
await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
const data = await page.evaluate(() => window.__go());
  const png = await page.evaluate(() => window.__png());
  writeFileSync('shots/s19nolights.png', Buffer.from(png.split(',')[1], 'base64'));
  console.log(JSON.stringify(data, null, 1));
await browser.close(); server.kill(); process.exit(0);

// s19: bisect the bumper confetti — build real cars via buildCarModel, then
// render variants: full / minus light slabs / minus driver / unmerged clone.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const PORT = 4325;
const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
for (let i = 0; i < 60; i++) {
  try { const rs = await fetch(`http://localhost:${PORT}/src/assets.js`); if (rs.ok) break; } catch {}
  await new Promise(r => setTimeout(r, 1000));
}
const page_ = `<!doctype html><body style="margin:0">
<script type="module">
import * as THREE from 'three';
import { Assets } from '/src/assets.js';
import { buildCarModel } from '/src/vehicles.js';
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9db4c4);
const cam = new THREE.PerspectiveCamera(35, 1.6, 0.1, 200);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(1280, 800); document.body.appendChild(r.domElement);
scene.add(new THREE.HemisphereLight(0xffffff, 0x888899, 1.6));
const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(3, 6, 4); scene.add(dl);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: 0x63616b }));
ground.rotation.x = -Math.PI / 2; scene.add(ground);
window.__shot = async (variant) => {
  await Assets.init();
  // pin the same RNG walk carview.mjs uses so this build IS the confetti
  // sedan-sports (2nd car, orange, s19 lineup)
  const kinds = ['sedan', 'sedan-sports', 'hatchback-sports', 'suv', 'suv-luxury'];
  const saved = Math.random; let idx = 0;
  Math.random = () => { idx = (idx + 1) % kinds.length; return (idx - 1) / kinds.length; };
  const built = buildCarModel();
  Math.random = saved;
  const g = built.group;
  if (variant === 'nolights') {
    const kill = [];
    g.traverse((o) => { if (o.isMesh && (o.material === built.tailMat || o.material === built.headlight)) kill.push(o); });
    kill.forEach((o) => o.parent.remove(o));
  }
  if (variant === 'nodriver') { g.remove(built.driver); }
  scene.add(g);
  const box = new THREE.Box3().setFromObject(g);
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  cam.position.set(c.x, 1.1, c.z + s.z * 0.75);
  cam.lookAt(c.x, 0.6, c.z + s.z * 0.15);
  r.render(scene, cam);
  return r.domElement.toDataURL('image/png');
};
document.title = 'ready';
</script></body>`;
writeFileSync('carview_tmp.html', page_);
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto(`http://localhost:${PORT}/carview_tmp.html`, { waitUntil: 'load' });
await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
for (const v of ['full', 'nolights', 'nodriver']) {
  const png = await page.evaluate(async (vv) => window.__shot(vv), v);
  writeFileSync(`shots/s19bi_${v}.png`, Buffer.from(png.split(',')[1], 'base64'));
  console.log('shot', v);
}
await browser.close(); server.kill(); process.exit(0);

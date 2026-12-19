// Paint-pipeline check: clone each car with a FIXED known dusty paint and
// inspect which atlas cells got resprayed + what the material shows.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const server = spawn('npx', ['vite', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
for (let i = 0; i < 60; i++) {
  try { if ((await fetch('http://localhost:4173/src/assets.js')).ok) break; } catch {}
  await new Promise(r => setTimeout(r, 1000));
}

const page_ = `<!doctype html><body style="margin:0">
<script type="module">
import * as THREE from 'three';
import { Assets } from '/src/assets.js';
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9db4c4);
const cam = new THREE.PerspectiveCamera(30, 1.6, 0.1, 200);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(1280, 800); document.body.appendChild(r.domElement);
scene.add(new THREE.HemisphereLight(0xfff2e0, 0x8a8578, 1.1));
const d = new THREE.DirectionalLight(0xffe8c8, 2.0); d.position.set(4, 7, 3); scene.add(d);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: 0x7a746c }));
ground.rotation.x = -Math.PI / 2; scene.add(ground);
window.__out = (async () => {
  await Assets.init();
  const names = Object.keys(Assets.cars || {});
  const report = [];
  const groups = [];
  const PAINT = 0x99392e; // dusty red — unmistakable if applied
  for (const name of names.slice(0, 7)) {
    const built = Assets.cloneCar(name, 5.8, PAINT);
    scene.add(built.scene);
    groups.push(built.scene);
    report.push({ name, bodyIsMesh: !!built.body });
  }
  // layout
  let x = 0; const box = new THREE.Box3();
  for (const g of groups) {
    const b = new THREE.Box3().setFromObject(g);
    g.position.x = x - b.min.x;
    box.union(b.clone().translate(new THREE.Vector3(x - b.min.x, 0, 0)));
    x += (b.max.x - b.min.x) + 1.2;
  }
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  cam.position.set(c.x, c.y + 2.6, c.z + s.z * 0.5 + s.x * 0.35);
  cam.lookAt(c.x, 0.8, c.z);
  r.render(scene, cam);
  // sample body pixels: count reddish vs greenish vs total on each car
  const snap = document.createElement('canvas'); snap.width = 1280; snap.height = 800;
  const sctx = snap.getContext('2d');
  sctx.drawImage(r.domElement, 0, 0);
  const px = sctx.getImageData(0, 0, 1280, 800).data;
  const tally = { red: 0, green: 0, blue: 0, other: 0 };
  for (let i = 0; i < px.length; i += 40) {
    const [R, G, B] = [px[i], px[i + 1], px[i + 2]];
    if (R > 120 && R > G * 1.4 && R > B * 1.4) tally.red++;
    else if (G > 120 && G > R * 1.2 && G > B * 1.2) tally.green++;
    else if (B > 120 && B > R * 1.2 && B > G) tally.blue++;
    else tally.other++;
  }
  return { report, tally, png: r.domElement.toDataURL('image/png') };
})();
</script></body>`;
writeFileSync('paintprobe_tmp.html', page_);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto('http://localhost:4173/paintprobe_tmp.html', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__out, null, { timeout: 90000 }).catch(() => {});
const out = await page.evaluate(() => window.__out);
console.log(JSON.stringify({ report: out.report, tally: out.tally }, null, 1));
await page.setContent(`<img src="${out.png}" style="width:1280px">`);
await page.screenshot({ path: 'shots/paintprobe.png', clip: { x: 0, y: 0, width: 1280, height: 800 } });
await browser.close(); server.kill(); process.exit(0);

// s37 probe: what is on the police cruiser's rear face?
// List every mesh near the tail with material colour/emissive/uv, plus a
// macro shot of the tail face and the roof (lightbar geometry check).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4273;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));

await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

const report = await page.evaluate(() => {
  const g = window.__game;
  g.police.addCrime(1.4);
  for (let i = 0; i < 60; i++) window.__stepOnce(1 / 30);
  const v = g.police.cruisers[0];
  if (!v) return 'no cruiser spawned';
  v.pos.set(0, 0, 20); v.mesh.position.copy(v.pos); v.mesh.rotation.set(0, Math.PI, 0); v.mode = 'parked';
  v.mesh.updateMatrixWorld(true);
  const out = [];
  v.mesh.traverse((o) => {
    if (!o.isMesh) return;
    const box = new window.THREE.Box3().setFromObject(o);
    const size = box.getSize(new window.THREE.Vector3());
    const c = box.getCenter(new window.THREE.Vector3());
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const m = mats[0];
    out.push({
      name: o.name || '(unnamed)',
      parent: o.parent?.name || '',
      center: [c.x, c.y, c.z].map(n => +n.toFixed(2)),
      size: [size.x, size.y, size.z].map(n => +n.toFixed(2)),
      color: m.color ? '#' + m.color.getHexString() : null,
      emissive: m.emissive ? '#' + m.emissive.getHexString() : null,
      ei: m.emissiveIntensity,
      map: m.map ? (m.map.image ? `${m.map.image.width}x${m.map.image.height}` : 'tex') : null,
      matName: m.name || '',
      vts: o.geometry?.attributes?.position?.count,
    });
  });
  return out;
});
console.log(JSON.stringify(report, null, 1));

// macro shots: tail face straight on, roof from above-front
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await freeze();
async function snap(name, from, to, fov = 45) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.1, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s37p_${name}.png` });
  console.log('shot', name);
}
await snap('tail_macro', [0, 1.0, 16.2], [0, 0.95, 20], 30);
await snap('roof_top', [0, 7.5, 21.8], [0, 1.4, 20], 50);
await browser.close();
server.kill();
process.exit(0);

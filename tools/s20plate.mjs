// s20: close side shots of the cruiser livery plate, both sides
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4353;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(700);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);
const cop = await page.evaluate(() => {
  const g = window.__game;
  const v = g.police._spawnCruiser(new THREE.Vector3(23, 0, 44.5));
  if (!v) return null;
  const box = new g.THREE.Box3().setFromObject(v.mesh);
  const c = box.getCenter(new g.THREE.Vector3());
  return { x: c.x, y: c.y, z: c.z };
});
if (!cop) { console.log('NO CRUISER'); process.exit(1); }
async function snap(name, from, to) {
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 6000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}
await snap('s20p_sideL', [cop.x + 4.2, cop.y + 1.0, cop.z], [cop.x, cop.y + 0.4, cop.z]);
await snap('s20p_sideR', [cop.x - 4.2, cop.y + 1.0, cop.z], [cop.x, cop.y + 0.4, cop.z]);
await browser.close(); server.kill(); process.exit(0);

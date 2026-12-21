// s37 tail-lens macro: diagnose the pale-salmon daylight read
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4275;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const info = await page.evaluate(() => {
  const g = window.__game;
  g.police.addCrime(1.4);
  for (let i = 0; i < 60; i++) window.__stepOnce(1 / 30);
  const v = g.police.cruisers[0];
  v.pos.set(0, 0, 20); v.mesh.position.copy(v.pos); v.mesh.rotation.set(0, 0, 0);
  v.speed = 0; v.mode = 'parked'; v.braking = false;
  const lamp = v.mesh.children.find(o => o.isMesh && o.geometry?.attributes?.uv && o.material?.map?.image?.width === 64);
  return { tailEI: v.tailMat.emissiveIntensity, braking: v.braking };
});
console.log(info);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
async function snap(name, from, to, fov = 35) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.1, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s37t_${name}.png` });
  console.log('shot', name);
}
// heading 0: nose +z? tail lamps merged mesh was at z=17.88 when heading PI
// (flipped). With rotation 0 the tail faces +z... shoot BOTH ends.
await snap('end_a', [0, 0.85, 25.5], [0, 0.8, 20], 30);
await snap('end_b', [0, 0.85, 14.5], [0, 0.8, 20], 30);
await browser.close();
server.kill();
process.exit(0);

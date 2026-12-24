// s52 parcel re-shoot: camera ON the road centre looking at the pickup.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4327;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
async function load(q) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });
async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s52x_${name}.png` });
  console.log('shot', name);
}
await load('?time=0.5');
const pk = await page.evaluate(() => {
  const m = window.__game.missions;
  return { x: m.pickupPos.x, z: m.pickupPos.z };
});
console.log('pickup', JSON.stringify(pk));
// clear parked near
await page.evaluate(([x, z]) => {
  const g = window.__game;
  for (const v of g.vehicles.vehicles) {
    if (v.mode !== 'player' && Math.hypot(v.pos.x - x, v.pos.z - z) < 30) { v.pos.x += 140; v.mesh.position.copy(v.pos); }
  }
}, [pk.x, pk.z]);
await freeze();
const near = (v) => Math.round(v / 46) * 46;
const dir = Math.sign(pk.z - near(pk.z)) || 1;
await snap('parcel_road', [pk.x, 1.6, near(pk.z) - dir * 9], [pk.x, 0.6, pk.z], 50);
await thaw();
await browser.close(); server.kill(); process.exit(0);

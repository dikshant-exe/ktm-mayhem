// s56 verify round 2: west tile WITH its market row + parked row in frame.
// Camera ON the west road centreline looking at the z=115 tile centre.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4364;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const step = (n, dt = 0.05) => page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) window.__stepOnce(dt); }, [n, dt]);
const movePlayer = (x, z) => page.evaluate(([x, z]) => {
  const g = window.__game;
  const f = g.focus();
  if (f && f.pos) { f.pos.x = x; f.pos.z = z; }
  if (g.player && g.player.pos) g.player.pos.set(x, 0, z);
  if (g.player && g.player.model) g.player.model.position.set(x, 0, z);
  // hide the player's own scooter for street shots (it teleports with them)
  if (g.player && g.player.mesh) g.player.mesh.visible = false;
  if (g.player && g.player.model) g.player.model.visible = false;
}, [x, z]);
async function snap(name, from, to, fov = 58) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s56w_${name}.png` });
  console.log('shot', name);
}
await page.evaluate(() => { window.__game.dayNight.time = 0.5; });
await movePlayer(-184, 140);
await step(90, 0.05);
await freeze();
await snap('west_market', [-184, 1.8, 140], [-184, 1.4, 95], 58);
const c = await page.evaluate(() => {
  const g = window.__game;
  const near = (p, x, z, R) => Math.hypot(p.x - x, p.z - z) < R;
  return {
    pedsNear50: g.peds.peds.filter(p => near(p.pos, -184, 115, 50)).length,
    vehNear80: g.vehicles.vehicles.filter(v => near(v.pos, -184, 115, 80)).length,
    stalls: g.market ? g.market.groups.length : -1,
  };
});
console.log('west-115 census:', JSON.stringify(c));
console.log('ERRORS:', errors);
await browser.close();
server.kill();
process.exit(0);

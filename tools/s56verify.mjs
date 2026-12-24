// s56 verify: legal edge-street shots after the life pass + census + window
// close-up. Road centrelines only (roads = k*46).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4363;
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
  await page.screenshot({ path: `shots/s56v_${name}.png` });
  console.log('shot', name);
}
// settle traffic around the WEST edge road first (AI recycles near player)
await page.evaluate(() => { window.__game.dayNight.time = 0.5; });
await movePlayer(-184, 60);
await step(60, 0.05); // 3s of AI recycling near the edge
await freeze();
await snap('west_tile', [-184, 1.8, 60], [-184, 1.4, 14], 58);
const c1 = await page.evaluate(() => {
  const g = window.__game;
  const near = (p, x, z, R) => Math.hypot(p.x - x, p.z - z) < R;
  return {
    pedsNear60: g.peds.peds.filter(p => near(p.pos, -184, 60, 60)).length,
    vehNear80: g.vehicles.vehicles.filter(v => near(v.pos, -184, 60, 80)).length,
  };
});
console.log('west census:', JSON.stringify(c1));
// east outer road x=+184 at tile centre z=115
await movePlayer(184, 115);
await step(60, 0.05);
await freeze();
await snap('east_tile', [184, 1.8, 115], [184, 1.4, 69], 58);
// gable window close-up: find a gable window on a cross-street wall —
// shoot the cream building wall from the road (road z=46, camera near -230)
await snap('gable_road', [-230, 1.7, 60], [-219, 3.0, 37], 55);
// central regression
await movePlayer(0, 46);
await step(30, 0.05);
await freeze();
await snap('central_regression', [-4, 2.0, 72], [-2, 1.4, 30], 60);
console.log('ERRORS:', errors);
await browser.close();
server.kill();
process.exit(0);

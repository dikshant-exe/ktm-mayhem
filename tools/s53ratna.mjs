// s53 one-shot: Ratna Dai frontal close-up, camera kept INSIDE the road
// corridor (the s52 trap — offset cameras spawn inside facades).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4333;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const s = window.__game.story;
  s.idx = 1; s.state = 'to-giver'; s._placeGiver();
  s.markerGoal.visible = false;
});
const gp = await page.evaluate(() => window.__game.story._giverModel.position.toArray());
console.log('giver', gp.join(','));
// clear parked cars near the vantage
await page.evaluate(([gx, gz]) => {
  const g = window.__game;
  for (const v of g.vehicles.vehicles) {
    if (v.mode === 'parked' && Math.hypot(v.pos.x - gx, v.pos.z - gz) < 26) {
      v.pos.x += 140; v.mesh.position.copy(v.pos);
    }
  }
}, [gp[0], gp[2]]);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
// road line for the giver: nearest multiple of 46 on the offset axis
const near = (v) => Math.round(v / 46) * 46;
// giver (31.3, -40.05): offset axis z (road z=-46); camera stays at z=-44
const camZ = Math.abs(gp[2] - near(gp[2])) <= Math.abs(gp[0] - near(gp[0])) ? -44.2 : near(gp[2]);
const camX = Math.abs(gp[2] - near(gp[2])) <= Math.abs(gp[0] - near(gp[0])) ? gp[0] + 0.9 : (Math.abs(gp[0] - near(gp[0])) < 5.9 ? gp[0] + (gp[0] > near(gp[0]) ? -4.5 : 4.5) * 0 + near(gp[0]) : near(gp[0]));
await page.evaluate(([cam, look]) => {
  const g = window.__game;
  g.camera.position.set(...cam);
  g.camera.lookAt(...look);
  g.camera.fov = 50;
  g.camera.updateProjectionMatrix();
  g.camera.updateMatrixWorld(true);
  window.__applyFog(0.5);
  window.__applyFog(0.5);
  g.renderer.render(g.scene, g.camera);
}, [[camX, 1.5, camZ], [gp[0], 1.15, gp[2]]]);
await page.waitForTimeout(120);
await page.screenshot({ path: 'shots/s53v_ratna_front.png' });
console.log('shot ratna_front');
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

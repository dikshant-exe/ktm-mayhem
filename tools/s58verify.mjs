// s58 verify: A/B the three fixes — rain haze on mountains, stars under
// rain, shock ring at noon. Same poses as the evidence batch.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4375;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(600);
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });
const step = (n, dt = 0.05) => page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) window.__stepOnce(dt); }, [n, dt]);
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
  await page.screenshot({ path: `shots/s58v_${name}.png` });
  console.log('shot', name);
}
const hidePlayer = () => page.evaluate(() => {
  const g = window.__game;
  if (g.player && g.player.model) g.player.model.visible = false;
  const sc = g.player && g.player.vehicle && g.player.vehicle.model;
  if (sc) sc.visible = false;
});

// rain day junction + canyon + far
await load('?rain=1&time=0.5');
await page.evaluate(() => { window.__game.monsoon.timer = 99999; });
await step(30, 0.05); await freeze(); await hidePlayer();
await snap('rain_day_canyon', [1.5, 1.7, 60], [0, 1.5, 0], 58);
await snap('rain_day_junction', [-46 + 2, 1.7, -38 + 18], [-46, 1.2, -50], 62);
await snap('rain_day_far', [0, 1.9, 138], [0, 8, 210], 58);
await thaw();
// rain night: stars gone?
await load('?rain=1&time=0.97');
await page.evaluate(() => { window.__game.monsoon.timer = 99999; });
await step(30, 0.05); await freeze(); await hidePlayer();
console.log('starOpacity', await page.evaluate(() => window.__game.sky.stars.material.opacity));
await snap('rain_night_canyon', [1.5, 1.7, 60], [0, 1.5, 0], 58);
await thaw();
// clear night: stars still there (regression check)
await load('?time=0.97');
await freeze();
console.log('starOpacityClear', await page.evaluate(() => window.__game.sky.stars.material.opacity));
await snap('clear_night_canyon', [1.5, 1.7, 60], [0, 1.5, 0], 58);
await thaw();
// explosion noon: ring + fireball at life~0.3
await load('?time=0.5');
await page.evaluate(() => {
  const g = window.__game;
  window.__giveCar();
  const me = g.state.vehicle;
  me.pos.set(0, 0, -60); me.heading = 0;
  const other = g.vehicles.vehicles.find(o => o !== me);
  other.pos.set(0, 0, -48); other.heading = 0;
  other.mode = 'parked'; other.speed = 0;
  window.__other = other;
});
await step(10);
await page.evaluate(() => { const g = window.__game; g.explosions.explode(window.__other.pos, 1); window.__other.takeDamage(999); });
await page.evaluate(() => { for (let i = 0; i < 6; i++) window.__game.explosions.update(0.05, window.__game.camera.quaternion); });
freeze();
await snap('boom_ring', [2.5, 2.6, -39], [0, 1.4, -48], 62);
thaw();
// night explosion: ring should keep full flash
await load('?time=0.97');
await page.evaluate(() => {
  const g = window.__game;
  window.__giveCar();
  const me = g.state.vehicle;
  me.pos.set(0, 0, -60); me.heading = 0;
  const other = g.vehicles.vehicles.find(o => o !== me);
  other.pos.set(0, 0, -48); other.heading = 0;
  other.mode = 'parked'; other.speed = 0;
  window.__other = other;
});
await step(10);
await page.evaluate(() => { const g = window.__game; g.explosions.explode(window.__other.pos, 1); });
await page.evaluate(() => { for (let i = 0; i < 6; i++) window.__game.explosions.update(0.05, window.__game.camera.quaternion); });
freeze();
await snap('boom_ring_night', [2.5, 2.6, -39], [0, 1.4, -48], 62);
thaw();
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

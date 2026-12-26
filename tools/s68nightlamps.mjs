// s68: night fleet check — qhead bands must glow amber after the dial,
// traffic + cop 3/4 shot at night from the chase cam distance.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4466;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

// the ?time URL param re-applies over runtime writes — navigate at night
await page.goto(`http://localhost:${PORT}/?time=0.94`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  window.__setPaused(true);
  window.__raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;
  const v = window.__spawnKind('police');
  v.pos.set(0.8, 0, -30); v.heading = 0;
  v.mesh.position.set(0.8, 0, -30); v.mesh.rotation.set(0, 0, 0);
  v.mesh.updateMatrixWorld(true);
});
// let the day/night dial run a few live frames so lamp ei reaches night values
await page.evaluate(() => { window.__setPaused(false); });
await page.waitForTimeout(1500);
await page.evaluate(() => { window.__setPaused(true); });

const mats = await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find(x => x.spec.label === 'Police Cruiser');
  const res = { night: g.dayNight.nightFactor, qhead: null };
  v.mesh.traverse((o) => {
    if (!o.isMesh) return;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of ms) if (m && m.name === 'qhead') res.qhead = { ei: m.emissiveIntensity, color: '#' + m.color.getHexString() };
  });
  return res;
});
console.log(JSON.stringify(mats));

const shot = async (name, ex, ey, ez, tx, ty, tz) => {
  await page.evaluate(([ex, ey, ez, tx, ty, tz]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(ex, ey, ez);
    cam.lookAt(tx, ty, tz);
    cam.updateMatrixWorld(true);
    window.__applyFog(0.94);
    g.renderer.render(g.scene, cam);
  }, [ex, ey, ez, tx, ty, tz]);
  await page.waitForTimeout(80);
  await page.screenshot({ path: `shots/${name}.png`, timeout: 20000 });
  console.log('shot', name);
};
await shot('s68_night_cop', 3.5, 1.6, -25.5, 0.8, 0.8, -30);
await shot('s68_night_street', 0.8, 1.7, -20, 0.8, 1.5, -45);

console.log('ERRORS:', errors[0] || 'none');
await browser.close();
server.kill();
process.exit(0);

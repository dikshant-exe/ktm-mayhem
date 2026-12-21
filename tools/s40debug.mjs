import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4313;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const out = await page.evaluate(async () => {
  const g = window.__game;
  for (const v of g.vehicles.vehicles) { if (v === g.state.vehicle) continue; v.pos.set(120 + Math.random() * 40, 0, v.pos.z); v.mesh.position.copy(v.pos); }
  window.__giveCar();
  const s = g.shops.shops[0];
  const v = g.state.vehicle;
  v.pos.set(s.world.x, 0, s.world.z);
  v.heading = 0; v.speed = 0; v.vel.set(0, 0, 0);
  v.mesh.position.copy(v.pos); v.mesh.rotation.y = 0;
  const log = [];
  for (let i = 0; i < 40; i++) {
    window.__stepOnce(1 / 30);
    if (i % 8 === 0) log.push({
      i,
      pos: { x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1) },
      driving: g.state.driving,
      speed: +v.speed.toFixed(2),
      dwell: s.dwell, cooldown: s.cooldown,
      nearShop: Math.hypot(v.pos.x - s.world.x, v.pos.z - s.world.z).toFixed(2),
      paint: v.mesh.userData.paint.color.getHexString(),
    });
  }
  return log;
});
console.log(JSON.stringify(out, null, 1));
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

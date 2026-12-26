// s68: DETERMINISTIC explosion time-sampling. Headless rAF fires ~1 frame/2s
// (measured: __frameN +1 per 2s in every viewport config), so "live" probes
// advance <1 game-second per minute and every sample looks identical. Instead
// this probe stubs performance.now (16.7ms steps) + requestAnimationFrame
// (queued) at init, then pumps N ticks deterministically: each tick's dt
// clamps to the game's 0.05 cap, so pump(n) ~= n*0.05 game-seconds.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4471;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
// wait for the server to actually answer — a fixed 2.5s sleep races a cold
// npm cache and the goto lands on about:blank (silent waitForFunction death)
for (let i = 0; i < 60; i++) {
  try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); }
}
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(() => {
  let t = 0;
  performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => {
    let done = 0;
    for (let i = 0; i < n; i++) {
      const q = cbs.splice(0);
      if (!q.length) break;
      for (const cb of q) cb(t);
      done++;
    }
    return done;
  };
});

await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 30; i++) {
  if (await page.evaluate(() => !!window.__game).catch(() => false)) break;
  await page.waitForTimeout(2000);
  if (i % 5 === 4) console.log('waiting for __game...', i);
}
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
});
// sanity: pump must advance the world
const pumpCheck = await page.evaluate(() => {
  const g = window.__game;
  const ai = g.vehicles.vehicles.find(v => v.mode === 'ai');
  const x0 = ai ? ai.pos.x : null;
  const n = window.__pump(10);
  const moved = ai ? Math.abs(ai.pos.x - x0) : 0;
  return { ticks: n, aiMoved: moved };
});
console.log('pump sanity:', JSON.stringify(pumpCheck));
if (!pumpCheck.ticks) { console.log('PUMP FAILED — nothing to pump'); process.exit(1); }

await page.evaluate(() => window.__game.explosions.explode(new (window.__game.player.pos.constructor)(8, 0, 14), 1.2));

const shot = async (name, ticks) => {
  await page.evaluate((n) => window.__pump(n), ticks);
  await page.evaluate(() => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(4, 2.4, 26);
    cam.lookAt(8, 0.8, 14);
    cam.updateMatrixWorld(true);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, cam);
  });
  await page.waitForTimeout(80);
  await page.screenshot({ path: `shots/${name}.png`, timeout: 20000 });
  console.log('shot', name);
};
await shot('s68_fire_t000', 1);
await shot('s68_fire_t030', 6);
await shot('s68_fire_t060', 6);
await shot('s68_fire_t100', 8);
await shot('s68_fire_t150', 10);
await shot('s68_fire_t250', 20);
await shot('s68_fire_t350', 20);

console.log('ERRORS:', errors[0] || 'none');
await browser.close();
server.kill();
process.exit(0);

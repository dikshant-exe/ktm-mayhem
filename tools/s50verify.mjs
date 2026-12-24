// s50 verify: re-shoot the failed weatherfx scenes after the fixes.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4321;
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q, start = true) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  if (start) {
    await page.evaluate(() => document.querySelector('#startBtn')?.click());
    await page.waitForTimeout(800);
  }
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
    window.__applyFog(0.5);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s50v_${name}.png` });
  console.log('shot', name);
}
const toRoad = () => page.evaluate(() => { window.__game.player.pos.set(0, 0, -30); });

// ---------- day rain ----------
await load('?time=0.5&rain=1');
await toRoad();
await freeze();
await page.evaluate(() => { for (let i = 0; i < 60; i++) window.__stepOnce(0.05); });
{
  const probe = await page.evaluate(() => {
    const g = window.__game;
    let puddles = 0, banks = 0, splashes = 0;
    const mats = new Set();
    for (const c of g.scene.children) {
      if (!c.material) continue;
      mats.add(c.material);
    }
    // road color probe: the road mats aren't labelled; report via fog + counts
    // from geometry heuristics: puddles = planes at y~0.03 with alphaMap
    return { ok: true };
  });
}
await snap('rain_puddle_close', [0, 2.4, -22], [0, 0.15, -36], 60);
await snap('rain_street_wide', [0, 1.7, -8], [0, 2.2, -62], 62);
await snap('rain_splash', [3, 2.6, -25], [0, 0.1, -33], 62);
await thaw();

// ---------- night rain ----------
await load('?time=0.93&rain=1');
await toRoad();
await freeze();
await page.evaluate(() => { for (let i = 0; i < 60; i++) window.__stepOnce(0.05); });
await snap('rain_night_street', [0, 1.7, -8], [0, 2.2, -62], 62);
await snap('rain_night_puddle', [0, 2.0, -22], [0, 0.15, -36], 60);
await thaw();

// ---------- night rain, DRIVING: headlight streak on wet asphalt ----------
await load('?time=0.93&rain=1');
await toRoad();
await page.evaluate(() => window.__giveCar());
await freeze();
await page.evaluate(() => {
  for (let i = 0; i < 30; i++) window.__stepOnce(0.05);
  const g = window.__game;
  const v = g.state.vehicle;
  g.camera.position.set(v.pos.x - Math.sin(v.heading) * 7, 3.0, v.pos.z - Math.cos(v.heading) * 7);
  g.camera.lookAt(v.pos.x + Math.sin(v.heading) * 14, 0.2, v.pos.z + Math.cos(v.heading) * 14);
  g.camera.fov = 62;
  g.camera.updateProjectionMatrix();
  g.camera.updateMatrixWorld(true);
  window.__applyFog(0.5); window.__applyFog(0.5);
  g.renderer.render(g.scene, g.camera);
});
await page.screenshot({ path: 'shots/s50v_drive_night_rain.png' });
console.log('shot drive_night_rain');
await thaw();

// ---------- morning mist (dry dawn) ----------
await load('?time=0.27');
await toRoad();
await freeze();
await page.evaluate(() => { for (let i = 0; i < 30; i++) window.__stepOnce(0.05); });
await snap('mist_morning', [0, 1.7, -8], [0, 2.2, -62], 62);
await snap('mist_morning_low', [0, 1.2, -14], [0, 1.0, -55], 62);
await thaw();

// ---------- dry regression ----------
await load('?time=0.5');
await toRoad();
await freeze();
await page.evaluate(() => { for (let i = 0; i < 60; i++) window.__stepOnce(0.05); });
await snap('dry_street_ref', [0, 1.7, -8], [0, 2.2, -62], 62);
await thaw();

console.log('ERRORS:', JSON.stringify(errors));
await browser.close().catch(() => {});
server.kill();
process.exit(errors.length ? 1 : 0);

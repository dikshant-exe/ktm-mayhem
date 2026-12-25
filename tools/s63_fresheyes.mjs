// s63: fresh-eyes battery. Copy of s62 with the market camera moved onto the
// road centreline (s62's fixed coords sat inside a randomly-placed stall).
// Re-judge the core gameplay scenes cold — street canyons, market, plaza,
// vehicles, night, rain (PINNED), drive view — and find the weakest thing.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4421;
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
  // s60 harness note: pin the monsoon timer AND rain for exact light.
  await page.evaluate(() => {
    const g = window.__game;
    g.monsoon.timer = 99999;
    g.monsoon.rain = 0;
    if (g.dayNight) g.dayNight.time = +new URLSearchParams(location.search).get('time') || g.dayNight.time;
  });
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
  await page.screenshot({ path: `shots/s63_${name}.png` });
  console.log('shot', name, errors.length ? ('ERR ' + errors[errors.length - 1]) : '');
}

// ---------- noon core ----------
await load('?time=0.5');
{
  await freeze();
  await snap('noon_street', [0, 1.7, -8], [0, 2.2, -70], 62);
  await snap('noon_market', [0.8, 1.7, -10], [0.8, 1.4, -42], 58);
  await snap('noon_shopbay', [4, 1.7, -50], [-12, 1.5, -50], 60);
  await snap('noon_intersection', [46, 1.7, 46], [46, 2.0, -10], 58);
  await snap('noon_plaza', [-46, 1.7, -30], [-69, 6, -69], 58);
  await snap('noon_aerial', [0, 430, 0], [0, 0, -80], 55);
  await thaw();
}
// ---------- drive view ----------
await load('?time=0.5');
{
  await page.evaluate(() => window.__giveCar());
  await page.waitForTimeout(400);
  await freeze();
  const p = await page.evaluate(() => {
    const g = window.__game;
    const pos = g.player.pos;
    return { pos: [pos.x, pos.y, pos.z], veh: g.player.veh ? g.player.veh.def.name : null };
  });
  console.log('drive at', JSON.stringify(p));
  await page.evaluate(() => {
    const g = window.__game;
    // third-person boom behind the scooter, down the street
    g.camera.position.set(g.player.pos.x, g.player.pos.y + 2.6, g.player.pos.z + 6.5);
    g.camera.lookAt(g.player.pos.x, g.player.pos.y + 1.2, g.player.pos.z - 6);
    g.camera.fov = 62;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    g.renderer.render(g.scene, g.camera);
  });
  await page.waitForTimeout(120);
  await page.screenshot({ path: 'shots/s63_drive_noon.png' });
  console.log('shot drive_noon');
  await thaw();
}
// ---------- dusk ----------
await load('?time=0.72');
{
  await freeze();
  await snap('dusk_street', [0, 1.7, -8], [0, 2.2, -70], 62);
  await snap('dusk_range', [-184, 1.7, 0], [-500, 60, 0], 55);
  await thaw();
}
// ---------- night ----------
await load('?time=0.92');
{
  await freeze();
  await snap('night_street', [0, 1.7, -8], [0, 2.2, -70], 62);
  await snap('night_plaza', [-46, 1.7, -30], [-69, 6, -69], 58);
  await thaw();
}
// ---------- rain (pinned) ----------
await load('?time=0.5&rain=1');
{
  await freeze();
  await page.evaluate(() => { const g = window.__game; g.monsoon.timer = 99999; g.monsoon.rain = 0.9; });
  await snap('rain_street', [0, 1.7, -8], [0, 2.2, -70], 62);
  await thaw();
}
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

// s45: fresh-eyes re-judge of the whole game. All phases checkboxed DONE;
// history says verdicts rot, so re-shoot everything and judge harshly.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4311;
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
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s45_${name}.png` });
  console.log('shot', name);
}
async function chase(name) {
  await page.waitForTimeout(1200);
  await freeze();
  await page.screenshot({ path: `shots/s45_${name}.png` });
  await thaw();
  console.log('shot', name);
}
async function uiShot(name) {
  await freeze();
  await page.screenshot({ path: `shots/s45_${name}.png` });
  await thaw();
  console.log('shot', name);
}

// ---------- title ----------
await load('', false);
await uiShot('title');

// ---------- spawn live day ----------
await load('?time=0.5');
await uiShot('spawn_live_day');

// ---------- eye-level streets day ----------
await load('?time=0.5');
{
  await freeze();
  await snap('street_day_eye', [0, 1.7, -8], [0, 2.0, -60], 62);
  await snap('thamel_day', [-46, 1.7, -30], [-46, 2.2, -90], 66);
  await snap('thamel_day2', [-60, 1.7, -40], [20, 2.5, -40], 66);
  await snap('market_close', [-40, 1.5, -45], [-40, 1.2, -75], 58);
  await snap('crossroad', [0, 1.7, 0], [-60, 2.2, 0], 66);
  await thaw();
}
// temple square
await load('?time=0.5');
{
  await freeze();
  await snap('pagoda_plaza', [-69, 1.7, -50], [-69, 5, -69], 58);
  await snap('stupa_macro', [-40, 2.2, -20], [-69, 3, -69], 50);
  await thaw();
}
// ---------- golden hour + night ----------
await load('?time=0.78');
{
  await freeze();
  await snap('golden_street', [-46, 1.7, -30], [-46, 2.2, -90], 66);
  await thaw();
}
await load('?time=0.93');
{
  await freeze();
  await snap('thamel_night', [-46, 1.7, -30], [-46, 2.2, -90], 66);
  await snap('street_night', [0, 1.7, -8], [0, 2.0, -60], 62);
  await snap('pagoda_night', [-69, 1.7, -50], [-69, 5, -69], 58);
  await thaw();
}
// ---------- wide skyline + mountains ----------
await load('?time=0.42');
{
  await freeze();
  await snap('skyline_west', [-350, 130, -200], [0, 10, -30], 55);
  await snap('mountains_n', [0, 60, -350], [0, 120, -900], 50);
  await snap('mountains_e', [350, 60, 0], [900, 120, 0], 50);
  await snap('aerial', [0, 260, 0], [0, 0, -60], 55);
  await thaw();
}
// ---------- driving ----------
await load('?time=0.5');
await page.evaluate(() => {
  const g = window.__game;
  g.player.pos.set(0, 0, -10);
  const v = g.vehicles.nearest(g.player.pos, 99999);
  if (v) g.player.enterVehicle && g.player.enterVehicle(v);
});
await page.evaluate(() => { window.__game.input.keys = window.__game.input.keys || {}; window.__game.input.keys['w'] = true; });
await chase('drive_day');
await load('?time=0.93');
await page.evaluate(() => { window.__game.input.keys = window.__game.input.keys || {}; window.__game.input.keys['w'] = true; });
await chase('drive_night');

// ---------- phone ----------
await page.setViewportSize({ width: 390, height: 844 });
await load('?time=0.5');
await uiShot('phone_day');

console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();

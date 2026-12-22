// s44: unbiased fresh-eyes sweep. All phases were checkboxed DONE by prior
// sessions; this run re-judges the whole game from scratch with fresh
// screenshots before believing any of it.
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
  await page.screenshot({ path: `shots/s44_${name}.png` });
  console.log('shot', name);
}

// Live chase-cam view: put the player somewhere, let the loop settle the
// boom camera, freeze, grab the real framebuffer.
async function chase(name) {
  await page.waitForTimeout(1200);
  await freeze();
  await page.screenshot({ path: `shots/s44_${name}.png` });
  await thaw();
  console.log('shot', name);
}
async function uiShot(name) {
  await freeze();
  await page.screenshot({ path: `shots/s44_${name}.png` });
  await thaw();
  console.log('shot', name);
}
const teleport = (x, z, heading = 0) => page.evaluate(([x, z, h]) => {
  const g = window.__game;
  g.player.pos.set(x, 0, z);
  if ('heading' in g.player) g.player.heading = h;
}, [x, z, heading]);

// ---------- title (UI as itself) ----------
await load('', false);
await uiShot('title');

// ---------- spawn, live game view, day ----------
await load('?time=0.5');
await uiShot('spawn_live_day');

// ---------- eye-level street sweep (manual renders, day) ----------
{
  await freeze();
  await teleport(0, -8, 0);
  await snap('street_day_eye', [0, 1.7, -8], [0, 2.0, -60], 62);
  await thaw();
}
// thamel core — find a dense street; try the known landmark coords
await load('?time=0.5');
{
  await freeze();
  await snap('thamel_day', [-30, 1.7, -30], [-30, 2.2, -90], 66);
  await snap('thamel_day2', [-60, 1.7, -40], [20, 2.5, -40], 66);
  await snap('market_close', [-40, 1.5, -45], [-40, 1.2, -75], 58);
  await thaw();
}
// temple square (west pagoda block from BOSS.md: TX=-69 TZ=-69)
await load('?time=0.5');
{
  await freeze();
  await snap('pagoda_plaza', [-69, 1.7, -50], [-69, 5, -69], 58);
  await snap('stupa_macro', [-40, 2.2, -20], [-69, 3, -69], 50);
  await thaw();
}
// night
await load('?time=0.93');
{
  await freeze();
  await snap('thamel_night', [-30, 1.7, -30], [-30, 2.2, -90], 66);
  await snap('street_night', [0, 1.7, -8], [0, 2.0, -60], 62);
  await thaw();
}
// wide skyline + mountains
await load('?time=0.42');
{
  await freeze();
  await snap('skyline_west', [-350, 130, -200], [0, 10, -30], 55);
  await snap('mountains', [0, 60, -350], [0, 120, -900], 50);
  await thaw();
}
// driving chase cam — teleport onto a road, drive forward with input held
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

// ---------- phone layout ----------
await page.setViewportSize({ width: 390, height: 844 });
await load('?time=0.5');
await uiShot('phone_day');

console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();

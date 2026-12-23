// s49: fresh-eyes batch over scenes that have NOT been judged recently.
// Sessions 46-48 hammered the mountains/apron/paddy/torana; this batch
// re-judges STREET LIFE and ACTION instead: crowds, market row, shopfront
// bays, intersections, parked rows, animals, generic blocks, rain, dusk,
// chase, explosion, story dialog, phone UI.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4312;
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
  await page.screenshot({ path: `shots/s49_${name}.png` });
  console.log('shot', name);
}
async function uiShot(name) {
  await freeze();
  await page.screenshot({ path: `shots/s49_${name}.png` });
  await thaw();
  console.log('shot', name);
}

// ---------- title + phone ----------
await load('', false);
await uiShot('title');
await page.setViewportSize({ width: 390, height: 844 });
await load('?time=0.5');
await uiShot('phone_day');
await page.setViewportSize({ width: 1280, height: 720 });

// ---------- noon street life ----------
await load('?time=0.5');
{
  await freeze();
  // central Thamel street, eye level down the road (road centres at 46*n)
  await snap('street_core', [0, 1.7, -8], [0, 2.2, -70], 62);
  // market canopy row at glancing angle (historic offender)
  await snap('market_row', [14, 1.7, -36], [-30, 1.2, -36], 58);
  // shopfront bay head-on
  await snap('shop_bay', [4, 1.7, -50], [-12, 1.5, -50], 60);
  // intersection with traffic lights
  await snap('intersection', [46, 1.7, 46], [46, 2.0, -10], 58);
  // temple plaza from ground with crowd
  await snap('plaza_crowd', [-46, 1.7, -30], [-69, 6, -69], 58);
  await thaw();
}
// animals: cows on the road
await load('?time=0.5');
{
  await freeze();
  // cow positions unknown; probe for one and aim at it
  const cowAim = await page.evaluate(() => {
    const g = window.__game;
    let best = null, bd = 1e9;
    for (const c of g.cows.cows || []) {
      const d = Math.hypot(c.pos.x, c.pos.z);
      if (d < bd) { bd = d; best = c; }
    }
    if (!best) return null;
    return { p: [best.pos.x, 1.6, best.pos.z + 12], t: [best.pos.x, 1.2, best.pos.z] };
  });
  if (cowAim) await snap('cow_road', cowAim.p, cowAim.t, 55);
  await thaw();
}
// generic blocks at city edge (was uniform gray towers)
await load('?time=0.5');
{
  await freeze();
  await snap('generic_edge', [184, 1.7, -100], [184, 3, -190], 60);
  await snap('aerial_high', [0, 430, 0], [0, 0, -80], 55);
  await thaw();
}

// ---------- rain noon ----------
await load('?time=0.5&rain=1');
{
  await freeze();
  await snap('rain_street', [0, 1.7, -8], [0, 2.2, -60], 62);
  await thaw();
}

// ---------- dusk + night ----------
await load('?time=0.76');
{
  await freeze();
  await snap('dusk_street', [-46, 1.7, -30], [-46, 2.5, -100], 62);
  await thaw();
}
await load('?time=0.93');
{
  await freeze();
  await snap('night_street', [0, 1.7, -8], [0, 2.0, -60], 62);
  await snap('night_plaza', [-46, 1.7, -50], [-69, 5, -69], 58);
  await thaw();
}

// ---------- action: chase + explosion ----------
await load('?time=0.5');
{
  await page.evaluate(() => {
    const g = window.__game;
    g.player.pos.set(0, 0, -10);
    const v = g.vehicles.nearest(g.player.pos, 99999);
    if (v) g.player.enterVehicle && g.player.enterVehicle(v);
    g.police.wanted = 3; g.police.lastCrime = 0; g.police.decayT = 0;
  });
  // let the chase run a few real frames (headless slow-mo is fine)
  await page.waitForTimeout(2500);
  await freeze();
  await uiShot('chase_3star');
  await thaw();
}
await load('?time=0.5');
{
  await page.evaluate(() => {
    const g = window.__game;
    g.player.pos.set(0, 0, -10);
    const v = g.vehicles.nearest(g.player.pos, 99999);
    if (v) g.player.enterVehicle && g.player.enterVehicle(v);
  });
  await page.evaluate(() => {
    const g = window.__game;
    const p = g.camera.position.clone().add(new g.THREE.Vector3(6, 1.2, -14));
    g.explosions.explode(p, 1);
  });
  await page.waitForTimeout(350);
  await freeze();
  await uiShot('explosion');
  await thaw();
}

// ---------- story dialog ----------
await load('?time=0.5');
{
  await page.evaluate(() => { window.__game.story.begin && window.__game.story.begin(); });
  await page.waitForTimeout(600);
  await freeze();
  await page.evaluate(() => { window.__game.story.talk && window.__game.story.talk(); });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'shots/s49_story_dialog.png' });
  await thaw();
  console.log('shot story_dialog');
}

console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();

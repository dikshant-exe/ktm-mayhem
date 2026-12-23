// s47: full-game fresh-eyes re-judge. Standards views every session should
// re-verify, plus the s46 carried-forward list:
//   1. closeup foreground apron smooth (valley floor detGate on steep)
//   2. golden-hour anti-sun headings = near-silhouette walls (mild)
//   3. aerial disc seam faint at right limb
//   4. torana medallion "sticker" at macro
// Rig rules from s44/s46: ALWAYS drive the game camera + step __applyFog;
// aims on road coordinates (multiples of 46).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4313;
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
  await page.screenshot({ path: `shots/s47_${name}.png` });
  console.log('shot', name);
}
async function uiShot(name) {
  await freeze();
  await page.screenshot({ path: `shots/s47_${name}.png` });
  await thaw();
  console.log('shot', name);
}

// ---------- title ----------
await load('', false);
await uiShot('title');

// ---------- day streets ----------
await load('?time=0.5');
{
  await freeze();
  await snap('street_day', [44, 1.7, -60], [44, 2.0, -110], 62);
  await snap('street_day_cross', [46, 1.7, 44], [-110, 2.0, 46], 62);
  await snap('plaza_day', [-46, 1.7, -24], [-69, 5, -69], 58);
  await snap('market_zoom', [44, 1.7, 0], [40, 1.6, -14], 55);
  await thaw();
}
// ---------- night ----------
await load('?time=0.93');
{
  await freeze();
  await snap('street_night', [44, 1.7, -60], [44, 2.0, -110], 62);
  await snap('plaza_night', [-46, 1.7, -24], [-69, 5, -69], 58);
  await thaw();
}
// ---------- golden hour: sun-facing AND anti-sun (carried fwd #2) ----------
await load('?time=0.72');
{
  await freeze();
  await snap('golden_sunward', [44, 1.7, -30], [44, 2.2, -90], 66);
  await snap('golden_antisun', [44, 1.7, -30], [44, 2.2, 30], 66);
  await snap('golden_mtn_west', [-225, 1.7, 0], [-800, 90, 0], 60);
  await thaw();
}
// ---------- mountains: street-level ring, all four headings ----------
await load('?time=0.5');
{
  await freeze();
  await snap('mtn_north_eye', [0, 1.7, -225], [0, 90, -800], 60);
  await snap('mtn_south_eye', [0, 1.7, 225], [0, 90, 800], 60);
  await snap('mtn_east_eye', [225, 1.7, 0], [800, 90, 0], 60);
  await snap('mtn_west_eye', [-225, 1.7, 0], [-800, 90, 0], 60);
  // carried fwd #1: closeup foreground apron (valley floor at giant foot)
  await snap('mtn_closeup_n', [0, 40, -330], [60, 160, -780], 55);
  await snap('mtn_closeup_foreground', [0, 3, -300], [30, 60, -560], 60);
  await snap('mtn_overstreet', [-46, 1.7, -200], [-46, 110, -900], 55);
  await thaw();
}
// ---------- aerial (carried fwd #3: disc seam right limb) ----------
await load('?time=0.5');
{
  await freeze();
  await snap('aerial_high', [0, 430, 0], [0, 0, -80], 55);
  await snap('aerial_edge_se', [300, 260, 300], [40, 0, 40], 55);
  await thaw();
}
// ---------- torana macro (carried fwd #4) ----------
await load('?time=0.5');
{
  await freeze();
  await snap('torana_macro', [-52, 4.5, -55], [-69, 9, -69], 45);
  await snap('stupa_macro', [-60, 6, -60], [-69, 10, -69], 50);
  await thaw();
}
// ---------- driving (gameplay camera, not posed) ----------
await load('?time=0.5');
await page.evaluate(() => {
  const g = window.__game;
  g.player.pos.set(0, 0, -10);
  const v = g.vehicles.nearest(g.player.pos, 99999);
  if (v) g.player.enterVehicle && g.player.enterVehicle(v);
});
await page.evaluate(() => { window.__game.input.keys = window.__game.input.keys || {}; window.__game.input.keys['w'] = true; });
await new Promise(r => setTimeout(r, 1200));
await freeze();
await page.screenshot({ path: 'shots/s47_drive_day.png' });
await thaw();
console.log('shot drive_day');

// ---------- ped / crowd check ----------
await load('?time=0.5');
{
  await freeze();
  await snap('crowd_zoom', [46, 1.6, -20], [40, 1.5, -8], 50);
  await thaw();
}

// ---------- phone ----------
await page.setViewportSize({ width: 390, height: 844 });
await load('?time=0.5');
await uiShot('phone_day');

console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();

// s46: fresh-eyes judge of the s45 mountain rebuild (self-verified only in
// s45 — s44 taught us the rig's own pass is not a verdict), plus the s45
// carried-forward list: south toe aprons, aerial ground-disc edge, scrub
// polyhedra from range, torana macro, and a CORRECTED golden hour
// (?time=0.72 — the s45 "golden_street" at 0.78 was sun below horizon).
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
    // s46b: use the GAME camera — fog far + ridge uHazeBase derive from its
    // height, so a throwaway camera silently skipped every height-dependent
    // fog fix (the aerial came back as a fog blob that doesn't exist in
    // gameplay). Step fog manually; the live tick is frozen.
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
  await page.screenshot({ path: `shots/s46_${name}.png` });
  console.log('shot', name);
}
async function uiShot(name) {
  await freeze();
  await page.screenshot({ path: `shots/s46_${name}.png` });
  await thaw();
  console.log('shot', name);
}

// ---------- title ----------
await load('', false);
await uiShot('title');

// ---------- mountains: 4 headings from street-level city edge ----------
// Aims fixed to the road grid (roads at multiples of 46). Eye-level from
// just inside the city edge looking straight out — the judging altitude.
await load('?time=0.5');
{
  await freeze();
  await snap('mtn_north_eye', [0, 1.7, -225], [0, 90, -800], 60);
  await snap('mtn_south_eye', [0, 1.7, 225], [0, 90, 800], 60);
  await snap('mtn_east_eye', [225, 1.7, 0], [800, 90, 0], 60);
  await snap('mtn_west_eye', [-225, 1.7, 0], [-800, 90, 0], 60);
  // overstreet: the range seen down a street gap (the real player view)
  await snap('mtn_overstreet', [-46, 1.7, -200], [-46, 110, -900], 55);
  // elevated from ring road corner: south toe aprons + foothill front
  await snap('mtn_south_band', [0, 26, 200], [0, 60, 700], 62);
  // closeup at a giant band (camera outside gameplay is fine for renders)
  await snap('mtn_closeup_n', [0, 40, -330], [60, 160, -780], 55);
  await thaw();
}
// ---------- aerial: ground disc edges + range ring ----------
await load('?time=0.5');
{
  await freeze();
  await snap('aerial_high', [0, 430, 0], [0, 0, -80], 55);
  await snap('aerial_edge_ne', [300, 260, 300], [-40, 0, -40], 55);
  // scrub/boulders from range: city edge outward at low altitude
  await snap('scrub_range', [230, 12, 60], [420, 20, 140], 55);
  await thaw();
}
// ---------- REAL golden hour (0.72: sunHeight ~ +0.18) ----------
await load('?time=0.72');
{
  await freeze();
  await snap('golden_street', [-46, 1.7, -30], [-46, 2.2, -90], 66);
  await snap('golden_mtn_west', [-225, 1.7, 0], [-800, 90, 0], 60);
  await snap('golden_plaza', [-69, 1.7, -50], [-69, 5, -69], 58);
  await thaw();
}
// ---------- night + street regressions ----------
await load('?time=0.93');
{
  await freeze();
  await snap('street_night', [0, 1.7, -8], [0, 2.0, -60], 62);
  await snap('pagoda_night', [-69, 1.7, -50], [-69, 5, -69], 58);
  await thaw();
}
await load('?time=0.5');
{
  await freeze();
  await snap('street_day_eye', [0, 1.7, -8], [0, 2.0, -60], 62);
  // torana macro carry-forward (s43): gilt fan over the cella door
  await snap('torana_macro', [-52, 4.5, -55], [-69, 9, -69], 45);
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
await new Promise(r => setTimeout(r, 1200));
await freeze();
await page.screenshot({ path: 'shots/s46_drive_day.png' });
await thaw();
console.log('shot drive_day');

// ---------- phone ----------
await page.setViewportSize({ width: 390, height: 844 });
await load('?time=0.5');
await uiShot('phone_day');

console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();

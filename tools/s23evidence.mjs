// s23 fresh-eyes evidence batch: scenes never/rarely judged on their own —
// on-foot player, cow, tempo, market stall, shop drive-in, police cruiser,
// overhead wires, story marker, HUD/start UI, monsoon day+night.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4233;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function boot(q = '') {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.screenshot({ path: 'shots/s23a_ui_start.png' });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(700);
}
async function freeze() {
  await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
  await page.waitForTimeout(300);
}
async function unfreeze() {
  await page.evaluate(() => { window.requestAnimationFrame = window.__raf; });
}
// frozen-frame custom camera shot
async function shot(tag, from, to) {
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s23_${tag}.png` });
  console.log('shot', tag);
}
// entity-close shot: find entity pos in-page, place cam 6.5m SW at eye height
async function entityShot(tag, finder, dist = 6.5) {
  const p = await page.evaluate(finder);
  if (!p) { console.log('SKIP', tag, 'no target'); return; }
  const dx = -0.6, dz = -0.8, L = Math.hypot(dx, dz);
  const from = [p.x + dx / L * dist, p.y + 2.2, p.z + dz / L * dist];
  await shot(tag, from, [p.x, p.y + 0.9, p.z]);
}

await boot();

// ---- frozen-frame sweep (day default t=0.32) ----
await freeze();
await entityShot('cow_close', () => {
  const g = window.__game; let best = null, bd = 1e9;
  for (const c of g.cows.cows) { const d = c.pos.distanceTo(g.focus().pos); if (d < bd) { bd = d; best = c; } }
  return best && { x: best.pos.x, y: 0, z: best.pos.z };
});
await entityShot('tempo_close', () => {
  const g = window.__game; let best = null, bd = 1e9;
  for (const v of g.vehicles.vehicles) {
    if (!/tempo/i.test(v.kind || '')) continue;
    const d = v.pos.distanceTo(g.focus().pos); if (d < bd) { bd = d; best = v; }
  }
  return best && { x: best.pos.x, y: 0, z: best.pos.z };
});
await entityShot('police_close', () => {
  const g = window.__game; let best = null, bd = 1e9;
  for (const v of g.vehicles.vehicles) {
    if (!/police/i.test(v.kind || '')) continue;
    const d = v.pos.distanceTo(g.focus().pos); if (d < bd) { bd = d; best = v; }
  }
  return best && { x: best.pos.x, y: 0, z: best.pos.z };
}, 8);
await shot('wires_up', [0, 1.8, -40], [3, 14, 30]);
await unfreeze();

// ---- police chase: set stars, let cruisers spawn, shoot live-ish ----
await page.evaluate(() => { window.__game.police.stars = 2; });
await page.waitForTimeout(6000);
await freeze();
await entityShot('police_chase', () => {
  const g = window.__game; let best = null, bd = 1e9;
  for (const v of g.vehicles.vehicles) {
    if (!/police/i.test(v.kind || '')) continue;
    const d = v.pos.distanceTo(g.focus().pos); if (d < bd) { bd = d; best = v; }
  }
  return best && { x: best.pos.x, y: 0, z: best.pos.z };
}, 9);
await unfreeze();
await page.evaluate(() => { window.__game.police.stars = 0; });

// ---- marker at gameplay distance (pickup beam) ----
await freeze();
await page.evaluate(() => {
  // park a marker right down the road from the player for a fair judge
  const g = window.__game; const f = g.focus();
  g.missions.pickup.visible = true;
  g.missions.pickup.position.set(f.pos.x + 30, 0, f.pos.z);
  window.__mk = { x: f.pos.x + 30, z: f.pos.z };
});
{
  const p = await page.evaluate(() => window.__mk);
  await shot('marker_dist', [p.x - 34, 2.4, p.z - 6], [p.x, 2.2, p.z]);
}
await unfreeze();

// ---- on-foot player close (real camera-ish framing via frozen cam) ----
await freeze();
await entityShot('foot_player', () => {
  const g = window.__game; const f = g.focus();
  return { x: f.pos.x, y: f.pos.y || 0, z: f.pos.z };
}, 4.5);
await unfreeze();

// ---- monsoon ----
await boot('?rain=1');
await freeze();
await shot('rain_day_canyon', [0, 1.8, -50], [0, 1.6, 60]);
await shot('rain_day_plaza', [48, 1.8, 48], [23, 7, 23]);
await unfreeze();
await boot('?rain=1&time=0.05');
await freeze();
await shot('rain_night_canyon', [0, 1.8, -50], [0, 1.6, 60]);
await unfreeze();

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

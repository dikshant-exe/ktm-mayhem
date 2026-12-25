// s57: fresh harsh-judgment batch over scenes rarely judged recently.
// Rules (from BOSS.md harness notes): freeze the raf loop BEFORE every shot;
// cameras on road centrelines (roads = k*46) or within ~5m; hide the player's
// scooter + model in teleported shots; raycast+describe in ONE evaluate.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4362;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const step = (n, dt = 0.05) => page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) window.__stepOnce(dt); }, [n, dt]);
const movePlayer = (x, z) => page.evaluate(([x, z]) => {
  const g = window.__game;
  const f = g.focus();
  if (f && f.pos) { f.pos.x = x; f.pos.z = z; }
  if (g.player && g.player.pos) g.player.pos.set(x, 0, z);
  if (g.player && g.player.model) { g.player.model.visible = false; }
  if (g.player && g.player.vehicle && g.player.vehicle.model) g.player.vehicle.model.visible = false;
}, [x, z]);
const setTime = t => page.evaluate(([t]) => { window.__game.dayNight.time = t; }, [t]);
async function snap(name, from, to, fov = 58) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s57_${name}.png` });
  console.log('shot', name);
}
// nearest cow probe: return camera-ready pose info in ONE evaluate
const cowInfo = () => page.evaluate(() => {
  const g = window.__game;
  const cows = ((g.cows && g.cows.cows) || []).filter(c => c && c.pos).map(c => ({ x: +c.pos.x.toFixed(1), z: +c.pos.z.toFixed(1), h: +c.heading?.toFixed?.(2) }));
  return cows.slice(0, 12);
});

// ---------- DAY NOON ----------
await setTime(0.5); await step(10, 0.05);
await movePlayer(0, 60);
await snap('core_day', [0, 1.7, 60], [0, 1.5, 0], 58);
await snap('bay_day', [0, 1.7, -40], [-6, 2.2, -54], 55);
await snap('race_gate', [0, 1.7, 8], [0, 1.6, -29], 58);
// parked fleet row on west edge road at z=115
await movePlayer(-184, 100);
await snap('fleet_day', [-184, 1.7, 100], [-184, 1.4, 124], 58);
// cows
const cows = await cowInfo();
console.log('cows:', JSON.stringify(cows));
if (cows.length) {
  const c = cows[0];
  await movePlayer(Math.round(c.x / 46) * 46, c.z);
  const cx = Math.round(c.x / 46) * 46;
  await snap('cow_day', [cx + 6, 1.7, c.z + 6], [c.x, 1.2, c.z], 50);
}
// stupa side close
await snap('stupa_side', [0, 1.7, 22], [4, 4, -2], 55);

// ---------- DUSK ----------
await setTime(0.75); await step(10, 0.05);
await snap('canyon_dusk', [-46, 1.7, -60], [-46, 1.5, 40], 58);
await movePlayer(-230, 46);
await snap('mountains_dusk', [-230, 1.9, 46], [-262, 24, 46], 58);
await snap('plaza_dusk', [0, 1.7, 24], [0, 2.2, -6], 58);

// ---------- NIGHT ----------
await setTime(0.97); await step(10, 0.05);
await snap('junction_night', [0, 1.7, 26], [0, 1.5, 48], 58);
await snap('neon_night', [0, 1.7, 60], [0, 1.4, 0], 58);
await snap('plaza_night', [0, 1.7, 24], [0, 2.2, -6], 58);

// ---------- AERIAL (frozen frame) ----------
await setTime(0.5);
await snap('aerial', [0, 230, 170], [0, 0, 0], 55);

console.log('ERRORS:', errors);
await browser.close();
server.kill();
process.exit(0);

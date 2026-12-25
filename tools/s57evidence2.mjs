// s57 v2: freeze() is actually CALLED this time (v1 never called it — every
// shot was the chase cam following the teleported player).
// Plaza block sits between the center roads at (23,23).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4363;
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
  if (g.player && g.player.model) g.player.model.visible = false;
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
const cowInfo = () => page.evaluate(() => {
  const g = window.__game;
  return ((g.cows && g.cows.cows) || []).filter(c => c && c.pos).map(c => ({ x: +c.pos.x.toFixed(1), z: +c.pos.z.toFixed(1) }));
});

await setTime(0.5); await step(10, 0.05); await freeze();
await movePlayer(0, 60);
await snap('core_day', [0, 1.7, 60], [0, 1.5, 0], 58);
await snap('race_gate', [0, 1.7, 8], [0, 1.6, -29], 58);
await snap('stupa_day', [0, 1.7, 23], [23, 5, 23], 58);
await snap('bay_day', [0, 1.7, -40], [-6, 2.2, -54], 55);
const cows = await cowInfo();
console.log('cows:', JSON.stringify(cows.slice(0, 6)));
if (cows.length) {
  const c = cows[0];
  const cx = Math.round(c.x / 46) * 46;
  await movePlayer(cx, c.z);
  await snap('cow_day', [cx + 5, 1.6, c.z + 2], [c.x, 1.1, c.z], 50);
}
await movePlayer(-184, 130);
await snap('fleet_day', [-184, 1.7, 130], [-184, 1.4, 105], 58);

await setTime(0.73); await step(10, 0.05);
await movePlayer(0, 23);
await snap('plaza_golden', [0, 1.7, 23], [23, 5, 23], 58);
await movePlayer(-230, 46);
await snap('mountains_golden', [-230, 1.9, 46], [-262, 24, 46], 58);

await setTime(0.97); await step(10, 0.05);
await movePlayer(0, 23);
await snap('plaza_night', [0, 1.7, 23], [23, 4, 23], 58);
await snap('junction_night', [0, 1.7, 26], [0, 1.5, 48], 58);
await snap('neon_night', [0, 1.7, 60], [0, 1.4, 0], 58);

await setTime(0.5);
await snap('aerial', [0, 230, 170], [0, 0, 0], 55);

console.log('ERRORS:', errors);
await browser.close();
server.kill();
process.exit(0);

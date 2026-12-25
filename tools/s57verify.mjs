// s57 verify: stupa dome after the cow-spot fix — same poses as evidence batch.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4364;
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
  await page.screenshot({ path: `shots/s57v_${name}.png` });
  console.log('shot', name);
}
await setTime(0.5); await step(10, 0.05); await freeze();
await movePlayer(0, 23);
await snap('day_west', [0, 1.7, 23], [23, 5, 23], 58);
await movePlayer(23, 46);
await snap('day_north', [23, 1.7, 46], [23, 5, 23], 58);
await setTime(0.97); await step(10, 0.05);
await movePlayer(0, 23);
await snap('night_west', [0, 1.7, 23], [23, 4, 23], 58);
console.log('ERRORS:', errors);
await browser.close();
server.kill();
process.exit(0);

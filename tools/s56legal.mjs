// s56: re-shoot edge streets from LEGAL cameras (on road centrelines).
// roads = multiples of 46, from -230..230 (GRID_N=5, SPACING=46).
// Legal = camera within ~5m of a road line.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4361;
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
await page.evaluate(() => { window.__game.dayNight.time = 0.5; });
await step(10, 0.05);
await freeze();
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
  await page.screenshot({ path: `shots/s56_${name}.png` });
  console.log('shot', name);
}
const movePlayer = (x, z) => page.evaluate(([x, z]) => {
  const g = window.__game;
  const f = g.focus();
  if (f && f.pos) { f.pos.x = x; f.pos.z = z; }
  if (g.player && g.player.pos) g.player.pos.set(x, 0, z);
  if (g.player && g.player.model) g.player.model.position.set(x, 0, z);
}, [x, z]);
// west edge road x=-184 (road line), looking both ways + across a junction
await movePlayer(-184, 60);
await snap('west_north', [-184, 1.8, 60], [-184, 1.4, 14], 58);
await snap('west_south', [-184, 1.8, 60], [-184, 1.4, 106], 58);
await movePlayer(-230, 46);
await snap('rim_east', [-230, 1.8, 46], [-184, 1.4, 46], 58);
// south edge road z=-138: along view
await movePlayer(-92, -138);
await snap('south_along', [-92, 1.8, -138], [-46, 1.4, -138], 58);
console.log('ERRORS:', errors);
await browser.close();
server.kill();
process.exit(0);

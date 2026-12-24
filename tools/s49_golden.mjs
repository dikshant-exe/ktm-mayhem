// s49: judge the carried-forward golden-hour items. Anti-sun (east) vs
// sun-side (west) headings at time 0.72, plus the HUD label nit.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4317;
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
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s49_${name}.png` });
  console.log('shot', name);
}

await load('?time=0.72');
const label = await page.evaluate(() => document.body.innerText.match(/[^\n]*(Dawn|Evening|Day|Night|Golden)[^\n]*/)?.[0] || 'no label');
console.log('HUD label @0.72:', JSON.stringify(label));
{
  await freeze();
  await snap('golden_east_antisun', [225, 1.7, 0], [800, 90, 0], 60);
  await snap('golden_west_sunside', [-225, 1.7, 0], [-800, 90, 0], 60);
  await snap('golden_north_mid', [0, 1.7, -225], [0, 90, -800], 60);
  await thaw();
}
await load('?time=0.5');
{
  await freeze();
  await snap('noon_east_ref', [225, 1.7, 0], [800, 90, 0], 60);
  await thaw();
}
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();

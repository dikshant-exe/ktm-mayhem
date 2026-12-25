// s60 warm A/B — reshoot the s60c sun-side pairs + noon/golden regression.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4404;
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
await page.evaluate(() => {
  window.__raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;
});
const SHOTS = [
  ['dawn_d0.03', 0.28], ['dusk_d0.03', 0.72],
  ['dawn_d0.05', 0.30], ['dusk_d0.05', 0.70],
  ['noon', 0.50], ['golden', 0.73], ['night', 0.97],
];
for (const [name, t] of SHOTS) {
  await page.evaluate(([t]) => {
    const g = window.__game;
    g.dayNight.time = t;
    for (let i = 0; i < 3; i++) window.__stepOnce(0.05);
  }, [t]);
  await page.evaluate(([t]) => {
    const g = window.__game;
    const o = g.dayNight.sunOffset;
    const az = Math.atan2(o.x, o.z);
    const camX = az > 0 ? 184 : -184;
    const h = az > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.camera.position.set(camX, 1.7, 0);
    g.camera.lookAt(camX + Math.sin(h) * 300, 18, Math.cos(h) * 300);
    g.camera.fov = 58;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [t]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s60w_${name}.png` });
  console.log('shot', name);
}
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

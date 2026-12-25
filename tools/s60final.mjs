// s60 final pairs — rain PINNED to 0 (the s58 harness note: the monsoon timer
// ticks on its own; a random shower fogs far to 110 and washes the range).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4406;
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
for (const t of [0.28, 0.72, 0.5]) {
  const out = await page.evaluate(([t]) => {
    const g = window.__game;
    g.dayNight.time = t;
    g.monsoon.timer = 99999;
    g.monsoon.rain = 0;
    for (let i = 0; i < 3; i++) window.__stepOnce(0.05);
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
    window.__applyFog(0.5); // converge the dt-lerp fully
    g.renderer.render(g.scene, g.camera);
    return { rain: +g.monsoon.rain.toFixed(3), label: g.dayNight.label };
  }, [t]);
  console.log(t, JSON.stringify(out));
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s60f_t${t}.png` });
}
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

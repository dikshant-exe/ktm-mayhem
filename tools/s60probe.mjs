// s60 probe — one pose, print state, snap.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4405;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
await page.evaluate(() => {
  window.__raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;
});
for (const t of [0.28, 0.72]) {
  const info = await page.evaluate(([t]) => {
    const g = window.__game;
    g.dayNight.time = t;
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
    g.renderer.render(g.scene, g.camera);
    return { t, time: +g.dayNight.time.toFixed(3), sh: +g.dayNight.sunHeight.toFixed(3), off: { x: +o.x.toFixed(1), y: +o.y.toFixed(1), z: +o.z.toFixed(1) }, az: +az.toFixed(3), camX, label: g.dayNight.label };
  }, [t]);
  console.log(JSON.stringify(info));
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s60p_${info.camX > 0 ? 'east' : 'west'}_t${t}.png` });
}
await browser.close(); server.kill(); process.exit(0);

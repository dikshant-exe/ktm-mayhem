// s60 retry — cameras ON the x=0 road line (no engulf), look toward sun az.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4402;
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
for (const d of [0.03, 0.05]) {
  for (const t of [0.25 + d, 0.75 - d]) {
    await page.evaluate(([t]) => {
      const g = window.__game;
      g.dayNight.time = t;
      for (let i = 0; i < 3; i++) window.__stepOnce(0.05);
    }, [t]);
    const az = await page.evaluate(() => {
      const g = window.__game;
      const o = g.dayNight.sunOffset;
      return Math.atan2(o.x, o.z);
    });
    for (const [tag, h] of [['sun', az], ['anti', az + Math.PI]]) {
      await page.evaluate(([h]) => {
        const g = window.__game;
        g.camera.position.set(0, 1.7, 60);
        g.camera.lookAt(Math.sin(h) * 220, 16, 60 + Math.cos(h) * 220);
        g.camera.fov = 58;
        g.camera.updateProjectionMatrix();
        g.camera.updateMatrixWorld(true);
        window.__applyFog(0.5);
        g.renderer.render(g.scene, g.camera);
      }, [h]);
      await page.waitForTimeout(120);
      const side = t < 0.5 ? 'dawn' : 'dusk';
      await page.screenshot({ path: `shots/s60b_${side}_d${d}_${tag}.png` });
      console.log('shot', side, d, tag);
    }
  }
}
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

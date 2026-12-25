// s60 retry 2 — judge the SKY: camera on the east edge road (184, 1.7, 0)
// looking outward +x (both dawns/dusks have sun az ~+-1.18 = +x quadrant),
// and the west edge looking -x for the anti-sun read.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4403;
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
    const eastward = az > 0; // sun toward +x
    const camX = eastward ? 184 : -184;
    const h = eastward ? Math.PI / 2 : -Math.PI / 2;
    await page.evaluate(([camX, h]) => {
      const g = window.__game;
      g.camera.position.set(camX, 1.7, 0);
      g.camera.lookAt(camX + Math.sin(h) * 300, 18, Math.cos(h) * 300);
      g.camera.fov = 58;
      g.camera.updateProjectionMatrix();
      g.camera.updateMatrixWorld(true);
      window.__applyFog(0.5);
      g.renderer.render(g.scene, g.camera);
    }, [camX, h]);
    await page.waitForTimeout(120);
    const side = t < 0.5 ? 'dawn' : 'dusk';
    await page.screenshot({ path: `shots/s60c_${side}_d${d}_${eastward ? 'sun' : 'anti'}.png` });
    console.log('shot', side, d, eastward ? 'sun' : 'anti', 'camX', camX);
  }
}
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

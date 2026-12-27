// s73: game-camera A/B re-shoot of the sweep's mountain + aerial poses
// (s72judge's throwaway camera silently skipped height-fog terms — s46 trap)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4502;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(() => {
  let t = 0;
  performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => {
    for (let i = 0; i < n; i++) {
      const q = cbs.splice(0);
      if (!q.length) break;
      for (const cb of q) cb(t);
    }
  };
});
const shots = JSON.parse(process.argv[2] || '[]');
for (const s of shots) {
  await page.goto(`http://localhost:${PORT}/?time=${s.time}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000, polling: 1000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0;
    g.police.wanted = 0;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(60);
    g.renderer.render = real;
  });
  await page.evaluate(([s]) => {
    const g = window.__game;
    const cam = g.camera;
    cam.position.set(s.ex, s.ey, s.ez);
    cam.lookAt(s.tx, s.ty, s.tz);
    cam.fov = s.fov || 55;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    window.__applyFog(g.dayNight.time);
    window.__applyFog(g.dayNight.time);
    g.renderer.render(g.scene, cam);
  }, [s]);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/${s.name}.png`, timeout: 120000 });
  console.log('shot', s.name, errors[0] || '');
  errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);

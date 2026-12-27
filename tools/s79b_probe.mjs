// s79b: why are mountains missing? capture console + shader program status.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4498;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message.slice(0, 300)));
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text().slice(0, 400)); });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const info = await page.evaluate(() => {
  const g = window.__game;
  const ridge = g.scene.getObjectByName('ridgeField');
  return {
    ridgeExists: !!ridge,
    visible: ridge ? ridge.visible : null,
    parentInScene: ridge ? !!ridge.parent : null,
    tris: ridge ? ridge.geometry.index.count / 3 : null,
    rendererInfo: g.renderer.info.render,
    gl: g.renderer.getContext().getParameter(g.renderer.getContext().VERSION),
  };
});
console.log(JSON.stringify(info, null, 1));
// render one frame from the mtn pose and count non-sky pixels along a column
await page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
  cam.position.set(0, 1.7, -225);
  cam.lookAt(0, 90, -800);
  g.renderer.render(g.scene, cam);
});
await page.screenshot({ path: 'shots/s79b_mtn.png' });
console.log('errors:', errors.slice(0, 10));
await browser.close(); server.kill(); process.exit(0);

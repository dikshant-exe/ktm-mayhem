// s51f: fireworks re-judge (additive embers) at the same night angle.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4331;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto(`http://localhost:4331/?time=0.93`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  window.__game.player.pos.set(0, 0, -30);
  window.__game.fireworks.startChaos(60);
});
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.evaluate(() => { for (let i = 0; i < 70; i++) window.__stepOnce(0.05); });
await page.evaluate(([from, to, fov]) => {
  const g = window.__game;
  g.camera.position.set(...from);
  g.camera.lookAt(...to);
  g.camera.fov = fov;
  g.camera.updateProjectionMatrix();
  g.camera.updateMatrixWorld(true);
  window.__applyFog(0.5);
  window.__applyFog(0.5);
  g.renderer.render(g.scene, g.camera);
}, [[0, 2.0, -14], [0, 9, -50], 58]);
await page.screenshot({ path: 'shots/s51f_fireworks.png' });
console.log('shot');
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

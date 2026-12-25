// s65c: player scooter close read — kerbside 3m, 6m, and 10m chase views.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4425;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  if (g.dayNight) g.dayNight.time = 0.5;
});
await page.evaluate(() => { window.__giveCar && window.__giveCar(); });
await page.waitForTimeout(500);
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await freeze();
const p = await page.evaluate(() => {
  const g = window.__game, v = g.player.veh || g.player;
  const pos = g.player.pos;
  return { x: pos.x, y: pos.y, z: pos.z };
});
console.log('player at', JSON.stringify(p));
async function snap(name, off, toOff, fov = 50) {
  await page.evaluate(([off, toOff, fov]) => {
    const g = window.__game;
    const pos = g.player.pos;
    g.camera.position.set(pos.x + off[0], pos.y + off[1], pos.z + off[2]);
    g.camera.lookAt(pos.x + toOff[0], pos.y + toOff[1], pos.z + toOff[2]);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [off, toOff, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s65c_${name}.png` });
  console.log('shot', name, errors.length ? ('ERR ' + errors[errors.length - 1]) : '');
}
await snap('scoot_3m', [1.6, 1.0, 2.2], [0, 0.7, 0], 45);
await snap('scoot_6m', [2.4, 1.3, 4.5], [0, 0.6, 0], 45);
await snap('scoot_chase', [0, 2.6, 6.5], [0, 1.0, -4], 62);
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

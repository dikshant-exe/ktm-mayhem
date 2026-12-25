// s59 dog retry 3 — dump model world pos + visible AFTER the manual steps.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4397;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
await page.evaluate(() => {
  window.__raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;
});
const out = await page.evaluate(() => {
  const g = window.__game;
  const dogs = (g.peds && g.peds.dogs) || [];
  const d = dogs[0];
  if (!d) return null;
  const before = { px: +g.player.pos.x.toFixed(1), pz: +g.player.pos.z.toFixed(1) };
  d.pos.set(0, 0, -10); // park the dog 10m ahead of the player
  if (g.player) { g.player.pos.set(0, 0, -7); const f = g.focus(); if (f && f.pos) { f.pos.x = 0; f.pos.z = -7; } }
  for (let i = 0; i < 4; i++) window.__stepOnce(0.05);
  const v = new (d.model.position.constructor)();
  d.model.getWorldPosition(v);
  return { before, dogPos: { x: +d.pos.x.toFixed(2), z: +d.pos.z.toFixed(2) }, model: { x: +v.x.toFixed(2), y: +v.y.toFixed(2), z: +v.z.toFixed(2) }, visible: d.model.visible, parentVis: d.model.parent ? d.model.parent.visible : null, playerAfter: { x: +g.player.pos.x.toFixed(1), z: +g.player.pos.z.toFixed(1) } };
});
console.log(JSON.stringify(out));
await page.evaluate(() => {
  const g = window.__game;
  if (g.player.model) g.player.model.visible = false;
  if (g.player.vehicle && g.player.vehicle.model) g.player.vehicle.model.visible = false;
  g.camera.position.set(0, 1.1, -6.6);
  g.camera.lookAt(0, 0.5, -10);
  g.camera.fov = 44;
  g.camera.updateProjectionMatrix();
  g.camera.updateMatrixWorld(true);
  window.__applyFog(0.5);
  g.renderer.render(g.scene, g.camera);
});
await page.waitForTimeout(120);
await page.screenshot({ path: 'shots/s59v_dog_retry3.png' });
console.log('shot dog_retry3');
await browser.close(); server.kill(); process.exit(0);

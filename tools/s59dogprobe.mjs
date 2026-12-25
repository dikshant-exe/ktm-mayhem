// s59 dogprobe — where is the dog's MESH vs its sim pos at snap time?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4395;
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
const info = await page.evaluate(() => {
  const dogs = (window.__game.peds && window.__game.peds.dogs) || [];
  return dogs.slice(0, 6).map(d => {
    let mesh = d.mesh || d.model || d.obj || null;
    let mp = null;
    if (mesh && mesh.getWorldPosition) { const v = mesh.getWorldPosition(new (mesh.position.constructor)()); mp = { x: +v.x.toFixed(1), y: +v.y.toFixed(1), z: +v.z.toFixed(1) }; }
    return { pos: d.pos ? { x: +d.pos.x.toFixed(1), z: +d.pos.z.toFixed(1) } : null, mesh: mp, visible: mesh ? mesh.visible : null, keys: Object.keys(d).slice(0, 12) };
  });
});
console.log(JSON.stringify(info, null, 1));
await browser.close(); server.kill(); process.exit(0);

// s73: census every mesh in the BUILT ambulance, then hide non-template
// meshes to isolate the cream windshield squares.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4500;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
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
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000, polling: 1000 });
await page.evaluate(() => { document.querySelector('#startBtn')?.click(); });
await page.waitForTimeout(500);
await page.evaluate(() => {
  const g = window.__game;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(60);
  g.renderer.render = real;
  let v = null;
  for (let i = 0; i < 20 && !v; i++) {
    const c = window.__spawnKind('micro');
    if (c.mesh.userData.carName === 'ambulance') v = c;
  }
  window.__ambu = v;
  if (v) { v.parkAt(new g.THREE.Vector3(48.5, 0, -2), 0); v.mesh.updateMatrixWorld(true); }
});
const census = await page.evaluate(() => {
  const v = window.__ambu;
  const rows = [];
  v.mesh.updateMatrixWorld(true);
  v.mesh.traverse((o) => {
    if (!o.isMesh) return;
    const box = new window.__game.THREE.Box3().setFromObject(o);
    rows.push({ name: o.name || '(unnamed)', keep: !!o.userData.keep,
      skinned: !!o.isSkinnedMesh,
      mat: o.material && o.material.color ? '#' + o.material.color.getHexString() : '?',
      emissive: o.material && o.material.emissive ? '#' + o.material.emissive.getHexString() : null,
      y: [box.min.y, box.max.y].map(n => +n.toFixed(2)),
      z: [box.min.z, box.max.z].map(n => +n.toFixed(2)),
      params: o.geometry && o.geometry.parameters ? Object.fromEntries(Object.entries(o.geometry.parameters).filter(([k, val]) => typeof val === 'number').slice(0, 4)) : null });
  });
  return rows;
});
console.log(JSON.stringify(census, null, 1));
await browser.close(); server.kill(); process.exit(0);

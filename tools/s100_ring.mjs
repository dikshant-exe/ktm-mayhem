// s100: outer-ring life census — player teleported onto the east ring street
// (x=138), day + golden hour, count visible peds/stalls/AI vehicles nearby.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4617;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
const shots = process.argv[2] ? [{ name: process.argv[2], time: process.argv[2]==='ring_golden'?0.72:0.5, ey: 1.7 }] : [
  { name: 'ring_day', time: 0.5, ey: 1.7 },
  { name: 'ring_golden', time: 0.72, ey: 1.7 },
];
for (const s of shots) {
  await page.goto(`http://localhost:${PORT}/?time=${s.time}`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    g.dayNight.powerOn = true; g.dayNight.powerTimer = 9999;
    // teleport the player onto the ring street so peds recycle near it
    g.player.pos.set(138 + 3.5, 0, 120);
  });
  await page.evaluate(() => { window.__pump(20); });
  await page.evaluate((s) => {
    const g = window.__game;
    const cam = g.camera;
    cam.position.set(138 + 3.5, s.ey, 90); cam.lookAt(138 + 3.5, 2.0, 160);
    const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235 * (1 - farT); u.uHazeBase.value = 235 * (1 - farT);
    g.scene.fog.near = 70; g.scene.fog.far = 470 + 1200 * farT;
    g.post.composer.render();
    // census: things within 100m of the pose
    const c = new g.THREE.Vector3(141.5, 0, 120);
    const n = { peds: 0, vehicles: 0, stalls: 0 };
    for (const p of g.peds.peds) { const w = p.mesh ? p.mesh.position : p.pos; if (w && w.distanceTo(c) < 100) n.peds++; }
    for (const v of g.vehicles.vehicles) { const w = v.mesh.getWorldPosition(new g.THREE.Vector3()); if (w.distanceTo(c) < 100) n.vehicles++; }
    for (const grp of g.market.groups) { const w = grp.getWorldPosition(new g.THREE.Vector3()); if (w.distanceTo(c) < 100) n.stalls++; }
    window.__census = n;
  }, s);
  const census = await page.evaluate(() => window.__census);
  console.log('shot', s.name, JSON.stringify(census));
  await page.screenshot({ path: `shots/s100_ring_${s.name}.png` });
}
await browser.close(); server.kill(); process.exit(0);

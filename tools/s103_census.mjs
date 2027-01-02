// s103: gameplay-camera census (carry 3). Detached frames recycle peds near
// the player (s100 artifact) and always look empty. Boot at DEFAULT time,
// teleport the player onto busy streets, pump real frames, screenshot the
// game's own chase/on-foot camera, and census entities around the player.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4509;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
const spots = [
  { name: 's103_live_centre', x: -3, z: -30 },
  { name: 's103_live_thamel', x: -46, z: -110 },
  { name: 's103_live_stupa', x: 40, z: 40 },
];
for (const s of spots) {
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  await page.evaluate((s) => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    g.player.pos.set(s.x, 0, s.z);
    if (g.player.mesh) g.player.mesh.position.set(s.x, 0, s.z);
  }, s);
  // pump ~8 simulated seconds so peds/traffic converge on the new position.
  // NOOP the renderer during the pump — real SwiftShader renders make each
  // pumped frame ~1s (the first run wedged 12+ min on this).
  await page.evaluate(() => {
    const g = window.__game;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(480);
    g.renderer.render = real;
    // the RAF loop is frozen under the pump harness — the canvas still shows
    // the pre-boot clear colour unless we render the settled state explicitly
    g.renderer.render(g.scene, g.camera);
  });
  const census = await page.evaluate((s) => {
    const g = window.__game;
    const p = g.player.pos;
    let peds = 0, vehs = 0, cows = 0;
    const objPos = (o) => o.position || o.model?.position || o.mesh?.position || o.group?.position || o.pos;
    const near = (o, r) => { const q = objPos(o); return q && Math.hypot(q.x - p.x, q.z - p.z) < r; };
    if (g.peds) for (const o of g.peds.list || g.peds.peds || []) if (near(o, 60)) peds++;
    if (g.vehicles) for (const o of g.vehicles.list || g.vehicles.vehicles || []) if (near(o, 70)) vehs++;
    if (g.cows) for (const o of (g.cows.list || g.cows.cows || [])) if (near(o, 60)) cows++;
    return { peds, vehs, cows, at: `${p.x.toFixed(0)},${p.z.toFixed(0)}` };
  }, s);
  await page.screenshot({ path: `shots/${s.name}.png` });
  console.log(s.name, JSON.stringify(census), (errors[0] || '').slice(0, 120)); errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);

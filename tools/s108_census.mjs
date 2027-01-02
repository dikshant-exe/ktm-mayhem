// s108: census for the s104_thamel_v sweep pose (s107 known-left 2). The
// sweep's detached frame showed an EMPTY block there (no traffic/peds/signs)
// — either the pose sits over a genuinely thin block or it is the s100
// recycle-near-player artifact again. Re-use the s103 gameplay-census
// pattern: teleport the player to the pose's ground position, pump real sim
// frames, screenshot the GAME's own camera, and census entities in range.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4511;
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
// thamel_v pose ground position (R(4)+3.5, z -110 -> looking south to -175)
// plus the known-good corridor spot from s103 for comparison.
const spots = [
  { name: 's108_census_thamelv', x: -42.5, z: -110 },
  { name: 's108_census_thamelv_far', x: -42.5, z: -140 },
  { name: 's108_census_thamel_ref', x: -46, z: -110 },
];
import { mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });
for (const s of spots) {
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  await page.evaluate((s) => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    g.player.pos.set(s.x, 0, s.z);
    if (g.player.model) { g.player.model.position.set(s.x, 0, s.z); }
    if (g.player.mesh) g.player.mesh.position.set(s.x, 0, s.z);
  }, s);
  await page.evaluate(() => {
    const g = window.__game;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(480);
    g.renderer.render = real;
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

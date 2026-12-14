// Find vehicles with non-upright rotation (tipped/rolled cars)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(2500);
const out = await page.evaluate(() => {
  const g = window.__game;
  const bad = g.vehicles.vehicles
    .filter(v => Math.abs(v.mesh.rotation.x) > 0.05 || Math.abs(v.mesh.rotation.z) > 0.05)
    .map(v => ({ kind: v.kind, pos: [+v.pos.x.toFixed(1), +v.pos.z.toFixed(1)], mode: v.mode,
      rot: [+v.mesh.rotation.x.toFixed(2), +v.mesh.rotation.y.toFixed(2), +v.mesh.rotation.z.toFixed(2)],
      health: v.health }));
  // cows near the plaza too
  const cows = (g.cows?.cows || []).map(c => ({ pos: [+c.pos.x.toFixed(1), +c.pos.z.toFixed(1)],
    rot: [+c.mesh.rotation.x.toFixed(2), +c.mesh.rotation.y.toFixed(2), +c.mesh.rotation.z.toFixed(2)] }));
  return { bad, cows };
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);

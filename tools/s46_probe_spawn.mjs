// s46: what is blocking the spawn? List nearby colliders.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4187', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
await page.goto('http://localhost:4187/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(500);
const out = await page.evaluate(() => {
  const g = window.__game;
  const px = 23, pz = 44.5;
  const near = [];
  const scan = (arr, label, getPos, getExtra) => {
    if (!arr) return;
    for (const v of arr) {
      const p = getPos(v); if (!p) continue;
      const d = Math.hypot(p.x - px, p.z - pz);
      if (d < 12) near.push({ label, d: +d.toFixed(1), ...getExtra(v) });
    }
  };
  scan(g.vehicles && g.vehicles.vehicles, 'veh', v => v.pos || v.mesh && v.mesh.position, v => ({ kind: v.kind || v.type }));
  scan(g.peds && (g.peds.peds || g.peds.list), 'ped', p => p.pos || p.mesh && p.mesh.position, () => ({}));
  scan(g.cows && g.cows.cows, 'cow', c => c.pos || c.mesh && c.mesh.position, () => ({}));
  scan(g.stalls || g.market && g.market.stalls, 'stall', s => s.pos || s.mesh && s.mesh.position, () => ({}));
  near.sort((a, b) => a.d - b.d);
  const keys = Object.keys(g).filter(k => !['scene','camera','renderer'].includes(k)).slice(0, 40);
  return { near: near.slice(0, 25), keys, focus: (() => { const f = g.focus(); return { x: f.pos.x, z: f.pos.z, y: f.pos.y, r: f.radius !== undefined ? f.radius : null }; })() };
});
console.log(JSON.stringify(out, null, 1));
process.exit(0);

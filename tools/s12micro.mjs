// s12 probe 13: find tilted parked vehicles — dump rotation/pitch of all
// vehicles near the (0,-46) street, and count any with nonzero pitch/roll.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
});
await page.waitForTimeout(4000);
const out = await page.evaluate(() => {
  const g = window.__game;
  const T = window.THREE;
  const tilted = [];
  const up = new T.Vector3();
  for (const v of g.vehicles.vehicles) {
    up.set(0, 1, 0).applyQuaternion(v.mesh.quaternion);
    if (up.y < 0.985) {
      tilted.push({ kind: v.kind, mode: v.mode, upY: +up.y.toFixed(3),
        y: +v.mesh.position.y.toFixed(2),
        pos: { x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1) } });
    }
  }
  return { count: g.vehicles.vehicles.length, tiltedTotal: tilted.length, tilted: tilted.slice(0, 10) };
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);

// Probe parked scooter rotations — is one tipped over?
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
  const vs = window.__game.vehicles.vehicles;
  return vs.filter(v => v.kind === 'scooter').map(v => ({
    pos: [v.pos.x.toFixed(1), v.pos.z.toFixed(1)],
    mode: v.mode, heading: +v.heading.toFixed(2),
    rot: [+v.mesh.rotation.x.toFixed(2), +v.mesh.rotation.y.toFixed(2), +v.mesh.rotation.z.toFixed(2)],
    wrecked: v.wrecked,
  }));
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);

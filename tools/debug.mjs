import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4174', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
await page.goto('http://localhost:4174/', { waitUntil: 'load' });
page.on('console', (m) => { if (m.text().includes('DBGNaN')) console.log('DBG>>>', m.text().slice(0, 600)); });
await page.waitForTimeout(800);
await page.click('#startBtn');
await page.waitForTimeout(300);

// Teleport next to the start scooter and enter it
const r = await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find(v => v.kind === 'scooter');
  g.player.pos.set(v.pos.x + 1.5, 0, v.pos.z);
  window.__near = g.vehicles.nearest(g.player.pos, 3.2);
  return { px: g.player.pos.x, vx: v.pos.x, nearKind: window.__near.kind, dist: +window.__near.pos.distanceTo(g.player.pos).toFixed(2) };
});
console.log('teleported:', JSON.stringify(r));
await page.keyboard.press('KeyE');
await page.waitForTimeout(400);
const driving = await page.evaluate(() => ({ driving: window.__game.state.driving, kind: window.__game.state.vehicle?.kind }));
console.log('after E:', JSON.stringify(driving));
await page.evaluate(() => {
  window.__traces = [];
  const v = window.__game.state.vehicle;
  const g = window.__game;
  const trap = (obj, key) => {
    let val = obj[key];
    Object.defineProperty(obj, key, { get: () => val, set: (n) => { if (Number.isNaN(+n)) window.__traces.push(new Error(key + '=' + n).stack); val = +n; } });
  };
  for (const k of ['heading', 'speed', 'spinTimer', 'crashCd', 'grip', 'driftTime']) trap(v, k);
  trap(v.vel, 'x'); trap(v.vel, 'z');
  trap(v.pos, 'x'); trap(v.pos, 'z');
  trap(g, 'input');
});
await page.keyboard.down('KeyW');
await page.waitForTimeout(2500);
const speed = await page.evaluate(() => ({ speed: +window.__game.state.vehicle.speed.toFixed(1), pos: [+window.__game.state.vehicle.pos.x.toFixed(0), +window.__game.state.vehicle.pos.z.toFixed(0)] }));
console.log('driving:', JSON.stringify(speed));
const tr = await page.evaluate(() => window.__traces.slice(0, 1));
if (tr.length) console.log(tr[0].split('\n').slice(0, 5).join('\n'));
await page.keyboard.press('KeyE');
await page.waitForTimeout(300);
const out = await page.evaluate(() => ({ driving: window.__game.state.driving, px: +window.__game.player.pos.x.toFixed(1) }));
console.log('after exit E:', JSON.stringify(out));
await page.screenshot({ path: 'shots/drive.png' });
await browser.close();
server.kill();
process.exit(0);

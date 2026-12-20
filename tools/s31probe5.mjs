// plaza-avoid check: a roadblock computed dead-center in the temple square
// must be pushed past the plaza edge instead (s31 carry-forward)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4244', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto('http://localhost:4244/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const r = await page.evaluate(() => {
  const g = window.__game;
  window.__giveCar();
  const v = g.state.vehicle;
  const out = {};
  // case 1: approach line dead through the plaza (block would land at 0,25)
  g.player.pos.set(2, 0, -42);
  v.pos.copy(g.player.pos); v.pos.x += 2;
  v.heading = 0; v.vel.set(0, 0, 12);
  g.police._spawnRoadblock(g.player.pos, v);
  out.center = g.police.roadblock ? { x: g.police.roadblock.cx, z: g.police.roadblock.cz } : null;
  g.police._removeRoadblock();
  // case 2: approach far from the plaza — must NOT shift
  g.player.pos.set(2, 0, 100);
  v.pos.copy(g.player.pos); v.pos.x += 2;
  v.heading = 0; v.vel.set(0, 0, 12);
  g.police._spawnRoadblock(g.player.pos, v);
  out.far = g.police.roadblock ? { x: g.police.roadblock.cx, z: g.police.roadblock.cz } : null;
  g.police._removeRoadblock();
  // case 3: horizontal approach along z=46 road toward plaza x — would land (25-ish, 46)
  g.player.pos.set(-40, 0, 48);
  v.pos.copy(g.player.pos); v.pos.z -= 2;
  v.heading = Math.PI / 2; v.vel.set(12, 0, 0);
  g.police._spawnRoadblock(g.player.pos, v);
  out.horiz = g.police.roadblock ? { x: g.police.roadblock.cx, z: g.police.roadblock.cz, vertical: g.police.roadblock.vertical } : null;
  g.police._removeRoadblock();
  return out;
});
console.log(JSON.stringify(r));
await browser.close(); server.kill(); process.exit(0);

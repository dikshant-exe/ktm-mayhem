// s14d: does placeAt stick? Read player.pos at t0, +1s, +3s. Also print
// mode (on foot / in vehicle) and any respawn logic state.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);
const t0 = await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: -69, y: 0, z: -42 }, Math.PI);
  return { pos: g.player.pos.toArray().map(v => +v.toFixed(1)), mode: g.mode ?? g.player.mode, keys: Object.keys(g).filter(k => !k.scene?.length) };
});
console.log('t0', JSON.stringify(t0));
await page.waitForTimeout(1000);
console.log('t1', await page.evaluate(() => window.__game.player.pos.toArray().map(v => +v.toFixed(1))));
await page.waitForTimeout(2000);
console.log('t3', await page.evaluate(() => ({ pos: window.__game.player.pos.toArray().map(v => +v.toFixed(1)), cam: window.__game.camera.position.toArray().map(v => +v.toFixed(1)) })));
await browser.close(); server.kill(); process.exit(0);

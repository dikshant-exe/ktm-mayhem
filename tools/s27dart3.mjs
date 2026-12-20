import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4275', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4275/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.player.pos.set(0, 0, -100);
  const m = g.missions;
  m.pickupPos = { x: 0, z: -40 };
  m.pickup.position.set(0, 0, -40);
  m.state = 'toPickup';
  m.target = m.pickupPos;
  m.arrow.visible = true;
});
await page.waitForTimeout(3500);
console.log(JSON.stringify(await page.evaluate(() => {
  const g = window.__game;
  return {
    player: g.player.pos.toArray().map(n => +n.toFixed(1)),
    cam: g.camera.position.toArray().map(n => +n.toFixed(1)),
    arrow: g.missions.arrow.position.toArray().map(n => +n.toFixed(1)),
    arrowVisible: g.missions.arrow.visible,
    driving: g.state ? undefined : undefined,
    started: undefined,
  };
})));
await browser.close(); server.kill(); process.exit(0);

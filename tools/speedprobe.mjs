// Sample speed/pos/throttle while holding W to diagnose slow drive.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('pageerror: ' + e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1200);
console.log('jacked:', await page.evaluate(() => window.__giveCar()));
await page.evaluate(() => {
  const g = window.__game;
  g.state.vehicle.pos.set(0, 0, 92);
  g.state.vehicle.heading = 0;
  g.state.vehicle.vel.set(0, 0, 0);
  g.player.pos.set(0, 0, 92);
});
await page.keyboard.down('KeyW');
for (let i = 0; i < 10; i++) {
  await page.waitForTimeout(1000);
  const s = await page.evaluate(() => {
    const g = window.__game;
    const v = g.state.vehicle;
    return {
      driving: g.state.driving,
      speed: +(g.state.driving ? v.speed : 0).toFixed(1),
      throttle: g.input.forward ? 1 : 0,
      pos: [+v.pos.x.toFixed(1), +v.pos.z.toFixed(1)],
      kmh: Math.round(g.state.driving ? v.speed * 3.6 : 0),
    };
  });
  console.log(JSON.stringify(s));
}
await page.keyboard.up('KeyW');
await browser.close();
server.kill();
process.exit(0);

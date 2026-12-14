// Probe 17: hide cows vs vehicles to identify the orange object.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', '--port', '5173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 3500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.click('#startBtn', { force: true, timeout: 30000 }).catch(() => {});
await page.keyboard.press('KeyE');
await page.waitForTimeout(600);
await page.evaluate(() => {
  const g = window.__game;
  if (!g.state.driving || !g.state.vehicle) return;
  g.state.vehicle.pos.set(0, 0, 20);
  g.state.vehicle.heading = Math.PI;
  g.state.vehicle.vel.set(0, 0, 0);
  g.player.pos.set(0, 0, 20);
});
await page.waitForTimeout(800);
// A: hide cows
await page.evaluate(() => { window.__game.cows.group && window.__game.cows.group.traverse((o) => { o.visible = false; }); });
await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/which_nocows.png' });
await page.evaluate(() => { window.__game.cows.group && window.__game.cows.group.traverse((o) => { o.visible = true; }); });
// B: hide all non-player vehicle meshes
await page.evaluate(() => {
  const g = window.__game;
  for (const v of g.vehicles.vehicles) if (v !== g.state.vehicle) v.mesh.visible = false;
});
await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/which_novehicles.png' });
await browser.close();
server.kill();
process.exit(0);

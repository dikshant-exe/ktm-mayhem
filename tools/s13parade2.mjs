// Parade re-shoot: place the camera between convoy vehicles, ON the road line.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(300);
await page.evaluate(() => {
  const g = window.__game;
  g.swarm._spawn();
  const c = g.swarm.convoy;
  const mid = c[Math.floor(c.length / 2)];
  const h = mid.heading ?? 0;
  // 7m behind a mid-convoy tempo, same lane offset as the convoy (~1.6m)
  const px = mid.pos.x - Math.sin(h) * 7 - Math.cos(h) * 1.6;
  const pz = mid.pos.z - Math.cos(h) * 7 + Math.sin(h) * 1.6;
  g.player.placeAt({ x: px, y: 0, z: pz }, h);
});
await page.waitForTimeout(1200);
await page.screenshot({ path: 'shots/s13v_parade2.png' });
console.log('shot s13v_parade2');
await browser.close(); server.kill(); process.exit(0);

// Parade re-shoot 3: anchor on the convoy car nearest the city centre.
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
  let best = c[0], bd = 1e9;
  for (const v of c) { const d = v.pos.x * v.pos.x + v.pos.z * v.pos.z; if (d < bd) { bd = d; best = v; } }
  const h = best.heading ?? 0;
  // 12m behind the innermost car = toward the city centre, 1.6m lane offset
  const px = best.pos.x - Math.sin(h) * 12 - Math.cos(h) * 1.6;
  const pz = best.pos.z - Math.cos(h) * 12 + Math.sin(h) * 1.6;
  g.player.placeAt({ x: px, y: 0, z: pz }, h);
});
await page.waitForTimeout(1000);
await page.screenshot({ path: 'shots/s13v_parade3.png' });
console.log('shot s13v_parade3');
await browser.close(); server.kill(); process.exit(0);

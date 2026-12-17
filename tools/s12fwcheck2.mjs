// s12 verify 3b: poll until a burst is young, snap it + a 0.5s-later frame.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 150)));
await page.goto('http://localhost:4173/?time=0.97', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
  g.fireworks.startChaos(90);
});
let burst = null;
for (let i = 0; i < 40; i++) {
  await page.waitForTimeout(2000);
  burst = await page.evaluate(() => {
    const g = window.__game;
    const bs = g.fireworks.bursts ? g.fireworks.bursts.length : -1;
    const cam = g.camera.position;
    return { bs, camy: +cam.y.toFixed(1), burstLife: g.fireworks.burstLife || null,
      rockets: g.fireworks.rockets ? g.fireworks.rockets.length : -1 };
  });
  if (burst.bs > 0) break;
}
console.log('burst state:', JSON.stringify(burst));
await page.screenshot({ path: 'shots/s12fw3.png' });
await page.waitForTimeout(500);
await page.screenshot({ path: 'shots/s12fw4.png' });
console.log('done');
await browser.close(); server.kill(); process.exit(0);

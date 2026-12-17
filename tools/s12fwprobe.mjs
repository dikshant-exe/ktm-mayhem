// s12 probe 16: trace rockets/bursts lifecycle during chaos.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 120)));
await page.goto('http://localhost:4173/?time=0.97', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
  g.fireworks.startChaos(30);
});
for (let i = 0; i < 10; i++) {
  await page.waitForTimeout(2000);
  const st = await page.evaluate(() => {
    const g = window.__game;
    return {
      chaos: +g.fireworks.chaosTimer.toFixed(1),
      rockets: g.fireworks.rockets.length,
      bursts: g.fireworks.bursts.length,
      burstLife: g.fireworks.bursts.map(b => +b.life.toFixed(1)).slice(0, 5),
      rocketFuse: g.fireworks.rockets.map(r => +(r.fuse - r.life).toFixed(2)).slice(0, 5),
      score: g.state.score,
    };
  });
  console.log(i * 2 + 2 + 's', JSON.stringify(st));
}
await browser.close(); server.kill(); process.exit(0);

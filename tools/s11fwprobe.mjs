// Probe: where are the rockets/bursts relative to the camera at shot time?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));

await page.goto('http://localhost:4173/?time=0.97', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(300);
await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -92 }, 0);
  g.fireworks.startChaos(120);
});
for (let i = 0; i < 8; i++) {
  await page.waitForTimeout(2500);
  const s = await page.evaluate(() => {
    const g = window.__game;
    const c = g.camera;
    const rp = g.fireworks.rockets.map(r => r.pos.toArray().map(v => +v.toFixed(1)));
    const bp = g.fireworks.bursts.map(b => ({ pos: b.pos.toArray().map(v => +v.toFixed(1)), life: +b.life.toFixed(2), op: +b.mat.opacity.toFixed(2) }));
    const f = g.focus();
    return {
      player: f.pos.toArray().map(v => +v.toFixed(1)),
      cam: c.position.toArray().map(v => +v.toFixed(1)),
      rockets: rp, bursts: bp,
    };
  });
  console.log(i, JSON.stringify(s));
  await page.screenshot({ path: `shots/s11probe_${i}.png` });
}
await browser.close(); server.kill(); process.exit(0);

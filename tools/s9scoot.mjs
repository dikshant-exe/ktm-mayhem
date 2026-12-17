// s9: verify consolidated scooter (2-draw body) — close rear + street view,
// then per-frame draw census with the camera on a busy street.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

// Give the player a scooter parked on the road centre, camera behind it
await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: -46 }, 0);
});
await page.waitForTimeout(400);
await page.evaluate(() => { const g = window.__game; g.__giveCar && g.__giveCar(); });
await page.waitForTimeout(1800);
await page.screenshot({ path: 'shots/s9_scoot.png' });
console.log('shot s9_scoot');

const census = await page.evaluate(() => new Promise(res => {
  const g = window.__game;
  const r = g.renderer;
  r.info.autoReset = false;
  r.info.reset();
  g.post.composer.render();
  res({ calls: r.info.render.calls, tris: r.info.render.triangles });
}));
console.log('draws', JSON.stringify(census));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

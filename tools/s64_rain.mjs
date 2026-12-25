// s64: rain visual probe — pin monsoon rain, teleport the PLAYER (not just
// the camera) into the street so the rain box covers the view, let it run
// 2s unfrozen, then shoot street + drive views.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4431;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.state = 'rain';
  g.monsoon.timer = 99999;
  g.player.pos.set(0, 0, -8);
  if (g.player.vel) g.player.vel.set(0, 0, 0);
});
await page.waitForTimeout(7000); // let rain intensity ramp + drops fall
await page.evaluate(() => {
  const g = window.__game;
  g.camera.position.set(0, 1.7, -2);
  g.camera.lookAt(0, 2.2, -70);
  g.camera.fov = 62;
  g.camera.updateProjectionMatrix();
  g.camera.updateMatrixWorld(true);
});
await page.evaluate(() => { window.__game.monsoon.rain = 0.9; });
await page.waitForTimeout(600);
await page.screenshot({ path: 'shots/s64_rain_street.png' });
console.log('rain intensity', await page.evaluate(() => window.__game.monsoon.rain.toFixed(2)),
  'visible', await page.evaluate(() => window.__game.monsoon.lines.visible));
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

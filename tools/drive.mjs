// Drive test: start game, enter nearest vehicle, drive, screenshot, dump errors.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const prefix = process.argv[2] || 'drive';
const server = spawn('./node_modules/.bin/vite', ['preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(500);
const atIdx = process.argv.indexOf('--at');
if (atIdx > 0) {
  const [ax, az] = process.argv[atIdx + 1].split(',').map(Number);
  await page.evaluate(([x, z]) => {
    const g = window.__game;
    const v = g.vehicles.nearest(g.player.pos, 99999);
    if (v) {
      g.player.placeAt(new Float32Array([x, 0, z]) && { x, y: 0, z });
      v.parkAt({ x, y: 0, z }, 0);
    }
  }, [ax, az]);
}
const kind = await page.evaluate(() => window.__giveCar && window.__giveCar());
console.log('entered:', kind);
await page.keyboard.down('KeyW');
await page.waitForTimeout(3000);
await page.screenshot({ path: `shots/${prefix}_1.png` });
await page.waitForTimeout(2500);
await page.keyboard.up('KeyW');
await page.keyboard.down('KeyA');
await page.waitForTimeout(1200);
await page.keyboard.up('KeyA');
await page.screenshot({ path: `shots/${prefix}_2.png` });
const state = await page.evaluate(() => {
  const g = window.__game;
  const f = g.focus();
  return { driving: g.state.driving, kind: g.state.vehicle && g.state.vehicle.kind, speed: g.state.driving ? Math.round(g.state.vehicle.speed * 3.6) : 0, pos: { x: +f.pos.x.toFixed(1), z: +f.pos.z.toFixed(1) } };
});
console.log('STATE:', JSON.stringify(state));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);

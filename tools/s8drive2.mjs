// Chase-cam driving shot: enter a scooter via the test hook, then carry it
// down the open road (stall collisions wedge real throttle in the bazaar).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));

async function driveShot(name, url) {
  await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.click('#startBtn', { force: true, timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(600);
  const kind = await page.evaluate(() => {
    const g = window.__game;
    g.player.pos.set(1.5, 0, -30);
    g.player.heading = 0;
    const v = g.vehicles.vehicles.find((x) => x.kind === 'scooter' && x.mode === 'parked');
    v.pos.set(1.5, 0, -31.5);
    v.mesh.position.copy(v.pos);
    return window.__giveCar();
  });
  console.log(name, 'entered:', kind);
  // carry the scooter down the centreline at speed
  await page.evaluate(() => {
    const g = window.__game;
    g.__carry = setInterval(() => {
      const v = g.state.vehicle;
      if (!v) { clearInterval(g.__carry); return; }
      v.pos.z -= 2.2;
      v.speed = 13;
    }, 120);
  });
  await page.waitForTimeout(3200);
  await page.screenshot({ path: `shots/${name}.png` });
  await page.evaluate(() => clearInterval(window.__carry));
  console.log('shot', name);
}

await driveShot('s8drive_day', '?time=0.5');
await driveShot('s8drive_dusk', '?time=0.78');
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

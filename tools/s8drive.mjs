// Driving chase-cam shots of the new scooter (day + dusk).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));

async function driveShot(name, url, waitMs) {
  await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.click('#startBtn', { force: true, timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(800);
  // jack a moving AI scooter on the road (parked ones wedge against stalls)
  await page.evaluate(() => {
    const g = window.__game;
    const v = g.vehicles.vehicles.find((x) => x.kind === 'scooter' && x.mode === 'ai');
    v.pos.set(1.5, 0, -60);
    v.heading = 0;
    v.mesh.position.set(1.5, 0, -60);
    v.speed = 4;
    g.player.pos.set(1.5, 0, -62.2);
    g.player.heading = 0;
  });
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(400);
  // nudge onto the clear centreline if something is brushing the player
  await page.evaluate(() => {
    const g = window.__game;
    if (g.state.driving) {
      g.state.vehicle.pos.set(1.5, 0, -60);
      g.player.heading = 0;
    }
  });
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(600);
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  await page.keyboard.up('ArrowUp');
  console.log('shot', name);
}

await driveShot('s8drive_day', '?time=0.5', 3500);
await driveShot('s8drive_dusk', '?time=0.78', 3500);
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

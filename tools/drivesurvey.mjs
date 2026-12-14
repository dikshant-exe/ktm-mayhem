// Driving survey: jack the scooter, drive the street grid, snap canyon shots.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.click('#startBtn', { force: true, timeout: 30000 }).catch(() => {});
await page.waitForTimeout(1200);

// Enter the nearest vehicle, then drive east along the street
await page.keyboard.press('KeyE');
await page.waitForTimeout(800);
await page.keyboard.down('KeyW');
// weave: gentle steering to stay in lane
for (let i = 0; i < 6; i++) {
  await page.keyboard.down(i % 2 ? 'KeyA' : 'KeyD');
  await page.waitForTimeout(700);
  await page.keyboard.up(i % 2 ? 'KeyA' : 'KeyD');
  await page.waitForTimeout(1500);
  if (i === 1) await page.screenshot({ path: 'shots/drive_1.png' });
  if (i === 3) await page.screenshot({ path: 'shots/drive_2.png' });
}
await page.keyboard.up('KeyW');
await page.screenshot({ path: 'shots/drive_3.png' });
const st = await page.evaluate(() => {
  const g = window.__game;
  const f = g.focus();
  return { driving: g.state.driving, pos: { x: +f.pos.x.toFixed(0), z: +f.pos.z.toFixed(0) }, kmh: g.state.driving ? Math.round(g.state.vehicle.speed * 3.6) : 0 };
});
console.log('STATE:', JSON.stringify(st));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);

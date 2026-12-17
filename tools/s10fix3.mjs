// s10 fix verify round 3: shock ring pancake + tempo close-ups (4m behind).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function snap(name, url, body, waitMs = 1800) {
  await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  await page.evaluate(`(() => { const g = window.__game; ${body} })()`);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

await snap('s10fx3_boom8', '?time=0.5', `
  g.player.placeAt({ x: -12, y: 0, z: 1.5 }, -Math.PI / 2);
  const car = g.vehicles.vehicles.find(x => x.kind !== 'scooter' && x.mode !== 'parked') ||
              g.vehicles.vehicles.find(x => x.kind !== 'scooter');
  if (car) { car.pos.set(-20, 0, 1.5); car.mesh.position.copy(car.pos); g.explosions.explode(car.pos, 1); }
`, 700);
await snap('s10fx3_boom8_mid', '?time=0.5', `
  g.player.placeAt({ x: -12, y: 0, z: 1.5 }, -Math.PI / 2);
  const car = g.vehicles.vehicles.find(x => x.kind !== 'scooter' && x.mode !== 'parked') ||
              g.vehicles.vehicles.find(x => x.kind !== 'scooter');
  if (car) { car.pos.set(-20, 0, 1.5); car.mesh.position.copy(car.pos); g.explosions.explode(car.pos, 1); }
`, 1150);

await snap('s10fx3_tempo_close', '?time=0.5', `
  const v = g.vehicles.vehicles.find(x => x.kind === 'tempo');
  v.mode = 'parked'; v.parked = true;
  v.pos.set(1.5, 0, -100); v.heading = Math.PI;
  v.mesh.position.copy(v.pos); v.mesh.rotation.y = Math.PI;
  v.speed = 0;
  g.player.placeAt({ x: 1.5, y: 0, z: -96 }, Math.PI);
`, 2000);
await snap('s10fx3_tempo_34', '?time=0.5', `
  const v = g.vehicles.vehicles.find(x => x.kind === 'tempo');
  v.mode = 'parked'; v.parked = true;
  v.pos.set(1.5, 0, -100); v.heading = Math.PI;
  v.mesh.position.copy(v.pos); v.mesh.rotation.y = Math.PI;
  v.speed = 0;
  g.player.placeAt({ x: -2.5, y: 0, z: -96.5 }, Math.PI * 0.78);
`, 2000);

console.log('ERRORS:', errors.length ? errors : 'none');
await browser.close(); server.kill(); process.exit(0);

// s10 fix verification: explosion wash (A: before-range 8m), tempo rear,
// race gate head-on + glancing. One server run, several snaps.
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
  const info = await page.evaluate(`(() => {
    const g = window.__game;
    ${body}
    return 'ok';
  })()`);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name, info);
}

// 1. Explosion from 8m — the s10_boom distance. Fireball should read orange
//    and keep street detail visible, no pale wash.
await snap('s10fx_boom8', '?time=0.5', `
  g.player.placeAt({ x: -12, y: 0, z: 1.5 }, Math.PI / 2);
  const car = g.vehicles.vehicles.find(x => x.kind !== 'scooter' && x.mode !== 'parked') ||
              g.vehicles.vehicles.find(x => x.kind !== 'scooter');
  if (car) { car.pos.set(-20, 0, 1.5); car.mesh.position.copy(car.pos); g.explosions.explode(car.pos, 1); }
`, 700);
await snap('s10fx_boom8_late', '?time=0.5', `
  g.player.placeAt({ x: -12, y: 0, z: 1.5 }, Math.PI / 2);
  const car = g.vehicles.vehicles.find(x => x.kind !== 'scooter' && x.mode !== 'parked') ||
              g.vehicles.vehicles.find(x => x.kind !== 'scooter');
  if (car) { car.pos.set(-20, 0, 1.5); car.mesh.position.copy(car.pos); g.explosions.explode(car.pos, 1); }
`, 1600);

// 2. Tempo rear: pinned straight behind, chase-height.
await snap('s10fx_tempo_rear', '?time=0.5', `
  const v = g.vehicles.vehicles.find(x => x.kind === 'tempo');
  v.mode = 'traffic'; v.parked = false;
  v.pos.set(1.5, 0, -40); v.heading = Math.PI;
  v.mesh.position.copy(v.pos); v.mesh.rotation.y = Math.PI;
  v.speed = 0;
  g.player.placeAt({ x: 1.5, y: 0, z: -34 }, Math.PI);
`, 2000);

// 3. Race gate head-on from approach distance.
await snap('s10fx_gate_front', '?time=0.5', `
  const p = g.races.ring.position;
  g.player.placeAt({ x: p.x, y: 0, z: p.z + 12 }, 0);
`, 2000);
// 4. Race gate glancing (the old coin angle).
await snap('s10fx_gate_glance', '?time=0.5', `
  const p = g.races.ring.position;
  g.player.placeAt({ x: p.x + 10, y: 0, z: p.z + 10 }, Math.PI * 0.75);
`, 2000);

console.log('ERRORS:', errors.length ? errors : 'none');
await browser.close(); server.kill(); process.exit(0);

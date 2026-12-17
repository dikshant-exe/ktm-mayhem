// s10 zoom probes: (a) close-up of each traffic car kind from behind to judge
// the "bathtub" sedan; (b) the blue slab rear seen in s10_dawn; (c) rain-night
// road with loadshedding pinned off to identify the hard black band.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

async function snap(name, url, body, waitMs = 2200) {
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

// (a) Teleport right behind a traffic sedan to judge the rear 3/4 read.
await snap('s10z_sedan_rear', '?time=0.5', `
  const v = g.vehicles.vehicles.find(x => x.kind === 'car' && x.mode !== 'parked' && !x.wrecked);
  if (v) {
    g.player.placeAt({ x: v.pos.x - 5.5, y: 0, z: v.pos.z - 5.5 }, 0);
    v.pos.set(g.player.pos.x + 4.5, 0, g.player.pos.z + 4.5);
    v.mesh.position.copy(v.pos);
    v.heading = Math.PI * 0.75; v.mesh.rotation.y = v.heading;
  }`);

// (b) The blue slab: park a micro and look at its rear straight on.
await snap('s10z_micro_rear', '?time=0.5', `
  const v = g.vehicles.vehicles.find(x => x.kind === 'micro');
  if (v) {
    v.pos.set(1.5, 0, -25); v.heading = Math.PI; v.mesh.position.copy(v.pos); v.mesh.rotation.y = Math.PI;
    v.speed = 0;
    g.player.placeAt({ x: 1.5, y: 0, z: -20 }, Math.PI);
  }`);

// (c) tempo rear straight on
await snap('s10z_tempo_rear', '?time=0.5', `
  const v = g.vehicles.vehicles.find(x => x.kind === 'tempo');
  if (v) {
    v.pos.set(1.5, 0, -25); v.heading = Math.PI; v.mesh.position.copy(v.pos); v.mesh.rotation.y = Math.PI;
    v.speed = 0;
    g.player.placeAt({ x: 1.5, y: 0, z: -20 }, Math.PI);
  }`);

// (d) rain night road: same view as s10_rain_night but wait for a lamp and
//     check the near-road black band with loadshedding forced off.
await snap('s10z_rainroad', '?time=0.97&rain=1', `
  g.player.placeAt({ x: 1.5, y: 0, z: -23 }, 0);
  g.dayNight.powerOn = true;
  g.dayNight.powerTimer = 99999;
`);

console.log('done');
await browser.close(); server.kill(); process.exit(0);

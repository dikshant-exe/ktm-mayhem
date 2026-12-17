// s12 probe 4: wreck husk — char it, dump material colors, shoot the husk.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 200)));

await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(400);
await page.evaluate(() => {
  const g = window.__game;
  window.__giveCar();
  const me = g.state.vehicle;
  me.pos.set(0, 0, -60); me.heading = 0;
  const other = g.vehicles.vehicles.find(o => o !== me);
  window.__victim = other;
  other.takeDamage(999);
});
await page.waitForTimeout(2500);
const dump = await page.evaluate(() => {
  const v = window.__victim;
  const mats = {};
  let n = 0;
  v.mesh.traverse(o => {
    if (!o.isMesh) return;
    n++;
    const m = o.material;
    const key = m.uuid.slice(0, 8);
    mats[key] = mats[key] || { type: m.type, color: m.color ? '#' + m.color.getHexString() : null, count: 0 };
    mats[key].count++;
  });
  return { wrecked: v.wrecked, pos: [+v.pos.x.toFixed(1), +v.pos.z.toFixed(1)], meshes: n, mats };
});
console.log(JSON.stringify(dump, null, 1));
// camera near the husk: derive pose from the victim itself
await page.evaluate(() => {
  const g = window.__game;
  const v = window.__victim;
  g.player.placeAt({ x: v.pos.x + 7, y: 0, z: v.pos.z + 2 }, Math.PI / 2);
});
await page.waitForTimeout(900);
await page.screenshot({ path: 'shots/s12wreckclose.png' });
console.log('shot s12wreckclose');
await browser.close(); server.kill(); process.exit(0);

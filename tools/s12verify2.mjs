// s12 verify 2: (1) dump trim material colors at noon vs night, find one strip
// and photograph it at noon from a fixed on-foot pose; (2) skyshot-style
// out-of-town mountain ring at noon.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));

async function load(q) {
  await page.goto(`http://localhost:4173/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(400);
}

// find a trim strip mesh near a road centre, then pose the on-foot player 12m away
await load('/?time=0.5');
const strip = await page.evaluate(() => {
  const g = window.__game;
  const mats = g.city.neonTrimMats.map(m => ({ base: m.userData.base, now: '#' + m.color.getHexString() }));
  const roads = [];
  for (let r = -138; r <= 138; r += 46) roads.push(r);
  let best = null;
  g.scene.traverse(o => {
    if (!o.isMesh) return;
    if (!g.city.neonTrimMats.includes(o.material)) return;
    const p = o.getWorldPosition(o.position);
    // want a strip whose facade faces a road centre line: x on a road, z offset small
    const dRoad = Math.min(...roads.map(r => Math.abs(p.x - r)));
    if (dRoad > 3.5) return;
    const score = Math.abs(p.z) < 150 ? Math.abs(p.x) + Math.abs(p.z) : 1e9;
    if (!best || score < best.score) best = { score, x: p.x, z: p.z, y: p.y };
  });
  return { mats, best };
});
console.log('TRIM MATS at noon:', JSON.stringify(strip.mats));
console.log('STRIP at:', JSON.stringify(strip.best));
if (strip.best) {
  const b = strip.best;
  await page.evaluate((b) => {
    const g = window.__game;
    const rx = Math.round(b.x / 46) * 46; // the road the strip faces
    const px = rx === b.x ? b.x - 12 : b.x; // stand on the road, 12m from the strip
    g.player.placeAt({ x: rx, y: 0, z: b.z }, Math.PI / 2 * Math.sign(b.x - rx || 1));
  }, b);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'shots/s12v2_strip_day.png' });
  console.log('shot strip_day');
}

// night dial state
await load('/?time=0.97');
const matsNight = await page.evaluate(() => window.__game.city.neonTrimMats.map(m => '#' + m.color.getHexString()));
console.log('TRIM MATS at night:', JSON.stringify(matsNight));

// mountains at noon, out of town
await load('/?time=0.5');
await page.evaluate(() => {
  const g = window.__game;
  window.__giveCar();
  const me = g.state.vehicle;
  me.pos.set(0, 0, 170); me.heading = 0; me.vel.set(0, 0, 0);
  me.mesh.position.copy(me.pos);
});
await page.keyboard.down('KeyW');
await page.waitForTimeout(4000);
await page.keyboard.up('KeyW');
await page.waitForTimeout(600);
await page.screenshot({ path: 'shots/s12v2_mountains.png' });
console.log('shot mountains');

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

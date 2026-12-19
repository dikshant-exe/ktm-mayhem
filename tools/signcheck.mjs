// Shoot each drive-in shop front + a Thamel signboard wall, checking sign
// text orientation (s21: BHIM AUTO WORKS read mirrored from the street).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto('http://localhost:4173/?time=10.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(3000);
const spots = await page.evaluate(() => window.__game.shops.shops.map(s => ({
  name: s.def ? s.def.name : s.name, x: +s.pos.x.toFixed(1), z: +s.pos.z.toFixed(1), world: s.world ? [+s.world.x.toFixed(1), +s.world.z.toFixed(1)] : null,
})));
console.log('shops:', JSON.stringify(spots));
for (let i = 0; i < spots.length; i++) {
  const s = spots[i];
  const w = s.world || [s.x, s.z];
  await page.evaluate(([sx, sz, idx]) => {
    const g = window.__game;
    // stand across the road from the shop, looking at it
    g.player.placeAt({ x: sx + (idx === 99 ? 0 : 0), y: 0, z: sz + 14 }, 0);
    g.dayNight.time = 10.5;
    const f = g.focus();
    const fwd = new THREE.Vector3(Math.sin(f.heading ?? 0), 0, Math.cos(f.heading ?? 0));
    g.camera.position.copy(f.pos.clone().addScaledVector(fwd, -9).add(new THREE.Vector3(0, 4.5, 0)));
    g.camera.lookAt(sx, 3, sz);
  }, [w[0], w[1], i]);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `shots/sign_shop${i}.png` });
}
await browser.close(); server.kill(); process.exit(0);

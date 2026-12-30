// s92c: street-level view of each shop from its bay approach — does the
// frontage (open bay, fascia sign, mechanic) read from the road?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
for (let i = 0; i < 150; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  window.__pumpHidden = (n) => {
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(n);
    g.renderer.render = real;
  };
});
await page.evaluate(() => window.__pumpHidden(30));

const spots = await page.evaluate(() => (window.__game.shops?.shops || []).map(s => ({
  x: +s.world.x.toFixed(1), z: +s.world.z.toFixed(1), kind: s.def.kind,
})));
console.log('BAY WORLDS:', JSON.stringify(spots));

for (let i = 0; i < spots.length; i++) {
  await page.evaluate(([sp, idx]) => {
    const g = window.__game;
    g.dayNight.time = 10.5 / 24;
    g.monsoon.timer = 99999; g.monsoon.rain = 0;
    window.__setPaused(false);
    window.__pumpHidden(8);
    window.__setPaused(true);
    // camera 13 m back along the bay axis at head height, looking at the bay
    // (bay axis points from shop body out the front; back off opposite it).
    // Bay axis unknown here — recompute from the shop group rotation.
    const shop = g.shops.shops[idx];
    const ry = shop ? 0 : 0;
    window.__pump(2);
  }, [spots[i], i]);
  // simpler: evaluate with game objects directly
  await page.evaluate(([sp, idx]) => {
    const g = window.__game;
    const shop = g.shops.shops[idx];
    const wp = shop.world;
    const pos = shop.pos;
    const dir = wp.clone().sub(pos).setY(0).normalize();
    const cam = wp.clone().addScaledVector(dir, 8.5); cam.y = 2.6;
    g.camera.position.copy(cam);
    g.camera.lookAt(wp.x, 1.6, wp.z);
    window.__pump(2);
  }, [spots[i], i]);
  try {
    await page.screenshot({ path: `shots/s92c_shop${i}_${spots[i].kind}.png`, timeout: 45000 });
    console.log('shot', i, spots[i].kind);
  } catch (e) { errors.push(i + ': ' + e.message.split('\n')[0]); }
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

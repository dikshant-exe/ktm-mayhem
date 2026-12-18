// s18: traffic close-up — camera at curb height watching the east road,
// snap whenever a vehicle is within 6m, to judge glass/paint in-game.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4195', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('http://localhost:4195/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(700);
let n = 0;
for (let t = 0; t < 60 && n < 3; t++) {
  await page.waitForTimeout(700);
  const near = await page.evaluate(() => {
    const g = window.__game;
    let best = null;
    for (const v of g.vehicles.vehicles) {
      const d = Math.hypot(v.pos.x - 52, v.pos.z - 30);
      if (d < 14 && (!best || d < best.d)) best = { d, x: v.pos.x, z: v.pos.z, h: v.heading, kind: v.kind };
    }
    return best;
  });
  if (!near) {
    if (t % 8 === 0) {
      const md = await page.evaluate(() => Math.min(...window.__game.vehicles.vehicles.map(v => Math.hypot(v.pos.x - 52, v.pos.z - 30))).toFixed(1));
      console.log('t', t, 'no traffic, minDist', md);
    }
    continue;
  }
  if (!near) continue;
  await page.evaluate(([x, z, h]) => {
    const g = window.__game;
    window.__raf && (window.requestAnimationFrame = window.__raf);
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.3, 4000);
    cam.position.set(x + Math.sin(h + 2.2) * 7, 2.0, z + Math.cos(h + 2.2) * 7);
    cam.lookAt(x, 1.0, z);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [near.x, near.z, near.h]);
  await page.waitForTimeout(100);
  await page.screenshot({ path: `shots/s18tr_${n}.png` });
  console.log('shot', n, JSON.stringify(near));
  n++;
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

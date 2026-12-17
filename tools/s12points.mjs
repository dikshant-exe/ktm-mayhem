// s12 probe 12: do Points render at all here? Spawn test Points in front of
// the camera: additive+map / normal+map / plain color, then screenshot.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  const T = window.THREE;
  g.dayNight.cycle = 1e9;
  window.__giveCar();
  // place camera looking down the road from the car
  g.state.vehicle.pos.set(0, 0, -60);
  g.state.vehicle.heading = 0;
  const mk = (x, y, blending, useMap, size, color) => {
    const n = 12;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = x + (Math.random() - 0.5) * 1.5;
      pos[i * 3 + 1] = y + Math.random() * 1.5;
      pos[i * 3 + 2] = z0 + (Math.random() - 0.5) * 1.5;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    const opts = { size, transparent: true, depthWrite: false, blending, opacity: 1 };
    if (useMap) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const ctx = c.getContext('2d');
      const gr = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      gr.addColorStop(0, 'rgba(255,255,235,1)');
      gr.addColorStop(0.4, 'rgba(255,170,60,0.9)');
      gr.addColorStop(1, 'rgba(200,60,20,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, 64, 64);
      opts.map = new T.CanvasTexture(c);
    } else opts.color = color;
    const pts = new T.Points(geo, new T.PointsMaterial(opts));
    pts.frustumCulled = false;
    g.scene.add(pts);
  };
  const z0 = -48;
  mk(-3, 0.8, T.AdditiveBlending, true, 2.0);
  mk(0, 0.8, T.NormalBlending, true, 2.0);
  mk(3, 0.8, T.AdditiveBlending, false, 2.0, 0xff5500);
});
await page.waitForTimeout(4000); // camera settled
await page.screenshot({ path: 'shots/s12pts.png' });
console.log('shot taken');
await browser.close(); server.kill(); process.exit(0);

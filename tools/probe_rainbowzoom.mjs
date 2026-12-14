// Close-up rainbow-colormap shots of individual car models so each swatch
// cell's semantic role (paint / windows / trim / hub / lights) can be read
// directly. rgb(R=cx*17, G=cy*17, B=128) per cell.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', '--port', '5173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 3500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => {
  const seen = new Set();
  for (const name of window.__game.assets.carNames()) {
    window.__game.assets.cars[name].traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m.map || seen.has(m.map.uuid)) continue;
        seen.add(m.map.uuid);
        const c = document.createElement('canvas');
        c.width = 512; c.height = 512;
        const ctx = c.getContext('2d');
        for (let cy = 0; cy < 16; cy++) for (let cx = 0; cx < 16; cx++) {
          ctx.fillStyle = `rgb(${Math.round(cx * 255 / 15)},${Math.round(cy * 255 / 15)},128)`;
          ctx.fillRect(cx * 32, cy * 32, 32, 32);
        }
        m.map.image = c;
        m.map.needsUpdate = true;
      }
    });
  }
});
await page.click('#startBtn', { force: true, timeout: 30000 }).catch(() => {});
await page.waitForTimeout(2500);
// teleport the camera next to specific parked vehicles and shoot
const models = await page.evaluate(() => {
  // find parked vehicles by model name is not exposed; instead list meshes
  return window.__game.vehicles.vehicles.map((v) => v.kind || v.type || '?').join(',');
});
console.log('kinds:', models);
// move player near a parked row and use the debug camera: park view via free cam
await page.evaluate(async () => {
  const g = window.__game;
  // put every parked vehicle in a line in front of the plaza camera
  const parked = g.vehicles.vehicles.filter((v) => v.mode === 'parked').slice(0, 6);
  let z = 30;
  for (const v of parked) { v.pos.set(6, v.pos.y, z); z += 7; }
  g.player.pos.set(0, 0, 40);
});
await page.waitForTimeout(1200);
await page.screenshot({ path: 'shots/rainbow_zoom1.png' });
await browser.close();
server.kill();
process.exit(0);

// Rainbow-colormap probe: repaint every 32px swatch cell with a unique hue so
// a screenshot tells us exactly which cells are paint / windows / trim / hub
// for every car model. Renders one car of each kind + micro + tempo.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', '--port', '5173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 3500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => {
  const THREE = window.__game.constructor ? null : null; // unused
});
// inject rainbow colormap into every car material's texture
const painted = await page.evaluate(() => {
  const seen = new Set();
  let n = 0;
  for (const name of window.__game.assets.carNames()) {
    window.__game.assets.cars[name].traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        const maps = [m.map, m.roughnessMap, m.metalnessMap, m.normalMap];
        for (const t of maps) {
          if (!t || seen.has(t.uuid)) continue;
          seen.add(t.uuid);
          const c = document.createElement('canvas');
          c.width = 512; c.height = 512;
          const ctx = c.getContext('2d');
          for (let cy = 0; cy < 16; cy++) for (let cx = 0; cx < 16; cx++) {
            const hue = Math.round(cx * 255 / 15);
            const lig = Math.round(cy * 255 / 15);
            ctx.fillStyle = `rgb(${hue},${lig},128)`;
            ctx.fillRect(cx * 32, cy * 32, 32, 32);
          }
          t.image = c;
          t.needsUpdate = true;
          n++;
        }
      }
    });
  }
  return n;
});
console.log('textures repainted:', painted);
await page.click('#startBtn', { force: true, timeout: 30000 }).catch(() => {});
await page.waitForTimeout(2500);
await page.screenshot({ path: 'shots/rainbow_cars.png' });
await browser.close();
server.kill();
process.exit(0);

// Probe the giant white pool seen at night near (1.5,-92): dump nearby lights.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?time=0.82', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(300);
await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 1.5, y: 0, z: -92 }, 0);
});
await page.waitForTimeout(2000);
const dump = await page.evaluate(() => {
  const g = window.__game;
  const out = { lights: [], night: g.dayNight.nightFactor, nf: null };
  g.scene.traverse((o) => {
    if (o.isLight || (o.isMesh && o.material && o.material.transparent && o.material.opacity > 0.2)) {
      const p = o.getWorldPosition ? o.getWorldPosition(new (o.position.constructor)()) : o.position;
      const d = Math.hypot(p.x - 1.5, p.z - -92);
      if (d < 30) {
        out.lights.push({
          kind: o.isLight ? o.type : (o.geometry?.type || 'mesh') + ':' + (o.material.map ? 'tex' : o.material.color?.getHexString()),
          d: +d.toFixed(1),
          x: +p.x.toFixed(1), y: +p.y.toFixed(1), z: +p.z.toFixed(1),
          intensity: o.isLight ? o.intensity : o.material.opacity,
          dist: o.isLight ? o.distance : null, angle: o.isLight ? o.angle : null,
          name: o.name || '',
        });
      }
    }
  });
  out.lights.sort((a, b) => a.d - b.d);
  return out;
});
console.log(JSON.stringify(dump, null, 1));
await page.screenshot({ path: 'shots/s8_nightprobe.png' });
await browser.close(); server.kill(); process.exit(0);

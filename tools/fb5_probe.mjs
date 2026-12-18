// Light probe: report hemi/sun intensity at the shot moment; then A/B
// sun-off on the pm pose to see if slab brightness is sun-driven.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(2200);
const lights = await page.evaluate(() => {
  const g = window.__game;
  const out = {};
  g.scene.traverse((o) => {
    if (o.isDirectionalLight) out[o.name || (o === g.dayNight?.sun ? 'sun' : 'dir')] = { i: +o.intensity.toFixed(2), pos: o.position.toArray().map(v => Math.round(v)) };
    if (o.isHemisphereLight) out.hemi = { i: +o.intensity.toFixed(2) };
  });
  out.time = +g.dayNight.time.toFixed(3);
  out.daylightLabel = g.dayNight.label;
  return out;
});
console.log(JSON.stringify(lights, null, 1));
await browser.close(); server.kill(); process.exit(0);

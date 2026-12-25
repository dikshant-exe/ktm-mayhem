// s65b: close A/B on the race START ring (0,0,-30) dry vs rain.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4424;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q, rain) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  await page.evaluate((rain) => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = rain;
    if (g.dayNight) g.dayNight.time = 0.5;
  }, rain);
  await page.waitForTimeout(700);
}
async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s65b_${name}.png` });
  console.log('shot', name, errors.length ? ('ERR ' + errors[errors.length - 1]) : '');
}

await load('?time=0.5', 0);
await snap('ring_dry', [3.5, 1.6, -22], [0, 0.5, -30], 50);
await load('?time=0.5', 0.9);
await snap('ring_rain', [3.5, 1.6, -22], [0, 0.5, -30], 50);
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

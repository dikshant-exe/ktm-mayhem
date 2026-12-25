// s65: race start ring + mission pickup marker under rain gloom — the rings
// used to read as luminous props on the dark wet road (markers dim by
// nightFactor only). Dry A/B reference first, then rain.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4423;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0;
    if (g.dayNight) g.dayNight.time = 0.5;
  });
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
  await page.screenshot({ path: `shots/s65_${name}.png` });
  console.log('shot', name, errors.length ? ('ERR ' + errors[errors.length - 1]) : '');
}

// race START ring at (0,0,-30): shoot down the street at it
await load('?time=0.5');
await snap('ring_dry', [0, 1.7, -8], [0, 0.6, -30], 58);

// rain: pin rain and let one update tick run so the gloom dial applies
await load('?time=0.5');
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.rain = 0.9;
  g.scene.background.lerp(new (g.scene.background.constructor)(0x9aa4ac), 1);
});
await page.waitForTimeout(600); // let main loop dial marker colors with rainFactor
await snap('ring_rain', [0, 1.7, -8], [0, 0.6, -30], 58);
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

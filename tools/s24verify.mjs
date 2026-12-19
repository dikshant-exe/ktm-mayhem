// s24 verify: dawn fix, cloud-haze fusion (monsoon coverage), chai back/side
// dressing, dusk regression.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4228', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
mkdirShot();
function mkdirShot() {}

async function load(q) {
  await page.goto(`http://localhost:4228/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(900);
}
async function snap(name, from, to) {
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s24v_${name}.png` });
  console.log('shot', name);
}

// DAWN: the defect pose
await load('?time=0.27');
await snap('dawn_street', [0, 1.8, -60], [0, 2.2, 60]);
await snap('dawn_ridge', [46, 1.8, -46], [700, 140, 700]);
const dawnState = await page.evaluate(() => {
  const dn = window.__game.dayNight;
  return { night: +dn.nightFactor.toFixed(2), eff: +dn.effNight.toFixed(2), sun: +dn.sunHeight.toFixed(2) };
});
console.log('dawn state', JSON.stringify(dawnState));

// DUSK regression (0.72 = s16's verified evening)
await load('?time=0.72');
await snap('dusk_street', [0, 1.8, -60], [0, 2.2, 60]);
await snap('dusk_ridge', [46, 1.8, -46], [-700, 120, -700]);

// NIGHT regression (street lamps etc. stay on _night)
await load('?time=0.05');
await snap('night_street', [0, 1.8, -60], [0, 2.2, 60]);

// MONSOON COVERAGE: the meringue pose, now at uCloudAmt 1.5
await load('?time=0.5&rain=1');
await snap('rain_ridge', [46, 1.8, -46], [700, 140, 700]);
await snap('rain_street', [0, 1.8, -60], [0, 2.2, 60]);

// CHAI pasal back (NW) + blind side (W). Stall at plazaCentre+(-14,14).
await load('?time=0.5');
await snap('chai_back', [1, 1.7, 45], [9, 1.2, 37]);
await snap('chai_side', [-3, 1.7, 37], [9, 1.3, 37]);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

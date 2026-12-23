// s49 verify batch: (a) calibrated top-down plaza render to measure brick
// scale, (b) market row retake from a safe road-centre vantage, (c) chase +
// explosion using __giveCar (enterVehicle probe failed in s49 batch),
// (d) night pagoda closeup (black-blob verdict evidence).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4315;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 90000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(700);
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });
async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(100);
  await page.screenshot({ path: `shots/s49_${name}.png` });
  console.log('shot', name);
}

// (a) calibration: 20m straight down at plaza brick between stupa and edge
await load('?time=0.5');
await freeze();
await snap('cal_plaza_top', [0, 20, 0], [0, 0, 0.001], 55);       // hits plaza? plaza at centre block — adjust after probe
await snap('cal_plaza_top2', [-55, 20, -55], [-55, 0, -54.99], 55); // plaza brick zone
await thaw();

// (b) market row from road centre (roads at multiples of 46)
await load('?time=0.5');
await freeze();
await snap('market_row2', [4, 1.7, -40], [-46, 1.2, -40], 60);
await snap('stupa_mid', [-46, 1.7, -40], [-69, 6, -69], 58);
await thaw();

// (c) chase with __giveCar
await load('?time=0.5');
await page.evaluate(() => {
  window.__giveCar();
  const g = window.__game;
  g.police.wanted = 3; g.police.lastCrime = 0;
});
await page.waitForTimeout(3000);
await freeze();
await page.screenshot({ path: 'shots/s49_chase2.png' });
await thaw();
console.log('shot chase2');
const dbg = await page.evaluate(() => {
  const g = window.__game;
  return { stars: g.police.stars, wanted: +g.police.wanted.toFixed(2), cruisers: (g.police.cruisers || []).length, inCar: !!g.player.vehicle };
});
console.log('chase dbg', JSON.stringify(dbg));

// (d) explosion with __giveCar
await load('?time=0.5');
await page.evaluate(() => { window.__giveCar(); });
await page.evaluate(() => {
  const g = window.__game;
  const fwd = new g.THREE.Vector3(0, 0, -1).applyQuaternion(g.camera.quaternion);
  const p = g.camera.position.clone().add(fwd.multiplyScalar(14)).setY(1);
  g.explosions.explode(p, 1);
});
await page.waitForTimeout(300);
await freeze();
await page.screenshot({ path: 'shots/s49_explosion2.png' });
await thaw();
console.log('shot explosion2');

// (e) night pagoda closeup
await load('?time=0.93');
await freeze();
await snap('pagoda_night2', [-46, 1.7, -40], [-69, 5, -69], 55);
await thaw();

console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();

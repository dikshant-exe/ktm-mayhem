// s14 verification: rebuilt west pagoda (street + aerial + 3/4 view),
// chai tin roof, mission pickup ring at noon.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function snap(name, url, place, waitMs = 2200) {
  await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  await page.evaluate(place);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

// pagoda head-on from the z=-46 road (door faces +z = toward this road)
await snap('s14v_pagoda_front', '/', () => {
  window.__game.player.placeAt({ x: -69, y: 0, z: -42 }, Math.PI);
});
// pagoda 3/4 from the x=-92 road corner
await snap('s14v_pagoda_34', '/', () => {
  window.__game.player.placeAt({ x: -87, y: 0, z: -55 }, 0.7);
});
// frozen aerial of the west square
await snap('s14v_pagoda_aerial', '/', () => {
  const g = window.__game;
  window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.5, 4000);
  cam.position.set(-69, 95, -68.99);
  cam.lookAt(-69, 0, -69);
  cam.updateMatrixWorld(true);
  g.renderer.render(g.scene, cam);
  window.requestAnimationFrame = window.__raf;
}, 600);
// chai roof after the tin fix
await snap('s14v_chai', '/', () => {
  window.__game.player.placeAt({ x: 4, y: 0, z: 34 }, Math.PI / 2.2);
}, 1800);
// mission pickup ring at noon (was candy gold)
await snap('s14v_ring', '/', () => {
  window.__game.player.placeAt({ x: 2, y: 0, z: 33 }, Math.PI / 2.4);
}, 1800);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

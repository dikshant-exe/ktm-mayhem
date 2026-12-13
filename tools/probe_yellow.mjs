import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4182', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4182/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(400);
await page.evaluate(() => window.__giveCar());
await page.waitForTimeout(300);
await page.evaluate(() => window.__game.player.placeAt({ x: 25.5, y: 0, z: 41.1 }, Math.PI));
await page.waitForTimeout(2500);
const out = await page.evaluate(() => {
  const g = window.__game;
  const cam = g.camera;
  const e = cam.matrixWorldInverse.elements;
  const pr = cam.projectionMatrix.elements;
  const project = (x, y, z) => {
    const ex = e[0] * x + e[4] * y + e[8] * z + e[12];
    const ey = e[1] * x + e[5] * y + e[9] * z + e[13];
    const ez = e[2] * x + e[6] * y + e[10] * z + e[14];
    const cx = pr[0] * ex + pr[8] * ez;
    const cy = pr[5] * ey + pr[9] * ez;
    const cw = pr[3] * ex + pr[7] * ey + pr[11] * ez;
    return { x: +(cx / cw).toFixed(2), y: +(cy / cw).toFixed(2) };
  };
  const found = [];
  g.scene.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (!mats.some(m => m.color && m.color.getHex() === 0xffd94d)) return;
    o.updateMatrixWorld(true);
    const t = o.matrixWorld.elements;
    found.push({
      name: o.name || o.geometry.type,
      pos: { x: +t[12].toFixed(1), y: +t[13].toFixed(1), z: +t[14].toFixed(1) },
      ndc: project(t[12], t[13], t[14]),
      visible: o.visible,
    });
  });
  return { camPos: cam.position.toArray().map(v => +v.toFixed(1)), found: found.filter(f => f.ndc.x > -1.2 && f.ndc.x < 1.2 && f.ndc.y > -1.2 && f.ndc.y < 1.2) };
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);

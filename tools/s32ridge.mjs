// s32: noon 8-heading sweep of the mountain ring from above rooftop level,
// to judge the "dark slate wall" verdict per heading before touching the
// ridge shader. Also 3 elevations on the worst heading.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4247', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:4247/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
freeze();
async function snap(name, from, to) {
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to]);
  await page.waitForTimeout(100);
  await page.screenshot({ path: `shots/s32r_${name}.png` });
  console.log('shot', name);
}
for (let h = 0; h < 8; h++) {
  const az = (h / 8) * Math.PI * 2;
  const dx = Math.sin(az), dz = Math.cos(az);
  await snap(`noon_h${h}`, [dx * 6, 30, dz * 6], [dx * 400, 60, dz * 400]);
}
// low street-level view of the worst wall: through a street canyon
await snap('noon_street', [2, 2.0, 20], [3, 30, 380]);
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();
process.exit(errors.length ? 1 : 0);

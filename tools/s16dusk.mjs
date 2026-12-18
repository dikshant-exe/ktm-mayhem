// s16 probe: is the dusk darkness a time-curve bug or per-load monsoon randomness?
// Loads dry (no rain param), prints live state, sweeps times 0.68/0.70/0.72/0.30.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));

for (const t of ['0.30', '0.68', '0.70', '0.72']) {
  await page.goto(`http://localhost:4173/?time=${t}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(600);
  await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
  await page.waitForTimeout(300);
  const state = await page.evaluate(() => {
    const g = window.__game;
    const dn = g.dayNight;
    return {
      sunHeight: dn.sunHeight?.toFixed(3), night: dn.nightFactor?.toFixed(3),
      label: dn.label, rain: dn.rainDim?.toFixed?.(2), monsoon: g.monsoon?.state,
      sunI: dn.sun.intensity.toFixed(2), hemiI: dn.hemi.intensity.toFixed(2),
      fog: '#' + dn.fog.color.getHexString(),
    };
  });
  console.log(t, JSON.stringify(state));
  const az = 0.125 * Math.PI * 2;
  await page.evaluate(([az]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.5, 4000);
    cam.position.set(23, 9, 44);
    cam.lookAt(23 + Math.sin(az) * 300, 16, 44 + Math.cos(az) * 300);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [az]);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/s16dusk_${t}.png` });
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

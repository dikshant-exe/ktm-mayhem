// s47e: deterministic night lamp verification — force power ON, camera next
// to a known mid-block lamp (west kerb of road x=46, segment mid z=-69).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4317;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR:', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.93`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 150000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.dayNight.powerOn = true;
  g.dayNight.powerTimer = 9999;   // kill loadshedding randomness for the shot
  g.dayNight.update(0.016);
  window.__applyFog(0.016); window.__applyFog(0.016);
});
async function snap(name, from, to, fov = 62) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.016); window.__applyFog(0.016);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s47e_${name}.png` });
  console.log('shot', name);
}
// lamp pole at (40.7, -69): stand 8m north of it, look at the pole base
await snap('lamp_close', [43, 1.7, -61], [41, 2.2, -69], 62);
// down the street: pools should alternate left/right every 23m
await snap('lamp_street', [46, 1.7, -40], [46, 2.0, -110], 62);
console.log('done');
await browser.close(); server.kill(); process.exit(0);

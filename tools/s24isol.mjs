// s24 isolation: the white "meringue" above the ridge — clouds, or snow?
// Render the giver_close pose A/B/C: normal, clouds OFF, snow OFF.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4223', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4223/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });

async function shot(name) {
  await page.evaluate(() => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(15, 1.7, 35); cam.lookAt(8, 1.4, 26); cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  });
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s24iso_${name}.png` });
  console.log('shot', name);
}
await shot('A_normal');
await page.evaluate(() => {
  const g = window.__game;
  const sky = g.scene.children.find(o => o.isMesh && o.geometry?.type === 'SphereGeometry' && o.material?.uniforms?.uCloudAmt)
    || (g.sky && g.sky.uniforms ? null : null);
  // find dome material via fog-independent big sphere — search all materials for uCloudAmt
  let found = 0;
  g.scene.traverse(o => { if (o.material?.uniforms?.uCloudAmt) { o.material.uniforms.uCloudAmt.value = 0; found++; } });
  window.__foundDome = found;
});
console.log('domes patched:', await page.evaluate(() => window.__foundDome));
await shot('B_noclouds');
await page.evaluate(() => {
  const g = window.__game;
  // raise every ridge snowline to well above the caps (kills snow)
  g.scene.traverse(o => {
    if (o.material?.uniforms) {
      const u = o.material.uniforms;
      for (const k of Object.keys(u)) {
        if (/snow/i.test(k) && typeof u[k].value === 'number') { window.__sn = window.__sn || {}; window.__sn[k] = u[k].value; u[k].value = 10000; }
        if (/line/i.test(k) && typeof u[k].value === 'number' && u[k].value > 20 && u[k].value < 1000) { window.__ln = window.__ln || {}; window.__ln[k] = u[k].value; u[k].value = 10000; }
      }
    }
  });
  console.log('');
});
console.log('snow uniforms pushed:', await page.evaluate(() => JSON.stringify({ sn: window.__sn, ln: window.__ln })));
await shot('C_nosnow');
await browser.close(); server.kill(); process.exit(0);

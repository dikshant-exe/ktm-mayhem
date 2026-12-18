// s17: decisive uniform-response test with readback + forced program update
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);

const render = (az) => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.5, 4000);
  cam.position.set(23, 9, 44);
  cam.lookAt(23 + Math.sin(az) * 300, 16, 44 + Math.cos(az) * 300);
  cam.updateMatrixWorld(true);
  g.renderer.render(g.scene, cam);
};

for (const v of ['u2', 'u0force']) {
  const state = await page.evaluate((v) => {
    const g = window.__game;
    const ridges = g.scene.children.filter(o => o.material && o.material.uniforms && o.material.uniforms.uHaze);
    ridges.forEach(r => {
      r.material.uniforms.uHaze.value = v === 'u2' ? 2.0 : 0.0;
      if (v === 'u0force') r.material.needsUpdate = true;
    });
    return ridges.map(r => r.material.uniforms.uHaze.value);
  }, v);
  console.log(v, 'uniform readback:', state);
  await page.evaluate(render, Math.PI / 4);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `shots/s17u_${v}.png` });
}
await browser.close(); server.kill(); process.exit(0);

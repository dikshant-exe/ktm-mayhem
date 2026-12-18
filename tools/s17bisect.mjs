// s17 bisect: WHAT paints the noon curtain at heading 1? Hide each ridge,
// then flat-recolour each, screenshot each variant.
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

const variants = ['all', 'noR0', 'noR1', 'noR2', 'noR3', 'flatR0', 'flatR1', 'flatR2', 'flatR3'];
for (const v of variants) {
  await page.evaluate((v) => {
    const g = window.__game;
    const ridges = g.scene.children.filter(o => o.material && o.material.uniforms && o.material.uniforms.uHaze);
    ridges.forEach((r, i) => {
      r.visible = !v.startsWith('noR') || v !== `noR${i}`;
      if (v === `flatR${i}`) r.material.fragmentShader = 'void main(){ gl_FragColor = vec4(1.0, 0.0, 0.0, 1.0); }', r.material.needsUpdate = true;
      if (v === 'all' && r.material.fragmentShader.startsWith('void main(){ gl_FragColor')) { location.reload(); }
    });
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.5, 4000);
    cam.position.set(23, 9, 44);
    const az = Math.PI / 4;
    cam.lookAt(23 + Math.sin(az) * 300, 16, 44 + Math.cos(az) * 300);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, v);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `shots/s17iso_${v}.png` });
  console.log('shot', v);
}
await browser.close(); server.kill(); process.exit(0);

// s17 term isolation: render each RIDGE_FRAG term as grayscale to find what
// paints the noon pleats.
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

const terms = ['face', 'gulK', 'snowK', 'pat', 'strata', 'lift', 'hz', 'slopeN'];
for (const term of terms) {
  await page.evaluate((term) => {
    const g = window.__game;
    const ridges = g.scene.children.filter(o => o.material && o.material.uniforms && o.material.uniforms.uHaze);
    const r0 = ridges[0];
    if (!window.__origFrag) window.__origFrag = r0.material.fragmentShader;
    let f = window.__origFrag;
    if (!f.includes('VISUAL')) {
      f = f.replace('gl_FragColor = vec4(col, a);', 'VISUAL\n  gl_FragColor = vec4(col, a);');
    }
    f = f.replace('VISUAL', term === 'hz' ? 'col = vec3(clamp(hz, 0.0, 1.0));' : `col = vec3(clamp(${term}, 0.0, 1.0)); a = 1.0;`);
    r0.material.fragmentShader = f;
    r0.material.needsUpdate = true;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.5, 4000);
    cam.position.set(23, 9, 44);
    const az = Math.PI / 4;
    cam.lookAt(23 + Math.sin(az) * 300, 16, 44 + Math.cos(az) * 300);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, term);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `shots/s17term_${term}.png` });
  console.log('shot', term);
}
await browser.close(); server.kill(); process.exit(0);

// s17 probe: is the new ridge shader actually rendering? Check served bundle,
// then render the ring with uHaze forced to extremes and read back pixels.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);

const info = await page.evaluate(async () => {
  const js = await (await fetch(document.querySelector('script[type=module]').src)).text();
  const g = window.__game;
  const ridges = g.scene.children.filter(o => o.material && o.material.fragmentShader && o.material.fragmentShader.includes('structFade'));
  return {
    bundleNew: js.includes('curtain verdict'),
    ridgesInScene: ridges.length,
    hazeVals: ridges.map(r => r.material.uniforms.uHaze.value),
    nightK: ridges.map(r => r.material.uniforms.nightK.value),
    fragHasNewLift: ridges.length ? ridges[0].material.fragmentShader.includes('0.20 + 0.40') : false,
  };
});
console.log(JSON.stringify(info, null, 1));

// freeze + render heading 1 with normal uniforms, then haze cranked, and
// sample the massif band mean luminance from the framebuffer both times
for (const tag of ['normal', 'haze1']) {
  await page.evaluate((tag) => {
    const g = window.__game;
    window.__raf = window.__raf || window.requestAnimationFrame;
    window.requestAnimationFrame = () => 0;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.5, 4000);
    cam.position.set(23, 9, 44);
    const az = Math.PI / 4;
    cam.lookAt(23 + Math.sin(az) * 300, 16, 44 + Math.cos(az) * 300);
    cam.updateMatrixWorld(true);
    if (tag === 'haze1') {
      for (const o of g.scene.children) {
        if (o.material && o.material.uniforms && o.material.uniforms.uHaze) o.material.uniforms.uHaze.value = 1.0;
      }
    }
    g.renderer.render(g.scene, cam);
  }, tag);
  await page.waitForTimeout(150);
  const lum = await page.evaluate(() => {
    const g = window.__game;
    const w = 1280, h = 720;
    const buf = new Uint8Array(w * h * 4);
    g.renderer.readRenderTargetPixels === undefined;
    const gl = g.renderer.getContext();
    gl.readPixels((w / 2 - 200) | 0, (h / 2 + 60) | 0, 400, 160, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    let s = 0, n = 0;
    for (let i = 0; i < buf.length; i += 4) { s += 0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2]; n++; }
    return Math.round(s / n);
  });
  console.log(tag, 'band mean lum:', lum);
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

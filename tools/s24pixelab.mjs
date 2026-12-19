// s24 pixel measurement: SAME dome uniforms (day colors, nightFactor 0),
// dawn page vs noon page — read sky pixels. Where does the darkening live?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4226', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

async function measure(t) {
  await page.goto(`http://localhost:4226/?time=${t}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(1200);
  await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
  return page.evaluate(() => {
    const g = window.__game;
    // force identical dome uniforms
    g.sky.domeUniforms.topColor.value.setHex(0x6fb2e3);
    g.sky.domeUniforms.horizonColor.value.setHex(0xd8dcc8);
    g.sky.domeUniforms.nightFactor.value = 0;
    g.sky.domeUniforms.uSunsetK.value = 0;
    g.sky.domeUniforms.sunGlow.value = 1;
    g.sky.domeUniforms.uCloudAmt.value = 0.0;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(0, 1.8, -60); cam.lookAt(0, 2.2, 60); cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
    const px = (x, y) => {
      const c = document.createElement('canvas');
      c.width = 1; c.height = 1;
      const gl = g.renderer.getContext();
      const buf = new Uint8Array(4);
      gl.readPixels(x, gl.drawingBufferHeight - y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      return [buf[0], buf[1], buf[2]];
    };
    return { top: px(640, 60), mid: px(640, 200), low: px(200, 180) };
  });
}
console.log('noon:', JSON.stringify(await measure('0.5')));
console.log('dawn:', JSON.stringify(await measure('0.27')));
await browser.close(); server.kill(); process.exit(0);

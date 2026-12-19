// s24 sky bisect: which dawn uniform darkens the sky? Patch dawn's REAL
// uniforms onto a noon page one at a time, read the top-centre pixel.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4227', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

async function goto(t) {
  await page.goto(`http://localhost:4227/?time=${t}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(1200);
  await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
}

const renderPx = () => page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
  cam.position.set(0, 1.8, -60); cam.lookAt(0, 2.2, 60); cam.updateMatrixWorld(true);
  g.renderer.render(g.scene, cam);
  const gl = g.renderer.getContext();
  const px = (x, y) => {
    const buf = new Uint8Array(4);
    gl.readPixels(x, gl.drawingBufferHeight - y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    return [buf[0], buf[1], buf[2]];
  };
  return { top: px(640, 60), mid: px(640, 200) };
});

await goto('0.27');
const dawnU = await page.evaluate(() => {
  const d = window.__game.sky.domeUniforms;
  const hex = c => '#' + c.getHexString();
  return {
    top: hex(d.topColor.value), horizon: hex(d.horizonColor.value),
    nightFactor: +d.nightFactor.value.toFixed(3), sunsetK: +d.uSunsetK.value.toFixed(3),
    sunGlow: +d.sunGlow.value.toFixed(3), cloudAmt: +d.uCloudAmt.value.toFixed(3),
    sunDir: d.sunDir.value.toArray().map(v => +v.toFixed(2)),
    time: +d.uTime.value.toFixed(1),
  };
});
console.log('dawn uniforms', JSON.stringify(dawnU));

await goto('0.5');
console.log('noon baseline', JSON.stringify(await renderPx()));
const patches = [
  ['top', u => { window.__game.sky.domeUniforms.topColor.value.set(u.top); }],
  ['horizon', u => { window.__game.sky.domeUniforms.horizonColor.value.set(u.horizon); }],
  ['nightFactor', u => { window.__game.sky.domeUniforms.nightFactor.value = u.nightFactor; }],
  ['sunsetK', u => { window.__game.sky.domeUniforms.uSunsetK.value = u.sunsetK; }],
  ['sunGlow', u => { window.__game.sky.domeUniforms.sunGlow.value = u.sunGlow; }],
  ['cloudAmt', u => { window.__game.sky.domeUniforms.uCloudAmt.value = u.cloudAmt; }],
  ['sunDir', u => { window.__game.sky.domeUniforms.sunDir.value.fromArray(u.sunDir); }],
];
for (const [name, fn] of patches) {
  await page.evaluate(fn, dawnU);
  console.log('patch', name, JSON.stringify(await renderPx()));
}
await browser.close(); server.kill(); process.exit(0);

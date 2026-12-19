// s24 sky isolation: at dawn state, patch dome uniforms and see which pixels move.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4225', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4225/?time=0.27', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1200);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });

async function shot(name) {
  await page.evaluate(() => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(0, 1.8, -60); cam.lookAt(0, 2.2, 60); cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  });
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s24sky_${name}.png` });
  console.log('shot', name);
}
await shot('A_plain');
// 1: dome top -> pure red
await page.evaluate(() => {
  const g = window.__game;
  g.sky.domeUniforms.topColor.value.setHex(0xff0000);
  g.sky.domeUniforms.horizonColor.value.setHex(0xffcc00);
});
await shot('B_dome_red');
// 2: restore, nightFactor -> 0
await page.evaluate(() => {
  const g = window.__game;
  g.sky.domeUniforms.topColor.value.setHex(0x6fb2e3);
  g.sky.domeUniforms.horizonColor.value.setHex(0xd8dcc8);
  g.sky.domeUniforms.nightFactor.value = 0;
});
await shot('C_night0');
// 3: state report
const st = await page.evaluate(() => {
  const g = window.__game;
  return {
    tone: g.renderer.toneMapping, exposure: g.renderer.toneMappingExposure,
    domeVisible: g.sky.dome?.visible, domeMat: g.sky.dome?.material?.type,
    starOpacity: g.sky.stars.material.opacity,
    fog: '#' + g.scene.fog.color.getHexString(),
    bg: '#' + g.scene.background.getHexString(),
    post: !!g.composer,
  };
});
console.log(JSON.stringify(st));
await browser.close(); server.kill(); process.exit(0);

// s24 dawn probe: WHY does 0.27 read as night? Print live state at freeze time.
// Also sample uCloudAmt across fresh loads to see the weather roll range.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4224', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

for (const t of ['0.27', '0.27', '0.5']) {
  await page.goto(`http://localhost:4224/?time=${t}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(1500);
  const st = await page.evaluate(() => {
    const g = window.__game;
    const dn = g.dayNight;
    return {
      url: location.search,
      time: +dn.time.toFixed(3),
      sunHeight: +dn.sunHeight.toFixed(3),
      night: +dn.nightFactor.toFixed(3),
      skyBg: '#' + g.scene.background.getHexString(),
      fogFar: +g.scene.fog.far.toFixed(0),
      rain: +(g.monsoon ? g.monsoon.rain : -1).toFixed(2),
      cloudAmt: +g.sky.domeUniforms.uCloudAmt.value.toFixed(2),
      sunI: +dn.sun.intensity.toFixed(2),
      hemiI: +dn.hemi.intensity.toFixed(2),
      label: dn.label,
      powerOn: dn.powerOn,
    };
  });
  console.log(t, JSON.stringify(st));
  if (t === '0.27') {
    await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
    await page.evaluate(() => {
      const g = window.__game;
      const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
      cam.position.set(0, 1.8, -60); cam.lookAt(0, 2.2, 60); cam.updateMatrixWorld(true);
      g.renderer.render(g.scene, cam);
    });
    await page.waitForTimeout(120);
    await page.screenshot({ path: 'shots/s24dawn_state.png' });
  }
}
await browser.close(); server.kill(); process.exit(0);

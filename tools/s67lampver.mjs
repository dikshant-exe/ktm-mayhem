// s67 lamp-lens verify: police nose head-on at 3.6m + sedan + van noses,
// frozen-frame (the s66 rig: teleport to road centreline, pause, kill rAF).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4473;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.waitForFunction(() => Object.keys(window.__game.assets.cars).length > 5 && !!window.__game.assets._carMap, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
for (const kind of ['police', 'car', 'micro', 'tempo']) {
  const info = await page.evaluate((kind) => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0;
    if (g.dayNight) g.dayNight.time = 0.5;
    window.__setPaused(true);
    window.__raf = window.requestAnimationFrame;
    window.requestAnimationFrame = () => 0;
    const v = window.__spawnKind(kind);
    v.pos.set(0.8, 0, -30);
    v.heading = 0;
    v.mesh.position.set(0.8, 0, -30);
    v.mesh.rotation.set(0, 0, 0);
    v.mesh.updateMatrixWorld(true);
    const box = new g.THREE.Box3().setFromObject(v.mesh);
    const c = box.getCenter(new g.THREE.Vector3());
    const nose = box.max.z; // heading 0 -> nose at +z
    return { x: c.x, y: box.min.y + (box.max.y - box.min.y) * 0.32, z: nose, name: v.mesh.userData.carName || kind };
  }, kind);
  for (const dist of [3.6, 8]) {
    const data = await page.evaluate(([info, dist]) => {
      const g = window.__game;
      const cam = new (g.camera.constructor)(42, 16 / 9, 0.05, 4000);
      cam.position.set(info.x, info.y + 0.15, info.z + dist);
      cam.lookAt(info.x, info.y, info.z);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
      window.__applyFog(0.5); window.__applyFog(0.5);
      g.renderer.render(g.scene, cam);
      // grab in the SAME task — the compositor may never present a manual
      // render in headless (stale-frame trap this session)
      return g.renderer.domElement.toDataURL('image/png');
    }, [info, dist]);

    const fs = await import('node:fs');
    fs.writeFileSync(`shots/s67v_lamp_${kind}_${dist}.png`, Buffer.from(data.split(',')[1], 'base64'));
    console.log('shot', `${kind}@${dist}`, info.name, errors[0] || '');
  }
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

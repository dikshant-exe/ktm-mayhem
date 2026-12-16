// Is the street-level black diamond over the plaza a shadow-camera artifact?
// Same view, shadows ON vs OFF, and player at two spots: if the dark region
// moves with the player, it's the shadow frustum; if it stays, it's geometry.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(300);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);

async function renderAt(px, pz, tag) {
  await page.evaluate(([px, pz]) => {
    const g = window.__game;
    g.player.placeAt({ x: px, y: 0, z: pz }, 0.78);
    // simulate one frame so sun target follows the player
  }, [px, pz]);
  // let the live loop re-position the shadow camera once (we killed rAF, so
  // run the follow manually):
  await page.evaluate(([px, pz]) => {
    const g = window.__game;
    const sun = g.scene.children.find(c => c.isDirectionalLight && c.castShadow);
    const dn = g.dayNight;
    sun.position.set(px + dn.sunOffset.x, dn.sunOffset.y, pz + dn.sunOffset.z);
    sun.target.position.set(px, 0, pz);
    sun.target.updateMatrixWorld(true);
    g.camera.updateMatrixWorld(true);
    g.renderer.shadowMap.needsUpdate = true;
    g.renderer.render(g.scene, g.camera);
  }, [px, pz]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/diamond_${tag}.png` });
  await page.evaluate(() => {
    const g = window.__game;
    const sun = g.scene.children.find(c => c.isDirectionalLight && c.castShadow);
    sun.castShadow = false;
    g.renderer.shadowMap.needsUpdate = true;
    g.renderer.render(g.scene, g.camera);
    sun.castShadow = true;
  });
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/diamond_${tag}_noshadow.png` });
}

await renderAt(55, 55, 'far');
await renderAt(23, 44, 'near');
console.log('done');
await browser.close(); server.kill(); process.exit(0);

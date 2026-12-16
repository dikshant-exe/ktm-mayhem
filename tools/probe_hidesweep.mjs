// Hide-sweep: same east-stupa view; hide one suspect per shot and compare the
// black-diamond region. Suspects: macro multiply ground, sky dome, race ring,
// marker beams, lamp pools.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(300);
await page.evaluate(() => window.__game.player.placeAt({ x: 55, y: 0, z: 55 }, 0.78));
await page.waitForTimeout(2500);

const hide = (pred, on) => page.evaluate(([src, show]) => {
  const g = window.__game;
  let n = 0;
  g.scene.traverse(m => {
    if (src === 'macro' && m.isMesh && m.material?.blending === 4 && m.material?.transparent && m.geometry?.type === 'PlaneGeometry' && m.material?.opacity === 0.5) { m.visible = show; n++; }
    if (src === 'dome' && m.isMesh && m.geometry?.type === 'SphereGeometry' && m.position.y < 5 && m.scale.x > 100) { m.visible = show; n++; }
    if (src === 'ring' && m.isMesh && m.material?.emissive !== undefined && m.geometry?.type === 'TorusGeometry') { m.visible = show; n++; }
    if (src === 'marker' && m.isMesh && m.material?.blending === 2 && m.geometry?.type === 'CylinderGeometry') { m.visible = show; n++; }
    if (src === 'pool' && m.isMesh && m.material?.map && m.material?.transparent && m.geometry?.type === 'PlaneGeometry' && m.material?.depthWrite === false && m.material?.blending === 1 && m.material.opacity < 0.9) { m.visible = show; n++; }
  });
  return n;
}, [pred, on]);

for (const tag of ['none', 'macro', 'dome', 'ring', 'marker', 'pool']) {
  // reset: show all, then hide the target
  await page.evaluate(() => {
    const g = window.__game;
    g.scene.traverse(m => { m.visible = true; });
  });
  const n = await hide(tag, false);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `shots/hide_${tag}.png` });
  console.log(tag, 'hidden:', n);
}
await browser.close(); server.kill(); process.exit(0);

// Tint the central plaza slab RED + hide macro plane, shot the central plaza
// from the NE pose: does the slab render over the whole block at distance?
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
await page.evaluate(() => window.__game.player.placeAt({ x: 31, y: 0, z: 31 }, 0.78));
await page.waitForTimeout(2500);
const found = await page.evaluate(() => {
  const g = window.__game;
  let n = 0;
  const out = [];
  g.scene.traverse(m => {
    if (m.isMesh && m.material?.blending === 4 && m.material?.transparent) { m.visible = false; n++; }
    if (m.isMesh && m.geometry?.type === 'BoxGeometry' && m.material?.map && m.material?.roughness === 1 &&
        m.material.color.getHexString() === 'ffffff') {
      m.geometry.computeBoundingBox();
      const s = m.geometry.boundingBox;
      const size = [s.max.x - s.min.x, s.max.y - s.min.y, s.max.z - s.min.z];
      if (size[0] > 30 && size[2] > 30 && size[1] < 1) {
        m.material.color.setHex(0xff0000);
        out.push({ size, pos: m.position.toArray() });
      }
    }
  });
  return { macroHidden: n, slabs: out };
});
console.log(JSON.stringify(found));
await page.waitForTimeout(600);
await page.screenshot({ path: 'shots/redslab.png' });
await browser.close(); server.kill(); process.exit(0);

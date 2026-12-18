// Raycast the mustard patch with the chase cam fully settled.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(300);
await page.evaluate(() => { window.__game.player.placeAt({ x: -46, y: 0, z: -60 }, 0); });
await page.waitForTimeout(8000);
await page.screenshot({ path: 'shots/fb10c_frame.png' });
const out = await page.evaluate(() => {
  const g = window.__game;
  const ray = new g.THREE.Raycaster();
  const res = [];
  for (const [px, py] of [[120, 660], [260, 560], [420, 470]]) {
    const ndc = new g.THREE.Vector2((px / 1280) * 2 - 1, -(py / 720) * 2 + 1);
    ray.setFromCamera(ndc, g.camera);
    const hits = ray.intersectObjects(g.scene.children, true);
    res.push({
      px, py,
      top: hits.slice(0, 2).map(h => ({
        geom: h.object.geometry?.type,
        mapped: h.object.material?.map ? (h.object.material.map.image?.width + 'x' + h.object.material.map.image?.height) : null,
        hex: h.object.material?.color ? '#' + h.object.material.color.getHexString() : null,
        blending: h.object.material?.blending,
        opacity: h.object.material?.opacity,
        point: h.point.toArray().map(v => +v.toFixed(1)),
        parentType: h.object.parent?.type,
      })),
    });
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);

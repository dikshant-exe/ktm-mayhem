// Raycast through the mustard rectangle pixels and identify the meshes.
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
await page.waitForTimeout(2200);
const out = await page.evaluate(() => {
  const g = window.__game;
  const ray = new g.THREE.Raycaster();
  const res = [];
  for (const [px, py] of [[250, 620], [150, 500], [350, 560]]) {
    const ndc = new g.THREE.Vector2((px / 1280) * 2 - 1, -(py / 720) * 2 + 1);
    ray.setFromCamera(ndc, g.camera);
    const hits = ray.intersectObjects(g.scene.children, true);
    const top = hits.slice(0, 3).map(h => {
      let o = h.object;
      return {
        type: o.type, name: o.name || '(unnamed)',
        mat: o.material ? (o.material.map ? 'mapped:' + (o.material.map.image?.width ?? '?') : '#' + (o.material.color ? o.material.color.getHexString() : '?')) : null,
        blending: o.material?.blending, transparent: o.material?.transparent,
        pos: h.point.toArray().map(v => +v.toFixed(1)),
        geom: o.geometry?.type,
      };
    });
    res.push({ px, py, top });
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);

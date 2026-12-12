import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(10000);
// capture draw calls by disabling autoReset for one frame
const out = await page.evaluate(() => new Promise(res => {
  const g = window.__game;
  const r = g.renderer;
  r.info.autoReset = false;
  r.info.reset();
  let n = 0;
  function frame() {
    if (++n === 3) {
      const scene = g.scene;
      let skinned = 0, meshes = 0, vehicles = g.vehicles.vehicles.length;
      scene.traverse(o => { if (o.isSkinnedMesh) skinned++; if (o.isMesh) meshes++; });
      const counts = { calls: r.info.render.calls, tris: r.info.render.triangles, meshes, skinned, vehicles };
      r.info.autoReset = true;
      return res(counts);
    }
    g.post.composer.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}));
console.log('counts:', JSON.stringify(out));
await browser.close(); server.kill(); process.exit(0);

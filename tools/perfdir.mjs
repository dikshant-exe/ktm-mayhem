import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const dir = process.argv[2] || '.';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe', cwd: dir });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.click('#startBtn', { timeout: 90000 });
await page.waitForTimeout(12000);
const fps = await page.evaluate(() => new Promise(res => {
  let n = 0, sum = 0, last = performance.now();
  function frame(t) { const dt = t - last; last = t; if (n > 5) sum += dt; if (++n > 95) return res(+(sum / 90).toFixed(1)); requestAnimationFrame(frame); }
  requestAnimationFrame(frame);
}));
const info = await page.evaluate(() => {
  const r = window.__game.renderer;
  const scene = window.__game.scene;
  let skinned = 0, meshes = 0;
  scene.traverse(o => { if (o.isSkinnedMesh) skinned++; if (o.isMesh) meshes++; });
  return { skinned, meshes, calls: r.info.render.calls, tris: r.info.render.triangles };
});
console.log('frame ms:', fps, JSON.stringify(info));
await browser.close(); server.kill(); process.exit(0);

// s47c probe: ridge mesh extent + lamp pool render state + pool visibility pixel sample
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4315;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);
const out = await page.evaluate(() => {
  const g = window.__game;
  const f = g.scene.getObjectByName('ridgeField');
  const pos = f.geometry.attributes.position;
  let maxR = 0, maxY = 0, n = pos.count;
  for (let i = 0; i < n; i += 997) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > maxR) maxR = r;
    if (r > 1200 && y > maxY) maxY = y;
  }
  const poolMat = g.city && g.city.lampPoolMat;
  const st = poolMat ? { opacity: poolMat.opacity, visible: poolMat.visible, transparent: poolMat.transparent, blending: poolMat.blending, depthWrite: poolMat.depthWrite } : null;
  return { verts: n, maxR: +maxR.toFixed(1), maxYpast1200: +maxY.toFixed(2), pool: st, fogFar: g.scene.fog.far, camY: g.camera.position.y };
});
console.log(JSON.stringify(out, null, 1));
// render an aerial and sample whether past-1150 pixels differ from dome
await browser.close(); server.kill();

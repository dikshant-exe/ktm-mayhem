// Probe 7: bisection — hide sets of meshes, screenshot each state.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', '--port', '5173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 3500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.click('#startBtn', { force: true, timeout: 30000 }).catch(() => {});
await page.waitForTimeout(2500);

// A: hide every transparent, depthWrite:false mesh (decals, pools, markers)
await page.evaluate(() => {
  const g = window.__game;
  const hidden = [];
  g.scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine) && !o.userData.__keep) {
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (m && m.transparent && m.depthWrite === false) { o.visible = false; hidden.push(o); }
    }
  });
  window.__hidden = hidden;
});
await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/bisect_A.png' });

// B: restore, then hide instanced meshes near the road
await page.evaluate(() => {
  for (const o of window.__hidden) o.visible = true;
  const hidden2 = [];
  window.__game.scene.traverse((o) => {
    if (o.isInstancedMesh && o.position.y < 1) { o.visible = false; hidden2.push(o); }
  });
  window.__hidden2 = hidden2;
});
await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/bisect_B.png' });

// C: restore, hide all LineSegments
await page.evaluate(() => {
  for (const o of window.__hidden2) o.visible = true;
  const hidden3 = [];
  window.__game.scene.traverse((o) => { if (o.isLineSegments) { o.visible = false; hidden3.push(o); } });
  window.__hidden3 = hidden3;
});
await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/bisect_C.png' });
await browser.close();
server.kill();
process.exit(0);

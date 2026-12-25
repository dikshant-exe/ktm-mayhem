import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4427;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
await page.evaluate(() => { window.__giveCar && window.__giveCar(); });
await page.waitForTimeout(400);
const info = await page.evaluate(() => {
  const g = window.__game;
  const mapped = [];
  g.scene.traverse(o => {
    if (o.isMesh && o.material && o.material.map) {
      const img = o.material.map.image;
      mapped.push({ size: img && (img.width + 'x' + img.height), matType: o.material.type, color: o.material.color && o.material.color.getHexString(), name: o.material.name });
    }
  });
  // player veh chain
  const pv = g.player && g.player.veh;
  const kinds = [];
  g.scene.traverse(o => { if (o.isGroup && o.userData && o.userData.paint) kinds.push('paintgroup'); });
  return { mappedCount: mapped.length, sample: mapped.slice(0, 12), playerVehKind: pv && pv.kind, playerVehMesh: !!(pv && pv.mesh) };
});
console.log(JSON.stringify(info, null, 1));
await browser.close(); server.kill(); process.exit(0);

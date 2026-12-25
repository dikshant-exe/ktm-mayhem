import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4426;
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
  const out = [];
  const veh = g.player.veh || (g.vehicles && g.vehicles.player);
  const root = veh && (veh.mesh || veh.group) || null;
  const scan = (obj, tag) => obj && obj.traverse(o => {
    if (o.isMesh) {
      const m = o.material;
      out.push({ tag, geo: o.geometry && o.geometry.type, hasMap: !!(m && m.map), mapName: m && m.map && m.map.image && (m.map.image.width + 'x' + m.map.image.height), matType: m && m.type, color: m && m.color && m.color.getHexString(), name: m && m.name });
    }
  });
  if (root) scan(root, 'veh');
  else {
    // fall back: find scooter groups in scene
    g.scene.traverse(o => { if (o.isGroup && o.userData && o.userData.paint) scan(o, 'scootgroup'); });
  }
  return { foundRoot: !!root, out: out.slice(0, 40) };
});
console.log(JSON.stringify(info, null, 1));
await browser.close(); server.kill(); process.exit(0);

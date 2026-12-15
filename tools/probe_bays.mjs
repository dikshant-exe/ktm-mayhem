// Count bay meshes by material signature + hide each set to identify the tan slab.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(1200);
const counts = await page.evaluate(() => {
  const out = { interior: 0, interiorMats: [], awning: 0, baydark: 0, uvless: 0 };
  window.__game.scene.traverse(o => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (m.emissive && m.emissive.getHexString() === 'ffc27a') {
        out.interior++;
        if (!out.interiorMats.includes(m.uuid)) out.interiorMats.push(m.uuid);
        if (!o.geometry.attributes.uv) out.uvless++;
      }
      if (m.isMeshLambertMaterial) out.awning++;
      if (m.color && m.color.getHexString() === '241f19') out.baydark++;
    }
  });
  return out;
});
console.log('COUNTS:', JSON.stringify(counts));

// Hide interior planes: does the tan slab vanish?
await page.evaluate(() => {
  window.__game.scene.traverse(o => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.some(m => m.emissive && m.emissive.getHexString() === 'ffc27a')) o.visible = false;
  });
});
await page.evaluate(() => {
  window.__game.player.placeAt({ x: 40, y: 0, z: 50 }, -Math.PI / 4);
});
await page.waitForTimeout(700);
await page.screenshot({ path: 'shots/bay_nointerior.png' });
await browser.close(); server.kill(); process.exit(0);

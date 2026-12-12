import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4203', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
await page.goto('http://localhost:4203/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
const out = await page.evaluate(() => {
  const g = window.__game;
  const byName = {};
  let totalMeshes = 0, totalSkinned = 0, visMeshes = 0, visTris = 0;
  for (const v of g.vehicles.vehicles) {
    let meshes = 0, skinned = 0;
    const kind = v.group?.userData?.kind || v.kind || 'car';
    v.group?.traverse(o => {
      if (o.isMesh || o.isSkinnedMesh) { meshes++; if (o.isSkinnedMesh) skinned++; }
    });
    totalMeshes += meshes; totalSkinned += skinned;
    if (v.group?.visible !== false) {}
    const key = v.group?.children.map(c => c.name || c.type).slice(0,3).join(',') || '?';
    byName[key] = (byName[key] || 0) + 1;
  }
  // visibility-aware totals
  g.scene.traverse(o => {
    if ((o.isMesh || o.isSkinnedMesh)) {
      // walk up: if any ancestor invisible, skip
      let p = o, hidden = false;
      while (p) { if (p.visible === false) { hidden = true; break; } p = p.parent; }
      if (!hidden) {
        visMeshes++;
        const idx = o.geometry.index;
        visTris += (idx ? idx.count : o.geometry.attributes.position.count) / 3;
      }
    }
  });
  return { vehicleCount: g.vehicles.vehicles.length, totalMeshes, totalSkinned, visMeshes, visTris: Math.round(visTris), sampleKeys: byName };
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);

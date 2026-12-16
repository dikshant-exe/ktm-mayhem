// Probe: at noon, find AI cars near the player and dump every mesh whose
// material is bright/yellow or emissive — identify the glowing quads.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(2000);
const out = await page.evaluate(() => {
  const g = window.__game;
  const res = [];
  for (const v of g.vehicles.vehicles) {
    const p = v.pos;
    
    v.mesh.updateMatrixWorld(true);
    const found = [];
    v.mesh.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.color) return;
      const c = o.material.color;
      const e = o.material.emissive;
      const lum = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
      const isBright = lum > 0.45 && c.r > 0.55 && c.g > 0.4 && c.b < 0.45;
      const isEmissive = (o.material.emissiveIntensity || 0) > 0.3 && e && (e.r > 0.3 || e.g > 0.3);
      if (isBright || isEmissive) {
        const wp = o.getWorldPosition(new (o.position.constructor)());
        found.push({
          name: o.name || '(merged)',
          mat: o.material.type,
          color: '#' + c.getHexString(),
          em: e ? '#' + e.getHexString() : null,
          ei: +(o.material.emissiveIntensity || 0).toFixed(2),
          wp: [ +wp.x.toFixed(1), +wp.y.toFixed(1), +wp.z.toFixed(1) ],
        });
      }
    });
    if (found.length) res.push({ kind: v.kind, mode: v.mode, label: v.spec?.label, found });
    
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);

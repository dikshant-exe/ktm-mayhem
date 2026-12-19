// s23: identify the bright gold ground ring near the plaza at noon.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4237;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const out = await page.evaluate(() => {
  const g = window.__game;
  const found = [];
  g.scene.traverse(o => {
    if (!o.isMesh) return;
    const geo = o.geometry;
    if (!geo || geo.type !== 'TorusGeometry') return;
    const p = geo.parameters;
    if (p.radialSegments < 6 || p.tubularSegments < 10) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const wp = o.getWorldPosition(new g.THREE.Vector3());
    found.push({
      radius: p.radius, tube: p.tube, pos: wp.x.toFixed(1) + ',' + wp.y.toFixed(1) + ',' + wp.z.toFixed(1),
      visible: o.visible && o.parent.visible,
      mats: mats.map(m => ({ type: m.type, color: '#' + m.color.getHexString(), emissive: m.emissive ? '#' + m.emissive.getHexString() + '@' + (+m.emissiveIntensity).toFixed(2) : null, opacity: m.opacity })),
    });
  });
  return found;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);

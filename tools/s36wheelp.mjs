// s36 wheel probe: dump wheel mesh materials/map names + hub cell classes
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4273;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const out = await page.evaluate(() => {
  const g = window.__game;
  const A = g.assets;
  const report = {};
  report.carWheelSkins = A.carWheelSkins;
  report.wheelSkins = A.wheelSkins;
  const v = g.vehicles.vehicles.find(v => !v.wrecked && v.mesh.userData.carName === 'sedan');
  const wheels = [];
  v.mesh.traverse((o) => {
    if (!o.isMesh) return;
    const nm = o.name || '(unnamed)';
    if (nm.toLowerCase().includes('wheel') || (o.parent && (o.parent.name || '').startsWith('wheel-'))) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      wheels.push({ mesh: nm, parent: o.parent && o.parent.name, mats: mats.map(m => ({ name: m.name, map: m.map && m.map.name })) });
    }
  });
  // also list ALL mesh names on the sedan so nothing wheel-ish hides
  const all = [];
  v.mesh.traverse((o) => { if (o.isMesh) all.push(o.name || '(unnamed)'); });
  report.sedanWheelMeshes = wheels;
  report.sedanAllMeshNames = [...new Set(all)];
  return report;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);

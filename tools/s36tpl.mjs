// s36 template probe: what's actually inside A.cars / A.wheels?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4275;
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
  const report = { carKeys: Object.keys(A.cars || {}) };
  report.carTemplates = {};
  for (const [name, t] of Object.entries(A.cars || {})) {
    const meshes = [];
    t.traverse((o) => {
      if (o.isMesh) meshes.push({ name: o.name, hasUV: !!(o.geometry && o.geometry.attributes.uv), tris: o.geometry ? (o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3) : 0 });
    });
    report.carTemplates[name] = meshes;
  }
  const w = A.wheels['wheel-default'];
  if (w) {
    const meshes = [];
    w.traverse((o) => { if (o.isMesh) meshes.push({ name: o.name, hasUV: !!(o.geometry && o.geometry.attributes.uv) }); });
    report.wheelTemplate = meshes;
  }
  return report;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);

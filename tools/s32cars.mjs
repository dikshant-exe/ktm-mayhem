// s32: census car templates + actual spawned vehicle model names.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4249', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const warns = [];
page.on('console', m => { if (m.type() === 'warning' || m.type() === 'error') warns.push(m.text().slice(0, 200)); });
await page.goto(`http://localhost:4249/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1500);
const out = await page.evaluate(() => {
  const g = window.__game;
  const a = g.assets;
  const names = a.cars ? Object.keys(a.cars) : (a._cars ? Object.keys(a._cars) : null);
  const kinds = {};
  const models = {};
  for (const v of g.vehicles.vehicles) {
    kinds[v.kind] = (kinds[v.kind] || 0) + 1;
    const n = v.mesh?.userData?.carName || v.modelName || v.name || '?';
    models[n] = (models[n] || 0) + 1;
  }
  return { templateKeys: names, assetKeys: Object.keys(a), kinds, models, total: g.vehicles.vehicles.length };
});
console.log(JSON.stringify(out, null, 1));
console.log('CONSOLE:', warns.slice(0, 10));
await browser.close();
server.kill();
process.exit(0);

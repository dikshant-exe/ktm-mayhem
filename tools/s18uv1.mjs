import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4211', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('http://localhost:4211/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.waitForTimeout(500);
const out = await page.evaluate(async () => {
  const A = window.__game.assets;
  await A.init();
  const t = A.cars['sedan'];
  const info = [];
  t.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    info.push({
      mesh: o.name,
      uvSets: ['uv', 'uv1', 'uv2', 'uv3'].filter(k => o.geometry.attributes[k]),
      mapChannel: m.map ? m.map.channel : null,
      mapName: m.map ? m.map.name : null,
    });
  });
  return info;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);

// s18: list every mesh material in the car templates — map? color? — to find
// who owns the flat white windshields.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', '--port', '4189', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 4000));
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGEERROR:', e.message.slice(0, 200)));
await page.goto('http://localhost:4189/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
const out = await page.evaluate(async () => {
  const A = window.__game.assets;
  await A.init();
  const res = {};
  for (const name of ['sedan', 'taxi', 'police']) {
    const t = A.cars[name];
    const meshes = [];
    t.traverse((o) => {
      if (!o.isMesh) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) {
        meshes.push({
          mesh: o.name || '(unnamed)',
          matType: m.type,
          hasMap: !!m.map,
          color: m.color ? '#' + m.color.getHexString() : null,
          emissive: m.emissive ? '#' + m.emissive.getHexString() : null,
          vertexColors: !!m.vertexColors,
        });
      }
    });
    res[name] = meshes;
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);

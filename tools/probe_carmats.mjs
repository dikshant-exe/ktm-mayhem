// Dump Kenney car GLB material/colour structure so the repaint pass targets
// the right meshes (body vs windows vs trim vs lights).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', '--port', '5173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 3500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
await page.goto('http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
const dump = await page.evaluate(() => {
  const out = {};
  const A = window.__game.assets;
  if (!A) return { error: 'no assets handle' };
  for (const name of A.carNames()) {
    const t = A.cars[name];
    const mats = [];
    t.traverse((o) => {
      if (o.isMesh) {
        const m = Array.isArray(o.material) ? o.material : [o.material];
        for (const mm of m) {
          const c = mm.color ? '#' + mm.color.getHexString() : '?';
          mats.push(`${o.name}:${c} rough=${mm.roughness} metal=${mm.metalness}${mm.map ? ' +map' : ''}`);
        }
      }
    });
    out[name] = mats;
  }
  return out;
});
console.log(JSON.stringify(dump, null, 1));
await browser.close();
server.kill();
process.exit(0);

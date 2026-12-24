// s53 probe: dump the material set of each giver template char so the
// cloth/skin split can be written against real data, not guesses.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4331;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
const out = await page.evaluate(() => {
  const A = window.__game.assets;
  const names = ['Male_Shirt', 'Female_Casual', 'Male_Casual', 'Male_LongSleeve'];
  const res = {};
  for (const n of names) {
    const pick = A.chars.find(c => c.template.name === n);
    if (!pick) { res[n] = 'MISSING'; continue; }
    const mats = [];
    pick.template.traverse(o => {
      if (o.isMesh || o.isSkinnedMesh) {
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of list) {
          mats.push({
            mesh: (o.name || '?').slice(0, 24),
            mat: (m.name || '?').slice(0, 28),
            color: m.color ? [m.color.r.toFixed(2), m.color.g.toFixed(2), m.color.b.toFixed(2)].join(',') : null,
            map: m.map ? (m.map.image ? (m.map.image.width + 'x' + m.map.image.height) : 'has') : null,
            rough: m.roughness, metal: m.metalness,
            warm: m.color ? (m.color.r > m.color.g && m.color.g > m.color.b && m.color.r > 0.35) : null,
          });
        }
      }
    });
    res[n] = mats;
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

// s56: identify the black lumps at the edge junction (-160,24 area) and
// census life on the edge-south street (-184, z 10-60). Shots for context.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4351;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
const step = (n, dt = 0.05) => page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) window.__stepOnce(dt); }, [n, dt]);
await step(8, 0.05);

// Object census around the junction corner: nearest scene meshes to (-160, 24)
const census = await page.evaluate(() => {
  const g = window.__game;
  const cx = -160, cz = 24, R = 14;
  const out = [];
  g.scene.traverse(o => {
    if (!(o.isMesh || o.isSkinnedMesh)) return;
    const e = o.matrixWorld.elements;
    const px = e[12], py = e[13], pz = e[14];
    const d = Math.hypot(px - cx, pz - cz);
    if (d > R) return;
    let size = 0;
    if (o.geometry && o.geometry.boundingSphere) size = o.geometry.boundingSphere.radius * Math.max(o.scale.x || 1, o.scale.y || 1, o.scale.z || 1);
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    out.push({
      d: +d.toFixed(1),
      name: o.name || '(noname)',
      parent: o.parent && o.parent.name || '',
      mat: mats.map(m => m.name || m.type).join('|').slice(0, 40),
      col: mats.map(m => m.color ? [m.color.r.toFixed(2), m.color.g.toFixed(2), m.color.b.toFixed(2)].join(',') : '-').join('|'),
      size: +size.toFixed(2),
      pos: [px.toFixed(1), py.toFixed(1), pz.toFixed(1)],
    });
  });
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, 40);
});
console.log('junction census (nearest 40):');
for (const c of census) console.log(` d=${c.d} size=${c.size} ${c.parent}/${c.name} mat=${c.mat} col=${c.col} pos=${c.pos}`);

// life census on edge-south street: peds + vehicles within 40m of (-184, 35)
const life = await page.evaluate(() => {
  const g = window.__game;
  const cx = -184, cz = 35, R = 45;
  const count = (arr) => arr.filter(p => Math.hypot(p.pos.x - cx, p.pos.z - cz) < R).length;
  return { peds: count(g.peds.peds), vehicles: g.vehicles ? g.vehicles.list.filter(v => Math.hypot(v.pos.x - cx, v.pos.z - cz) < R).length : -1 };
});
console.log('edge-south life within 45m:', JSON.stringify(life));
console.log('ERRORS:', errors);
await browser.close();
server.kill();
process.exit(0);

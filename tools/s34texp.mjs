// s34d: why is every car white + windowless? Dump the live material state.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4253;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
page.on('console', m => { if (m.type() === 'error') console.log('CONSERR', m.text()); });

await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

const probe = await page.evaluate(() => {
  const g = window.__game;
  const A = g.assets;
  const out = { carNames: A.cars ? Object.keys(A.cars) : null, skins: A.carSkins ? Object.fromEntries(Object.entries(A.carSkins).slice(0, 8).map(([k, v]) => [k, { paint: v.paint.length, glass: v.glass.length }])) : null };
  if (A._carMap) {
    // sample a few cells of the source atlas
    const { px, width } = A._carMap;
    const d = px.data;
    const cs = width / 16;
    const cellAvg = (cx, cy) => {
      let r = 0, gg = 0, b = 0, n = 0;
      for (let y = Math.floor(cy * cs); y < (cy + 1) * cs; y += 2) for (let x = Math.floor(cx * cs); x < (cx + 1) * cs; x += 2) {
        const i = (y * width + x) * 4; r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++;
      }
      return [Math.round(r / n), Math.round(gg / n), Math.round(b / n)];
    };
    out.atlas = { width, height: px.height, cells: [] };
    for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 4; cx++) out.atlas.cells.push(cellAvg(cx, cy));
  }
  const v = g.vehicles.vehicles.find(v => v.kind === 'car');
  if (v) {
    const mats = [];
    v.mesh.traverse(o => { if (o.isMesh && o.material) mats.push({ name: o.name, map: !!o.material.map, color: o.material.color.getHexString(), hasMap: o.material.map ? o.material.map.image?.tagName : null }); });
    out.carMats = mats.slice(0, 6);
    out.paintMat = v.mesh.userData.paint ? { color: v.mesh.userData.paint.color.getHexString(), map: v.mesh.userData.paint.map ? (v.mesh.userData.paint.map.image ? v.mesh.userData.paint.map.image.width : null) : null } : null;
  }
  out.CAR_COLORS = (typeof CAR_COLORS !== 'undefined') ? CAR_COLORS : 'n/a';
  return out;
});
console.log(JSON.stringify(probe, null, 1));
await browser.close();
server.kill();
process.exit(0);

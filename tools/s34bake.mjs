// s34i: dump _paintedCarTex output for a saturated hex — is the bake white?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const PORT = 4259;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

const dump = await page.evaluate(() => {
  const g = window.__game;
  const A = g.assets;
  const out = {};
  for (const hex of [0x99392e, 0xd9d6cd]) {
    const tex = A._paintedCarTex('sedan', hex);
    out[hex.toString(16)] = tex.image.toDataURL('image/png');
  }
  // and the live material of one car: which texture does the merged body use?
  const v = g.vehicles.vehicles.find(v => v.kind === 'car');
  const mats = [];
  v.mesh.traverse(o => {
    if (o.isMesh && !o.name.startsWith('wheel')) {
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      mats.push({ mesh: o.name, mapIsCanvas: m.map ? m.map.image.tagName : null, size: m.map?.image?.width, color: m.color.getHexString(), srcIsSkin: m.map && v.mesh.userData.paint.map && m.map === v.mesh.userData.paint.map });
    }
  });
  out.mats = mats;
  return out;
});
for (const [k, v] of Object.entries(dump)) {
  if (typeof v === 'string' && v.startsWith('data:')) {
    writeFileSync(`shots/s34_bake_${k}.png`, Buffer.from(v.split(',')[1], 'base64'));
    delete dump[k];
  }
}
console.log(JSON.stringify(dump, null, 1));
await browser.close();
server.kill();
process.exit(0);

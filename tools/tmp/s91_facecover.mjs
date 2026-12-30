// s91: measure face-ownership coverage of the ridge bake, by radius band.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
page.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 200)));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
for (let i = 0; i < 150; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }

const stats = await page.evaluate(() => {
  const g = window.__game;
  let geo = null, meshName = '';
  g.scene.traverse(o => {
    if (o.isMesh && o.geometry && o.geometry.getAttribute('aFace')) { geo = o.geometry; meshName = o.name || o.type; }
  });
  if (!geo) return { found: false };
  const pos = geo.getAttribute('position');
  const fa = geo.getAttribute('aFace');
  const bands = [[300, 430], [430, 560], [560, 700], [700, 900], [900, 1250]];
  const out = { found: true, verts: pos.count, mesh: meshName, bands: {} };
  for (const [a, b] of bands) out.bands[a + '-' + b] = { n: 0, own: 0, mid: 0, hMean: 0 };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const f = fa.getX(i);
    for (const [a, b] of bands) {
      if (r >= a && r < b) {
        const bk = out.bands[a + '-' + b];
        bk.n++;
        if (f > 0.85) bk.own++;
        else if (f > 0.3) bk.mid++;
        bk.hMean += y;
        break;
      }
    }
  }
  for (const k of Object.keys(out.bands)) {
    const bk = out.bands[k];
    bk.hMean = bk.n ? +(bk.hMean / bk.n).toFixed(1) : 0;
    bk.ownFrac = bk.n ? +(bk.own / bk.n).toFixed(3) : 0;
    bk.midFrac = bk.n ? +(bk.mid / bk.n).toFixed(3) : 0;
  }
  return out;
});
console.log(JSON.stringify(stats, null, 1));
await browser.close(); server.kill(); process.exit(0);

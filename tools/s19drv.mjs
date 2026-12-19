// s19: why does the driver scalp still poke through the roof, and did the
// UV sanitizer actually snap the confetti lines? Prints the real numbers.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const PORT = 4321;
const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
for (let i = 0; i < 60; i++) {
  try { const rs = await fetch(`http://localhost:${PORT}/src/assets.js`); if (rs.ok) break; } catch {}
  await new Promise(r => setTimeout(r, 1000));
}
const page_ = `<!doctype html><body><script type="module">
import * as THREE from 'three';
import { Assets } from '/src/assets.js';
import { buildCarModel } from '/src/vehicles.js';
window.__go = async () => {
  await Assets.init();
  // 1) post-sanitizer runaway-span rescan on templates
  const rescan = {};
  for (const [n, t] of Object.entries(Assets.cars)) {
    const sp = [];
    t.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes.uv) return;
      if (o.name && o.name.startsWith('wheel-')) return;
      const uv = o.geometry.attributes.uv, idx = o.geometry.index;
      const tris = idx ? idx.count / 3 : uv.count / 3;
      for (let f = 0; f < tris; f++) {
        const a = idx ? idx.getX(f * 3) : f * 3, b = idx ? idx.getX(f * 3 + 1) : f * 3 + 1, c = idx ? idx.getX(f * 3 + 2) : f * 3 + 2;
        const us = [uv.getX(a), uv.getX(b), uv.getX(c)], vs = [uv.getY(a), uv.getY(b), uv.getY(c)];
        const du = Math.max(...us) - Math.min(...us), dv = Math.max(...vs) - Math.min(...vs);
        if ((du <= 0.02 && dv > 0.15) || (du > 0.15 && dv > 0.15)) sp.push(du.toFixed(3) + 'x' + dv.toFixed(3));
      }
    });
    rescan[n] = sp.length;
  }
  // 2) driver math on real built cars (deterministic kinds)
  const kinds = ['sedan', 'sedan-sports', 'hatchback-sports', 'suv', 'suv-luxury'];
  const drv = [];
  const saved = Math.random; Math.random = saved; // not stubbed
  const names = [];
  const orig = Assets.cloneCar.bind(Assets);
  Assets.cloneCar = (n, ...a) => { names.push(n); return orig(n, ...a); };
  const seen = {};
  for (let k = 0; k < 40 && Object.keys(seen).length < 5; k++) {
    const built = buildCarModel();
    seen[names[names.length - 1]] = true;
    const g = built.group, d = built.driver;
    g.updateMatrixWorld(true);
    const dBox = new THREE.Box3().setFromObject(d);
    const gBox = new THREE.Box3().setFromObject(g);
    // head top in g local space
    const headLocal = d.position.y + dBox.max.y;
    drv.push({
      kind: names[names.length - 1],
      gScale: +g.scale.x.toFixed(3), gPosY: +g.position.y.toFixed(3),
      bodyTop: +gBox.max.y.toFixed(3),
      driverHeadWorld: +(dBox.max.y * g.scale.x + g.position.y + d.position.y * g.scale.x).toFixed(3),
      headLocal: +headLocal.toFixed(3),
      dBoxMinY: +(dBox.min?.y ?? dBox.min.y).toFixed(3), dBoxMaxY: +dBox.max.y.toFixed(3),
      dPosY: +d.position.y.toFixed(3),
    });
  }
  Math.random = saved;
  return { rescan, drv };
};
document.title = 'ready';
</script></body>`;
writeFileSync('carview_tmp.html', page_);
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto(`http://localhost:${PORT}/carview_tmp.html`, { waitUntil: 'load' });
await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
console.log(JSON.stringify(await page.evaluate(() => window.__go()), null, 1));
await browser.close(); server.kill(); process.exit(0);

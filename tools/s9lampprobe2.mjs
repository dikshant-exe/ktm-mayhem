import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?time=0.97', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1500);
const out = await page.evaluate(() => {
  const g = window.__game;
  const dn = g.dayNight; dn.powerOn = true; dn.powerTimer = 9999;
  const res = [];
  const mat = new g.scene.position.constructor ? null : null; // noop
  g.scene.traverse(o => {
    if (!o.isInstancedMesh) return;
    const m4 = new o.instanceMatrix.constructor ? null : null;
    res.push(o);
  });
  // simpler: use page-side THREE handle exposed? fall back to manual matrix read
  return g.scene;
});
// do it without THREE imports: read raw instanceMatrix array
const out2 = await page.evaluate(() => {
  const g = window.__game;
  const dn = g.dayNight; dn.powerOn = true; dn.powerTimer = 9999;
  const res = [];
  g.scene.traverse(o => {
    if (!o.isInstancedMesh) return;
    const a = o.instanceMatrix.array;
    const n = Math.min(o.count, 6);
    const samples = [];
    for (let i = 0; i < n; i++) {
      // column-major: translation at [12,13,14]
      samples.push([+a[i*16+12].toFixed(1), +a[i*16+13].toFixed(1), +a[i*16+14].toFixed(1)]);
    }
    res.push({
      geo: o.geometry?.type, count: o.count,
      color: o.material?.color?.getHexString?.(),
      neon: !!o.material?.userData?.base,
      opacity: o.material?.opacity, transparent: o.material?.transparent,
      visible: o.visible, samples,
    });
  });
  return res.filter(r => r.count <= 12 ||
    r.samples.some(s => Math.abs(s[0]) < 60 && Math.abs(s[2]) < 60 && (Math.abs(s[0]) > 5 || Math.abs(s[2]) > 5)));
});
console.log(JSON.stringify(out2, null, 1));
await browser.close(); server.kill(); process.exit(0);

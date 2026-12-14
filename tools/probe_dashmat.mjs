// Probe 9: decompose every dash instance matrix, find outliers.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', '--port', '5173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 3500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.click('#startBtn', { force: true, timeout: 30000 }).catch(() => {});
await page.waitForTimeout(2500);

const out = await page.evaluate(() => {
  const g = window.__game;
  let dashes = null;
  g.scene.traverse((o) => {
    if (o.isInstancedMesh && o.geometry?.parameters?.width === 0.28) dashes = o;
  });
  const m = new (dashes.instanceMatrix.constructor)(); // dummy
  // We need Matrix4; pull from the geometry of something else — use raw array.
  const arr = dashes.instanceMatrix.array;
  const bad = [];
  let maxS = 0, minS = 1e9;
  for (let i = 0; i < dashes.count; i++) {
    const o = i * 16;
    // basis vector lengths from the matrix columns
    const c0 = Math.hypot(arr[o], arr[o + 1], arr[o + 2]);
    const c1 = Math.hypot(arr[o + 4], arr[o + 5], arr[o + 6]);
    const c2 = Math.hypot(arr[o + 8], arr[o + 9], arr[o + 10]);
    const s = Math.max(c0, c1, c2);
    maxS = Math.max(maxS, s); minS = Math.min(minS, s);
    if (s > 1.01 || s < 0.99 || !isFinite(s)) {
      bad.push({ i, c0: +c0.toFixed(2), c1: +c1.toFixed(2), c2: +c2.toFixed(2), tx: +arr[o + 12].toFixed(1), ty: +arr[o + 13].toFixed(1), tz: +arr[o + 14].toFixed(1) });
    }
  }
  return { count: dashes.count, alloc: dashes.instanceMatrix.count, maxS: +maxS.toFixed(3), minS: +minS.toFixed(3), badCount: bad.length, bad: bad.slice(0, 10) };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
server.kill();
process.exit(0);

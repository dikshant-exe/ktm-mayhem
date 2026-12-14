// Probe 14: vehicle meshes with wrong orientation (lying flat).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', '--port', '5173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 3500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.click('#startBtn', { force: true, timeout: 30000 }).catch(() => {});
await page.waitForTimeout(4000);

const out = await page.evaluate(async () => {
  const THREE = await import('/node_modules/three/build/three.module.js');
  const g = window.__game;
  const box = new THREE.Box3();
  const rows = [];
  for (const v of g.vehicles.vehicles) {
    box.setFromObject(v.mesh);
    const size = box.getSize(new THREE.Vector3());
    rows.push({
      kind: v.kind ?? v.spec?.kind ?? '?',
      mode: v.mode,
      size: { x: +size.x.toFixed(1), y: +size.y.toFixed(1), z: +size.z.toFixed(1) },
      flat: size.y < size.x * 0.55 && size.y < size.z * 0.55,
      pos: { x: +v.pos.x.toFixed(0), z: +v.pos.z.toFixed(0) },
    });
  }
  return rows;
});
const flat = out.filter((r) => r.flat);
console.log('total:', out.length, 'flat-looking:', flat.length);
console.log(JSON.stringify(flat, null, 1));
console.log(JSON.stringify(out.slice(0, 8), null, 1));
await browser.close();
server.kill();
process.exit(0);

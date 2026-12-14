// Probe: raycast through screen pixels that show the mystery white quads
// (bottom-left / bottom-right of the spawn view) and name what we hit.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.click('#startBtn', { force: true, timeout: 30000 });
await page.waitForTimeout(3000);

const out = await page.evaluate(() => {
  const { scene, camera, THREE } = window.__game.__three || {};
  const g = window.__game;
  // Reuse the game's THREE module via the global the bundle sets? Not exported.
  // Fall back: build ray from NDC using camera internals with plain math is
  // painful — instead, walk scene meshes and report candidates near the road
  // south of the player that are white-ish and unlit-basic.
  const results = [];
  g.scene.traverse((o) => {
    if (!o.isMesh) return;
    const p = o.position;
    if (p.y > 0.6 || p.y < -0.5) return;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    const c = mat && mat.color ? mat.color : null;
    const isWhite = c && c.r > 0.85 && c.g > 0.85 && c.b > 0.8;
    const near = Math.abs(p.x - 23) < 40 && p.z > 30 && p.z < 70;
    if (isWhite && near) {
      results.push({
        type: o.type,
        name: o.name || '(unnamed)',
        pos: { x: +p.x.toFixed(1), y: +p.y.toFixed(1), z: +p.z.toFixed(1) },
        matType: mat.type,
        matColor: c ? '#' + c.getHexString() : null,
        transparent: mat.transparent,
        blending: mat.blending,
        geo: o.geometry && o.geometry.type,
        parent: o.parent && (o.parent.name || o.parent.type),
        isInstanced: !!o.isInstancedMesh,
        count: o.count,
      });
    }
  });
  return results;
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
server.kill();
process.exit(0);

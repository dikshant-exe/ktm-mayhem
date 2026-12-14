// Probe 2: dev server + real THREE raycast through the mystery white quads.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', '--port', '5173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 3500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
await page.goto('http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.click('#startBtn', { force: true, timeout: 30000 });
await page.waitForTimeout(3000);
await page.screenshot({ path: 'shots/probe_smear.png' });

const out = await page.evaluate(async () => {
  const THREE = await import('/node_modules/three/build/three.module.js');
  const g = window.__game;
  const ray = new THREE.Raycaster();
  // NDC points aimed at the two white quads (bottom-left, bottom-right)
  const pts = [[-0.15, -0.85], [0.42, -0.8], [-0.02, -0.9], [0.6, -0.55]];
  const hits = [];
  for (const [nx, ny] of pts) {
    ray.setFromCamera(new THREE.Vector2(nx, ny), g.camera);
    const arr = ray.intersectObjects(g.scene.children, true);
    const top = arr.filter((h) => h.object.visible).slice(0, 3).map((h) => {
      const m = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material;
      return {
        d: +h.distance.toFixed(1),
        name: h.object.name || '(unnamed)',
        type: h.object.type + (h.object.isInstancedMesh ? ':' + (h.object.count ?? '') : ''),
        parent: h.object.parent ? (h.object.parent.name || h.object.parent.type) : null,
        mat: m ? m.type + ' #' + (m.color ? m.color.getHexString() : '?') + (m.map ? ' mapped' : '') : null,
        worldPos: { x: +h.point.x.toFixed(1), y: +h.point.y.toFixed(1), z: +h.point.z.toFixed(1) },
      };
    });
    hits.push({ ndc: [nx, ny], top });
  }
  return hits;
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
server.kill();
process.exit(0);

// Probe 10: what is the pale slab top-center of the spawn view?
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

const out = await page.evaluate(async () => {
  const THREE = await import('/node_modules/three/build/three.module.js');
  const g = window.__game;
  const ray = new THREE.Raycaster();
  const px = [[620, 45], [520, 80], [720, 30]];
  const hits = [];
  for (const [X, Y] of px) {
    ray.setFromCamera(new THREE.Vector2((X / 1280) * 2 - 1, -((Y / 720) * 2 - 1)), g.camera);
    const arr = ray.intersectObjects(g.scene.children, true).slice(0, 2).map((h) => {
      const m = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material;
      return {
        d: +h.distance.toFixed(0),
        name: h.object.name || '(unnamed)',
        parent: h.object.parent ? (h.object.parent.name || h.object.parent.type) : null,
        mat: m ? m.type + (m.fog !== undefined ? ' fog=' + m.fog : '') : null,
        pos: h.point.toArray().map((v) => +v.toFixed(0)),
      };
    });
    hits.push({ px: [X, Y], arr });
  }
  return hits;
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
server.kill();
process.exit(0);

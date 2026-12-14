// Probe 15: identify the orange "belly-up car" object after a W walk.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', '--port', '5173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 3500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.click('#startBtn', { force: true, timeout: 30000 }).catch(() => {});
await page.keyboard.down('KeyW');
await page.waitForTimeout(11000);
await page.keyboard.up('KeyW');
await page.screenshot({ path: 'shots/orange_state.png' });

const out = await page.evaluate(async () => {
  const THREE = await import('/node_modules/three/build/three.module.js');
  const g = window.__game;
  const ray = new THREE.Raycaster();
  const px = [[800, 470], [880, 500]];
  const hits = [];
  for (const [X, Y] of px) {
    ray.setFromCamera(new THREE.Vector2((X / 1280) * 2 - 1, -((Y / 720) * 2 - 1)), g.camera);
    const arr = ray.intersectObjects(g.scene.children, true).slice(0, 3).map((h) => {
      const m = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material;
      let pp = h.object.parent, chain = [];
      while (pp && chain.length < 5) { chain.push(pp.name || pp.type + (pp.userData?.kind ? ':' + pp.userData.kind : '')); pp = pp.parent; }
      return {
        d: +h.distance.toFixed(1),
        name: h.object.name || '(unnamed)',
        type: h.object.type,
        mat: m ? (m.map ? 'mapped ' : '') + (m.color ? '#' + m.color.getHexString() : '?') : null,
        chain,
        worldPos: h.point.toArray().map((n) => +n.toFixed(1)),
        userData: JSON.stringify(h.object.userData).slice(0, 80),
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

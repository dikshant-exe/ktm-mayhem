// Probe 13: list all sprites, project onto screen, find who owns the slab.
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
  const list = [];
  const v = new THREE.Vector3();
  g.scene.traverse((o) => {
    if (!o.isSprite) return;
    o.getWorldPosition(v);
    // project center to NDC
    const p = v.clone().project(g.camera);
    list.push({
      world: { x: +v.x.toFixed(0), y: +v.y.toFixed(0), z: +v.z.toFixed(0) },
      ndc: { x: +p.x.toFixed(2), y: +p.y.toFixed(2) },
      px: { x: Math.round((p.x * 0.5 + 0.5) * 1280), y: Math.round((-p.y * 0.5 + 0.5) * 720) },
      scale: { x: +o.scale.x.toFixed(0), y: +o.scale.y.toFixed(0) },
      opacity: +o.material.opacity.toFixed(2),
      parent: o.parent.type,
      mapSize: o.material.map ? o.material.map.image.width + 'x' + o.material.map.image.height : null,
      visible: o.visible,
    });
  });
  return list;
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
server.kill();
process.exit(0);

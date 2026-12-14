// Probe 16: identify the orange object on the west footpath (teleport view).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', '--port', '5173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 3500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.click('#startBtn', { force: true, timeout: 30000 }).catch(() => {});
await page.keyboard.press('KeyE');
await page.waitForTimeout(600);
await page.evaluate(() => {
  const g = window.__game;
  if (!g.state.driving || !g.state.vehicle) return;
  g.state.vehicle.pos.set(0, 0, 20);
  g.state.vehicle.heading = Math.PI;
  g.state.vehicle.vel.set(0, 0, 0);
  g.player.pos.set(0, 0, 20);
});
await page.waitForTimeout(800);
await page.screenshot({ path: 'shots/orange2.png' });

const out = await page.evaluate(async () => {
  const THREE = await import('/node_modules/three/build/three.module.js');
  const g = window.__game;
  const ray = new THREE.Raycaster();
  const px = [[200, 560], [260, 600]];
  const hits = [];
  for (const [X, Y] of px) {
    ray.setFromCamera(new THREE.Vector2((X / 1280) * 2 - 1, -((Y / 720) * 2 - 1)), g.camera);
    const arr = ray.intersectObjects(g.scene.children, true).slice(0, 2).map((h) => {
      let o = h.object, veh = null, kind = null;
      while (o) { if (o.userData && o.userData.kind !== undefined) { kind = o.userData.kind; veh = true; break; } o = o.parent; }
      const m = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material;
      return {
        d: +h.distance.toFixed(1),
        type: h.object.type,
        mat: m ? (m.map ? 'mapped ' : '') + (m.color ? '#' + m.color.getHexString() : '?') : null,
        kind,
        name: h.object.name,
        worldPos: h.point.toArray().map((n) => +n.toFixed(1)),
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

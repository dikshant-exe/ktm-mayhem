// Probe 3: full ancestry + geometry of the white unlit plane.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', '--port', '5173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 3500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.click('#startBtn', { force: true, timeout: 30000 });
await page.waitForTimeout(3000);

const out = await page.evaluate(async () => {
  const THREE = await import('/node_modules/three/build/three.module.js');
  const g = window.__game;
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(0.42, -0.8), g.camera);
  const hits = ray.intersectObjects(g.scene.children, true).filter((h) => {
    const m = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material;
    return m && m.type === 'MeshBasicMaterial' && m.color.getHexString() === 'ffffff';
  });
  const desc = (o) => {
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const geo = o.geometry;
    const params = geo && geo.parameters ? JSON.stringify(geo.parameters) : null;
    let pp = o.parent, chain = [];
    while (pp && chain.length < 6) { chain.push(pp.name || pp.type); pp = pp.parent; }
    return {
      type: o.type,
      mat: m.type + ' #' + (m.color ? m.color.getHexString() : '?') + ' opacity=' + m.opacity + ' blending=' + m.blending + (m.map ? ' map=' + (m.map.image ? m.map.image.width + 'x' + m.map.image.height : '?') : ''),
      geo: geo ? geo.type + ' ' + params : null,
      scale: o.scale.toArray().map((v) => +v.toFixed(2)),
      pos: o.position.toArray().map((v) => +v.toFixed(2)),
      chain,
      renderOrder: o.renderOrder,
      visible: o.visible,
    };
  };
  return hits.slice(0, 2).map((h) => ({ hitAt: h.point.toArray().map((v) => +v.toFixed(1)), obj: desc(h.object) }));
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
server.kill();
process.exit(0);

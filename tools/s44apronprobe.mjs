// s44 apron probe: where are the scrub instances and annulus actually?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4296;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4296/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
const out = await page.evaluate(() => {
  const g = window.__game;
  const found = [];
  g.scene.traverse(o => {
    if (o.isInstancedMesh && o.geometry && o.geometry.type === 'IcosahedronGeometry') {
      const rs = [];
      const p = new THREE.Vector3();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, p ? p : p);
        // decompose translation
        const e = o.instanceMatrix.array;
        const x = e[i * 16 + 12], z = e[i * 16 + 14];
        rs.push(Math.hypot(x, z));
      }
      rs.sort((a, b) => a - b);
      found.push({ count: o.count, rMin: rs[0], rMax: rs[rs.length - 1], visible: o.visible, pos: o.position.toArray() });
    }
  });
  // rings (annulus / macro ring): find large RingGeometry meshes
  const rings = [];
  g.scene.traverse(o => {
    if (o.isMesh && o.geometry && o.geometry.type === 'RingGeometry') {
      rings.push({ r: o.geometry.parameters.innerRadius + '..' + o.geometry.parameters.outerRadius, y: o.position.y, visible: o.visible, mat: o.material.type });
    }
  });
  const ground = [];
  g.scene.traverse(o => {
    if (o.isMesh && o.geometry && o.geometry.type === 'PlaneGeometry' && o.geometry.parameters.width > 400) {
      ground.push({ w: o.geometry.parameters.width, y: o.position.y, z: o.position.z });
    }
  });
  return { scrub: found, rings, ground, worldHalf: (window.__game.WORLD && window.__game.WORLD.half) || null };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
server.kill();
process.exit(0);

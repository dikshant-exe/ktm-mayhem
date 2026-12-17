// s14 probes: frozen-frame aerials of BOTH landmark squares (west pagoda
// block '2,2' at (-69,-69); corner pagoda block at (-69,69)) + raycast
// identification of the stray free-standing boxes seen at street level.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(600);

async function aerial(name, cx, cz, alt = 90) {
  await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
  await page.waitForTimeout(200);
  await page.evaluate(({ cx, cz, alt }) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.5, 4000);
    cam.position.set(cx, alt, cz + 0.01);
    cam.lookAt(cx, 0, cz);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, { cx, cz, alt });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
  // resume rAF so the next snap's game state keeps living
  await page.evaluate(() => { window.requestAnimationFrame = window.__raf; });
}

// west landmark square
await aerial('s14p_west_aerial', -69, -69);
// corner landmark square
await aerial('s14q_corner_aerial', -69, 69);

// raycast from street level toward the strays: what is at (-69,-52)?
await page.waitForTimeout(200);
const info = await page.evaluate(() => {
  const g = window.__game;
  const ray = new (g.camera.constructor)(); // just need .raycaster-ish; use THREE via scene
  // THREE not on window; use g.scene.raycast? Not available — do a manual
  // census: list objects whose world AABB contains the point of interest.
  const pts = [[-69, -52], [-69, 58]];
  const out = [];
  const box = { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } };
  const v = { x: 0, y: 0, z: 0 };
  g.scene.traverse(o => {
    if (!o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh) return;
    if (!o.geometry?.boundingBox) o.geometry.computeBoundingBox();
    o.updateMatrixWorld();
    // world AABB corners (coarse)
    const bb = o.geometry.boundingBox;
    const m = o.matrixWorld.elements;
    // transform 8 corners
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
    for (let i = 0; i < 8; i++) {
      const lx = bb.min.x + (i & 1) * (bb.max.x - bb.min.x);
      const ly = bb.min.y + ((i >> 1) & 1) * (bb.max.y - bb.min.y);
      const lz = bb.min.z + ((i >> 2) & 1) * (bb.max.z - bb.min.z);
      const wx = m[0] * lx + m[4] * ly + m[8] * lz + m[12];
      const wy = m[1] * lx + m[5] * ly + m[9] * lz + m[13];
      const wz = m[2] * lx + m[6] * ly + m[10] * lz + m[14];
      minX = Math.min(minX, wx); maxX = Math.max(maxX, wx);
      minY = Math.min(minY, wy); maxY = Math.max(maxY, wy);
      minZ = Math.min(minZ, wz); maxZ = Math.max(maxZ, wz);
    }
    for (const [px, pz] of pts) {
      if (px >= minX - 1 && px <= maxX + 1 && pz >= minZ - 1 && pz <= maxZ + 1 && minY < 6) {
        out.push({ at: [px, pz], type: o.type, name: o.name || '(anon)', parent: o.parent?.name || o.parent?.type,
          w: +(maxX - minX).toFixed(1), h: +(maxY - minY).toFixed(1), d: +(maxZ - minZ).toFixed(1),
          y: +minY.toFixed(1), x0: +minX.toFixed(1), z0: +minZ.toFixed(1) });
      }
    }
  });
  return out.slice(0, 40);
});
console.log(JSON.stringify(info, null, 1));
await browser.close(); server.kill(); process.exit(0);

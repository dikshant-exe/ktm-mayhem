// s44: from the plaza, how do the chunked static meshes split across passes?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4298;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(2500);
const out = await page.evaluate(() => new Promise(res => {
  const g = window.__game;
  const r = g.renderer;
  r.info.autoReset = false;
  function frame() {
    r.info.reset();
    g.post.composer.render();
    const i = r.info.render;
    // static = non-skinned, non-instanced, plain BufferGeometry meshes
    let staticVisible = 0, staticCallsEst = 0;
    res({ calls: i.calls, tris: i.triangles, staticVisibleHint: window.__chunkCount || null });
  }
  requestAnimationFrame(frame);
})).then(async (x) => {
  // count static meshes + visible ones from the live camera
  const y = await page.evaluate(() => {
    const g = window.__game;
    let total = 0, vis = 0, visTris = 0;
    const frustum = (window.__f = window.__f || new THREE.Frustum());
    const m = new THREE.Matrix4().multiplyMatrices(g.camera.projectionMatrix, g.camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(m);
    const sphere = new THREE.Sphere();
    g.scene.traverse(o => {
      if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || !o.geometry) return;
      const pos = o.geometry.attributes.position;
      if (!pos || pos.count < 3000) return; // static chunks are big merged geos
      total++;
      try { o.geometry.computeBoundingSphere(); } catch (e) { return; }
      const bs = o.geometry && o.geometry.boundingSphere;
      if (!bs || !bs.center) return;
      sphere.copy(o.boundingSphere).applyMatrix4(o.matrixWorld);
      sphere.copy(bs).applyMatrix4(o.matrixWorld);
      if (frustum.intersectsSphere(sphere)) { vis++; visTris += pos.count / 3; }
    });
    return { total, vis, visTris };
  });
  return { ...x, ...y };
});
console.log(JSON.stringify(out));
await browser.close(); server.kill(); process.exit(0);

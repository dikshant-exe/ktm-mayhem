// s14i: is the muted annulus rendering? Raycast the mid-plain pixels and
// print hit order + materials, plus the annulus mesh state.
import { makeHarness } from './s14h.mjs';
const { page, done } = await makeHarness();
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(400);
await page.evaluate(() => window.__game.player.placeAt({ x: -184, y: 0, z: 46 }, -Math.PI / 2));
await page.waitForTimeout(15000);
const res = await page.evaluate(() => {
  const g = window.__game;
  const T = g.THREE;
  const cam = g.camera;
  const meshes = [];
  g.scene.traverse(o => { if (o.isMesh && o.matrixWorld && o.visible !== false && o.material) meshes.push(o); });
  const annulus = meshes.find(o => o.geometry?.parameters?.innerRadius === 186);
  const info = annulus ? {
    visible: annulus.visible, y: annulus.position.y,
    matTransparent: annulus.material.transparent,
    alphaMap: !!annulus.material.alphaMap,
    depthWrite: annulus.material.depthWrite,
    renderOrder: annulus.renderOrder,
    alphaG: annulus.material.alphaMap?.source?.data?.getContext?.('2d') ? null : 'n/a',
  } : 'NOT FOUND';
  const ray = new T.Raycaster();
  ray.far = 600;
  const out = [];
  for (const [x, y] of [[0, -0.05], [0, -0.15], [0, -0.25]]) {
    ray.setFromCamera({ x, y }, cam);
    const hs = ray.intersectObjects(meshes, false);
    out.push({ ndc: [x, y], hits: hs.slice(0, 3).map(h => ({
      d: +h.distance.toFixed(0),
      inner: h.object.geometry?.parameters?.innerRadius ?? null,
      transparent: h.object.material.transparent, blending: h.object.material.blending,
    })) });
  }
  return { info, out };
});
console.log(JSON.stringify(res, null, 1));
await done();

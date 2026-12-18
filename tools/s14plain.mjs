// s14f: what surfaces make the "orange plain" in the west-edge outward view?
// Cast rays through several screen heights on the live camera, print hit
// distance + material + mesh type.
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
  const ray = new T.Raycaster();
  ray.far = 1000;
  const NDC = [[0, 0.45], [0, 0.3], [0, 0.15], [0, 0.05], [0, -0.05], [-0.3, 0.1], [0.3, 0.1]];
  return {
    camPos: cam.position.toArray().map(v => +v.toFixed(1)),
    hits: NDC.map(([x, y]) => {
      ray.setFromCamera({ x, y }, cam);
      const hs = ray.intersectObjects(meshes, false);
      return { ndc: [x, y], hits: hs.slice(0, 2).map(h => ({
        d: +h.distance.toFixed(0),
        pt: h.point.toArray().map(v => +v.toFixed(0)),
        type: h.object.geometry?.type,
        mat: h.object.material?.map ? 'MAP' : (h.object.material?.color?.getHexString?.() || '?'),
      })) };
    }),
  };
});
console.log(JSON.stringify(res, null, 1));
await done();

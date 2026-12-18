// s14g: identify the dark purple ellipse decal on roads near the player.
// From the city_from_north pose, raycast at the ellipse region with ALL
// meshes (transparent included) and print blend/opacity/color of what's hit.
import { makeHarness } from './s14h.mjs';
const { page, done } = await makeHarness();
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(400);
await page.evaluate(() => window.__game.player.placeAt({ x: 46, y: 0, z: -184 }, 0));
await page.waitForTimeout(15000);
const res = await page.evaluate(() => {
  const g = window.__game;
  const T = g.THREE;
  const cam = g.camera;
  const meshes = [];
  g.scene.traverse(o => { if (o.isMesh && o.matrixWorld && o.visible !== false && o.material) meshes.push(o); });
  const ray = new T.Raycaster();
  ray.far = 100;
  // the ellipse sits just right-below the player in frame; probe several NDC pts
  const NDC = [[0.1, -0.5], [0.18, -0.45], [-0.08, -0.55], [0.05, -0.35]];
  return NDC.map(([x, y]) => {
    ray.setFromCamera({ x, y }, cam);
    const hs = ray.intersectObjects(meshes, false);
    return { ndc: [x, y], hits: hs.slice(0, 3).map(h => {
      const m = h.object.material;
      return {
        d: +h.distance.toFixed(1),
        pt: h.point.toArray().map(v => +v.toFixed(1)),
        name: h.object.name || '(anon)',
        parent: h.object.parent?.type,
        blending: m.blending, transparent: m.transparent, opacity: m.opacity,
        color: m.color?.getHexString?.(),
        map: m.map ? `${m.map.image?.width}x${m.map.image?.height}` : null,
        renderOrder: h.object.renderOrder,
      };
    }) };
  });
});
console.log(JSON.stringify(res, null, 1));
await done();

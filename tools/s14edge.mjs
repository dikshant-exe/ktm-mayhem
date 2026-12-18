// s14e: outskirts ground truth. Teleport to the two outskirts poses, print
// player pos + camera, raycast ahead/down to find what geometry exists,
// and check obstacles count near each pose.
import { makeHarness } from './s14h.mjs';
const { page, done } = await makeHarness();
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);

for (const [x, z] of [[-160, -46], [-46, 160], [-23, 160]]) {
  const res = await page.evaluate(({ x, z }) => {
    const g = window.__game;
    g.player.placeAt({ x, y: 0, z }, Math.PI);
    const T = g.THREE;
    const ray = new T.Raycaster();
    const meshes = [];
    g.scene.traverse(o => { if (o.isMesh && o.matrixWorld && o.visible !== false && o.material && o.geometry?.boundingSphere) meshes.push(o); });
    const probe = (ox, oy, oz, dx, dy, dz, far) => {
      ray.set(new T.Vector3(ox, oy, oz), new T.Vector3(dx, dy, dz).normalize());
      ray.far = far;
      const h = ray.intersectObjects(meshes, false)[0];
      return h ? { d: +h.distance.toFixed(1), pt: h.point.toArray().map(v => +v.toFixed(1)), mat: h.object.material?.map ? 'MAP' : h.object.material?.color?.getHexString?.() } : null;
    };
    return {
      pos: g.player.pos.toArray().map(v => +v.toFixed(1)),
      // straight down (what surface), ahead horizontally at chest height,
      // ahead at 6m height (would hit house walls)
      down: probe(x, 1.5, z, 0, -1, 0, 10),
      ahead: probe(x, 1.5, z, 0, 0, -1, 120),
      aheadHigh: probe(x, 6, z, 0, 0, -1, 120),
      aheadLeft: probe(x - 8, 6, z, 0, 0, -1, 120),
      aheadRight: probe(x + 8, 6, z, 0, 0, -1, 120),
      obstaclesNear: g.city?.obstacles?.filter(o => Math.abs(o.x - x) < 50 && Math.abs(o.z - z) < 50).length
        ?? '(city.obstacles n/a)',
    };
  }, { x, z });
  console.log(JSON.stringify({ pose: [x, z], ...res }));
  await page.waitForTimeout(300);
}
await done();

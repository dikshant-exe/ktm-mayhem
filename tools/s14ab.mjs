// s14 A/B: mountain/ground/macro changes. Noon edges, in-city regression,
// dusk alpenglow regression, night regression.
import { makeHarness } from './s14h.mjs';
const { snap, done } = await makeHarness();

const POSE = (x, z, h) => `window.__game.player.placeAt({ x: ${x}, y: 0, z: ${z} }, ${h})`;

// noon edges (fix targets)
await snap('s14z_mtn_west2', '/', POSE(-184, 46, -Math.PI / 2), { look: [-1, 0] });
await snap('s14z_mtn_north2', '/', POSE(46, -184, Math.PI), { look: [0, -1] });
// in-city regression: street canyon + road macro check (purple ellipses gone?)
await snap('s14z_city_reg', '/', POSE(46, -184, 0), { look: [0, 1] });
// chai pasal + ped-clone check (plaza pose is inside the stall-engulf trap)
await snap('s14z_chai2', '/', () => {
  const g = window.__game, c = g.chaiStop;
  const px = c.pos.x + 6, pz = c.pos.z - 4;
  g.player.placeAt({ x: px, y: 0, z: pz }, Math.atan2(c.pos.x - px, c.pos.z - pz));
});
// dusk alpenglow regression
await snap('s14z_mtn_west_dusk', '/?time=0.71', POSE(-184, 46, -Math.PI / 2), { look: [-1, 0] });
// night regression
await snap('s14z_mtn_west_night', '/?time=0.97', POSE(-184, 46, -Math.PI / 2), { look: [-1, 0] });
await done();

// s14 batch 2: the rest of the interrupted evidence list, camera-settled.
// Scenes: chai pasal close, workshop bay close, police cruiser close,
// micro/van close, sunset neon street, queued intersection, map-edge
// outskirts, east stupa square.
// Heading rule (discovered s14): ON FOOT, heading 0 -> camera looks -z,
// heading PI -> +z. face(dir='N'|'S'|...) helper below.
import { makeHarness } from './s14h.mjs';

const { snap, aerial, done } = await makeHarness();
// face a world direction with the on-foot player: dir angle a means camera
// looks toward (sin a, 0, -cos a)... empirically: 0=-z(N), PI/2=-x?, use
// found-good values below and note them.
const P = (x, z, h) => `window.__game.player.placeAt({ x: ${x}, y: 0, z: ${z} }, ${h})`;

// east stupa square (69,69): approach from the north road z=46... h=PI faces +z
await snap('s14r_east_stupa', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 69, y: 0, z: 50 }, Math.PI);
});
// chai pasal close (stop near (4,34)? chai stop pos read from game)
await snap('s14r_chai', '/', () => {
  const g = window.__game;
  const c = g.chaiStop;
  const px = c.pos.x + 7, pz = c.pos.z + 2;
  g.player.placeAt({ x: px, y: 0, z: pz }, Math.atan2(-(c.pos.x - px), -(c.pos.z - pz)));
});
// queued intersection: road crossing at (46,46), stand back, face it
await snap('s14r_intersection', '/', P(46, 20, Math.PI));
// map-edge outskirts: west edge x=-184 road
await snap('s14r_outskirts', '/', P(-160, -46, 0));
await snap('s14r_outskirts_s', '/', P(-46, 160, 0));
await done();

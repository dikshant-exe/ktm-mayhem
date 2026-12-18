// s14 batch 3: yaw-converged evidence. look = direction the CAMERA should
// face in world XZ: on-foot heading h -> look = (sin h, -cos h).
// Shots: pagoda front (re-aimed), chai close, both map edges outward
// (mountains evidence) + one inward, north-edge outward.
import { makeHarness } from './s14h.mjs';
const { snap, done } = await makeHarness();

const POSE = (x, z, h) => `window.__game.player.placeAt({ x: ${x}, y: 0, z: ${z} }, ${h})`;

// pagoda front: from the z=-46 road, pagoda is -z. h=0 (looks -z).
await snap('s14x_pagoda_front', '/', POSE(-69, -46, Math.PI), { look: [0, -1] });
// chai pasal close: face the stop using the on-foot convention h = atan2(dx, -dz)
await snap('s14x_chai', '/', () => {
  const g = window.__game, c = g.chaiStop;
  const px = c.pos.x + 6, pz = c.pos.z - 4;
  const dx = c.pos.x - px, dz = c.pos.z - pz;
  g.player.placeAt({ x: px, y: 0, z: pz }, Math.atan2(dx, dz));
}, { look: null, near: 7 });
// west edge road, looking OUT (-x): h=-PI/2 -> facing (-1,0)
await snap('s14x_mtn_west', '/', POSE(-184, 46, -Math.PI / 2), { look: [-1, 0] });
// north edge road, looking OUT (-z)
await snap('s14x_mtn_north', '/', POSE(46, -184, Math.PI), { look: [0, -1] });
// north edge road, looking IN (+z): city corridor to the horizon
await snap('s14x_city_from_north', '/', POSE(46, -184, 0), { look: [0, 1] });
await done();

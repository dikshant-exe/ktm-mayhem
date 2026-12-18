// s14j: single west-edge noon shot for fast tone iteration.
import { makeHarness } from './s14h.mjs';
const { snap, done } = await makeHarness();
await snap('s14q_west', '/', 'window.__game.player.placeAt({ x: -184, y: 0, z: 46 }, -Math.PI / 2)', { look: [-1, 0] });
await done();

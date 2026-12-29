// s88: quantify the carried "smooth pale cream front band" at the term level.
// The canyon_aerial cam (pos y=190, look y=60 at z=-760) sees the r 400-800
// band around az=PI (z = cos(a)*r, so -z = a=PI). Dump height transects and
// local-relief stats so the smooth-sheet diagnosis is numeric, not visual.
import { heightAt } from '../../src/ridgefield.js';

const TAU = Math.PI * 2;
function stats(name, az, r0, r1) {
  const N = 441;
  const hs = [];
  for (let i = 0; i < N; i++) {
    const r = r0 + (r1 - r0) * i / (N - 1);
    hs.push(heightAt(az, r));
  }
  // local relief in 60 m radial windows
  let relSum = 0, relMax = 0, nW = 0;
  const win = Math.round(60 / ((r1 - r0) / (N - 1)));
  for (let i = 0; i + win < N; i += win) {
    let mn = 1e9, mx = -1e9;
    for (let k = i; k <= i + win; k++) { mn = Math.min(mn, hs[k]); mx = Math.max(mx, hs[k]); }
    relSum += mx - mn; relMax = Math.max(relMax, mx - mn); nW++;
  }
  // slope between consecutive samples
  let slSum = 0, slMax = 0;
  const dr = (r1 - r0) / (N - 1);
  for (let i = 1; i < N; i++) {
    const s = Math.abs(hs[i] - hs[i - 1]) / dr;
    slSum += s; slMax = Math.max(slMax, s);
  }
  console.log(`${name} az=${az.toFixed(2)} r${r0}-${r1}: hMin=${Math.min(...hs).toFixed(1)} hMax=${Math.max(...hs).toFixed(1)} meanRelief60m=${(relSum / nW).toFixed(1)}m maxRelief60m=${relMax.toFixed(1)}m meanSlope=${((slSum / (N - 1)) * 100).toFixed(1)}% maxSlope=${(slMax * 100).toFixed(0)}%`);
}

// the aerial cam looks at (0,60,-760) from (60,190,-80) — centre ray hits the
// front band near x≈0, z≈-500 → az≈PI. Sample a few azimuths around it.
for (const azDeg of [170, 178, 186, 194]) {
  const az = azDeg / 180 * Math.PI;
  stats(`front `, az, 380, 560);   // foothill front band
  stats(`giantApron`, az, 560, 760); // giant toe/apron band
  stats(`giants  `, az, 700, 950);
}

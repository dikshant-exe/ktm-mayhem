// probe: silhouette profile of the street-gap peak (az ~ pi) at several radii
import { heightAt } from '../src/ridgefield.js';
const TAU = Math.PI * 2;
for (const r of [560, 620, 700, 800]) {
  // find local max near az=pi
  let best = { h: -1, az: 0 };
  for (let d = -0.25; d <= 0.25; d += 0.002) {
    const az = Math.PI + d;
    const h = heightAt(az, r);
    if (h > best.h) best = { h, az };
  }
  console.log(`r=${r} apex h=${best.h.toFixed(1)} azDev=${((best.az - Math.PI)).toFixed(3)}`);
  // fine profile across the top (az step ~3.4m like the bake at r=700)
  const azStepM = 2 * Math.PI * r / 1280;
  const step = azStepM / (TAU * r);
  const prof = [];
  for (let d = -40 * step; d <= 40 * step; d += step) prof.push(heightAt(best.az + d, r).toFixed(1));
  console.log('  profile:', prof.join(' '));
}

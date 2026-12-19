// s20: visualize the ridge heightfield (s17 lesson — render the terms, not
// theories). Two views:
//   1. unwrap: h(az, r) top-down grayscale, az across (x), radius down (y)
//   2. silhouettes: crest profile h(az) at several radii, drawn as curves
import { heightAt } from '../src/ridgefield.js';
import { PNG } from 'pngjs';
import { writeFileSync } from 'node:fs';

const TAU = Math.PI * 2;
const AZ = 2048, RR = 160, R0 = 250, R1 = 1150;

// ---------- unwrap ----------
const png = new PNG({ width: AZ, height: RR });
let hmin = 1e9, hmax = -1e9;
const H = [];
for (let j = 0; j < RR; j++) {
  const r = R0 + ((j + 0.5) / RR) * (R1 - R0);
  const row = [];
  for (let i = 0; i < AZ; i++) {
    const h = heightAt((i / AZ) * TAU, r);
    row.push(h);
    if (h < hmin) hmin = h;
    if (h > hmax) hmax = h;
  }
  H.push(row);
}
for (let j = 0; j < RR; j++)
  for (let i = 0; i < AZ; i++) {
    const v = Math.round(((H[j][i] - hmin) / (hmax - hmin)) * 255);
    const idx = (j * AZ + i) << 2;
    png.data[idx] = png.data[idx + 1] = png.data[idx + 2] = v;
    png.data[idx + 3] = 255;
  }
writeFileSync('shots/s20field_unwrap.png', PNG.sync.write(png));
console.log('unwrap', AZ, 'x', RR, 'hmin', hmin.toFixed(1), 'hmax', hmax.toFixed(1));

// ---------- percentile census per radius band (regularity check) ----------
for (const [ra, rb] of [[430, 640], [640, 850], [850, 1150]]) {
  const hs = [];
  for (let i = 0; i < AZ; i++) {
    const r = (ra + rb) / 2;
    hs.push(heightAt((i / AZ) * TAU, r));
  }
  hs.sort((a, b) => a - b);
  const p = q => hs[Math.floor(q * (hs.length - 1))].toFixed(0);
  console.log(`band ${ra}-${rb}: p10 ${p(0.10)} p50 ${p(0.5)} p90 ${p(0.9)} p99 ${p(0.99)}`);
}

// ---------- spacing census: PROMINENT crest intervals along azimuth ----------
// only peaks above the band p70 count (secondary bumps on a big flank are
// not silhouette crests)
for (const r of [700, 900]) {
  const row = [];
  for (let i = 0; i < AZ; i++) row.push(heightAt((i / AZ) * TAU, r));
  const sorted = [...row].sort((a, b) => a - b);
  const p70 = sorted[Math.floor(0.7 * AZ)];
  const peaks = [];
  for (let i = 0; i < AZ; i++) {
    const a = row[(i - 1 + AZ) % AZ], b = row[i], c = row[(i + 1) % AZ];
    if (b >= a && b > c && b > p70) peaks.push(i);
  }
  const circ = TAU * r;
  const sp = [];
  for (let k = 1; k < peaks.length; k++) sp.push(((peaks[k] - peaks[k - 1]) / AZ) * circ);
  sp.sort((a, b) => a - b);
  const q = f => sp[Math.floor(f * (sp.length - 1))]?.toFixed(0) ?? '-';
  console.log(`r=${r} prominent crests: n=${peaks.length} spacing p10 ${q(0.1)} p50 ${q(0.5)} p90 ${q(0.9)} (m)`);
}

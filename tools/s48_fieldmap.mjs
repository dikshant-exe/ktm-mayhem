// s48: shaded-relief map of the CURRENT heightfield (R0=336 bake grid), so
// the "marble swirl" on giant snow faces and the "sagging cloth" midband can
// be located in GEOMETRY vs SHADING. Writes PNG via pngjs.
// Rows: full-field relief; and a zoom of the r 550-900 giant band.
import { heightAt } from '../src/ridgefield.js';
import { PNG } from 'pngjs';
import { writeFileSync } from 'node:fs';

const AZ = 2048, RR = 288, R0 = 336, R1 = 1150;
const H = new Float32Array(AZ * RR);
for (let j = 0; j < RR; j++) {
  const r = R0 + (j + 0.5) * ((R1 - R0) / RR);
  for (let i = 0; i < AZ; i++) H[j * AZ + i] = heightAt((i / AZ) * Math.PI * 2, r);
}
const dr = (R1 - R0) / RR;

function relief(sunAzDeg, sunElDeg, r0, r1) {
  const j0 = Math.floor((r0 - R0) / dr), j1 = Math.ceil((r1 - R0) / dr);
  const rows = j1 - j0;
  const png = new PNG({ width: AZ >> 1, height: rows });
  const sunAz = (sunAzDeg * Math.PI) / 180, sunEl = (sunElDeg * Math.PI) / 180;
  for (let y = 0; y < rows; y++) {
    const j = j0 + y;
    const r = R0 + (j + 0.5) * dr;
    for (let x = 0; x < (AZ >> 1); x++) {
      const i = x * 2;
      const h = H[j * AZ + i];
      const hl = H[j * AZ + ((i - 1 + AZ) % AZ)], hr = H[j * AZ + ((i + 1) % AZ)];
      const hd = H[Math.max(j - 1, 0) * AZ + i], hu = H[Math.min(j + 1, RR - 1) * AZ + i];
      const az = (i / AZ) * Math.PI * 2;
      const dxdz = (hr - hl) / (2 * (2 * Math.PI * r / AZ));
      const dydz = (hu - hd) / (2 * dr);
      const tx = Math.cos(az) * dxdz, tz = -Math.sin(az) * dxdz;
      const rx = Math.sin(az) * dydz, rz = Math.cos(az) * dydz;
      let nx = -tx - rx, ny = 1, nz = -tz - rz;
      const il = 1 / Math.hypot(nx, ny, nz);
      nx *= il; ny *= il; nz *= il;
      const sx = Math.cos(sunEl) * Math.cos(sunAz), sy = Math.sin(sunEl), sz = Math.cos(sunEl) * Math.sin(sunAz);
      let lum = nx * sx + ny * sy + nz * sz;
      lum = 0.35 + 0.65 * Math.max(0, lum);
      const snow = h > 214 ? Math.min(1, (h - 214) / 60) : 0;
      let R = (0.30 + 0.35 * lum) * (1 - snow) + snow * 0.95;
      let G = (0.34 + 0.35 * lum) * (1 - snow) + snow * 0.96;
      let B = (0.28 + 0.32 * lum) * (1 - snow) + snow * 0.97;
      const o = ((rows - 1 - y) * (AZ >> 1) + x) * 3;
      png.data[o] = Math.min(255, R * 255); png.data[o + 1] = Math.min(255, G * 255); png.data[o + 2] = Math.min(255, B * 255);
    }
  }
  return png;
}

writeFileSync('shots/s48_relief_full.png', PNG.sync.write(relief(160, 35, 336, 1150)));
writeFileSync('shots/s48_relief_giants.png', PNG.sync.write(relief(160, 35, 560, 900)));
console.log('wrote s48_relief_full.png / s48_relief_giants.png');

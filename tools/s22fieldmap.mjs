// s22 heightfield relief map: polar unwrap of h(az, r), sun-shaded, so crest
// topology can be judged without booting the game. Also renders a simulated
// street view strip (az sweep at eye height) below.
import { heightAt } from '../src/ridgefield.js';
import { writeFileSync } from 'node:fs';

// no canvas dep; write PPM directly
const AZ = 1024, RR = 144, R0 = 250, R1 = 1150;
const H = new Float32Array(AZ * RR);
for (let j = 0; j < RR; j++) {
  const r = R0 + (j + 0.5) * ((R1 - R0) / RR);
  for (let i = 0; i < AZ; i++) H[j * AZ + i] = heightAt((i / AZ) * Math.PI * 2, r);
}
// stats
const sorted = [...H].sort((a, b) => a - b);
const pct = p => sorted[Math.floor(p * sorted.length)];
console.log('h pct50', pct(0.5).toFixed(1), 'p90', pct(0.9).toFixed(1), 'p99', pct(0.99).toFixed(1));

// sun direction (az radians, elevation)
const sunAz = 1.15, sunEl = 0.9;
const W = AZ, HGT = RR;
const buf = Buffer.alloc(W * HGT * 3);
for (let y = 0; y < HGT; y++) {
  for (let x = 0; x < W; x++) {
    const j0 = y;
    const i0 = x;
    const h = H[j0 * AZ + i0];
    // normals
    const dr = (R1 - R0) / RR, r = R0 + (j0 + 0.5) * dr;
    const hl = H[j0 * AZ + ((i0 - 1 + AZ) % AZ)], hr = H[j0 * AZ + ((i0 + 1) % AZ)];
    const hd = H[Math.max(j0 - 1, 0) * AZ + i0], hu = H[Math.min(j0 + 1, RR - 1) * AZ + i0];
    const az = (x / W) * Math.PI * 2;
    const dxdz = (hr - hl) / (2 * (Math.PI * 2 * r / AZ));
    const dydz = (hu - hd) / (2 * dr);
    const tx = Math.cos(az) * dxdz, tz = -Math.sin(az) * dxdz;
    const rx = Math.sin(az) * dydz, rz = Math.cos(az) * dydz;
    let nx = -tx - rx, ny = 1, nz = -tz - rz;
    const il = 1 / Math.hypot(nx, ny, nz);
    nx *= il; ny *= il; nz *= il;
    const sx = Math.cos(sunEl) * Math.cos(sunAz), sy = Math.sin(sunEl), sz = Math.cos(sunEl) * Math.sin(sunAz);
    let lum = nx * sx + ny * sy + nz * sz;
    lum = 0.35 + 0.65 * Math.max(0, lum);
    // snow + banding
    const snow = h > 250 ? Math.min(1, (h - 250) / 60) : 0;
    let R = (0.30 + 0.35 * lum) * (1 - snow) + snow * 0.95;
    let G = (0.34 + 0.35 * lum) * (1 - snow) + snow * 0.96;
    let B = (0.28 + 0.32 * lum) * (1 - snow) + snow * 0.97;
    const o = ((HGT - 1 - y) * W + x) * 3;
    buf[o] = Math.min(255, R * 255); buf[o + 1] = Math.min(255, G * 255); buf[o + 2] = Math.min(255, B * 255);
  }
}
// PPM
const ppm = Buffer.concat([Buffer.from(`P6\n${W} ${HGT}\n255\n`), buf]);
// convert to PNG via playwright? no — just write ppm; most viewers skip. Use pngjs if present.
try {
  const { PNG } = await import('pngjs');
  const png = new PNG({ width: W, height: HGT });
  buf.copy(png.data);
  writeFileSync('shots/s22_fieldmap.png', PNG.sync.write(png));
  console.log('wrote shots/s22_fieldmap.png');
} catch (e) {
  writeFileSync('shots/s22_fieldmap.ppm', ppm);
  console.log('pngjs missing; wrote ppm');
}

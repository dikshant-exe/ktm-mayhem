// s48b: PLAN-VIEW shaded relief of the north sector (the closeup_n foreground),
// in world x/z metres like a topo map — answers "is the drape geometry or
// shading". Sun from NW, hillshade + slope shading. Grid: 10 m cells.
import { heightAt } from '../src/ridgefield.js';
import { PNG } from 'pngjs';
import { writeFileSync } from 'node:fs';

const CELLS = 600, STEP = 2; // 1200 m x 1200 m at 2 m
const CX = 0, CZ = -560;     // centred on the closeup_n look direction
const H = new Float32Array(CELLS * CELLS);
for (let j = 0; j < CELLS; j++)
  for (let i = 0; i < CELLS; i++) {
    const x = CX + (i - CELLS / 2) * STEP, z = CZ + (j - CELLS / 2) * STEP;
    const r = Math.hypot(x, z);
    H[j * CELLS + i] = r < 336 ? 5 : heightAt(Math.atan2(x, z), r);
  }

const png = new PNG({ width: CELLS, height: CELLS });
// sun azimuth NW (from -x,-z), elevation 38 deg
const sx = -0.55, sy = 0.62, sz = -0.56;
for (let j = 1; j < CELLS - 1; j++)
  for (let i = 1; i < CELLS - 1; i++) {
    const dzdx = (H[j * CELLS + i + 1] - H[j * CELLS + i - 1]) / (2 * STEP);
    const dzdz = (H[(j + 1) * CELLS + i] - H[(j - 1) * CELLS + i]) / (2 * STEP);
    let nx = -dzdx, ny = 1, nz = -dzdz;
    const il = 1 / Math.hypot(nx, ny, nz);
    nx *= il; ny *= il; nz *= il;
    let lum = nx * sx + ny * sy + nz * sz;
    lum = Math.max(0, lum);
    const shade = 0.30 + 0.70 * lum;
    const h = H[j * CELLS + i];
    const snow = h > 214 ? Math.min(1, (h - 214) / 60) : 0;
    let R = (0.42 * shade) * (1 - snow) + snow * 0.95;
    let G = (0.46 * shade) * (1 - snow) + snow * 0.96;
    let B = (0.38 * shade) * (1 - snow) + snow * 0.97;
    const o = ((CELLS - 1 - j) * CELLS + i) * 4;
    png.data[o] = Math.min(255, R * 255);
    png.data[o + 1] = Math.min(255, G * 255);
    png.data[o + 2] = Math.min(255, B * 255);
    png.data[o + 3] = 255;
  }
writeFileSync('shots/s48b_plan_north.png', PNG.sync.write(png));
console.log('wrote shots/s48b_plan_north.png');

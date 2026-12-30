// s91: crop road-disc regions 3x for identification.
import { PNG } from 'pngjs';
import { readFileSync, writeFileSync } from 'node:fs';

function crop(file, [x0, y0, x1, y1], out, scale = 3) {
  const png = PNG.sync.read(readFileSync(file));
  const w = x1 - x0, h = y1 - y0;
  const o = new PNG({ width: w * scale, height: h * scale });
  for (let y = 0; y < h * scale; y++)
    for (let x = 0; x < w * scale; x++) {
      const si = (png.width * (y0 + (y / scale | 0)) + x0 + (x / scale | 0)) << 2;
      const di = (o.width * y + x) << 2;
      o.data[di] = png.data[si]; o.data[di + 1] = png.data[si + 1];
      o.data[di + 2] = png.data[si + 2]; o.data[di + 3] = 255;
    }
  writeFileSync(out, PNG.sync.write(o));
  console.log('wrote', out);
}
crop('shots/s91fix_street_day_east.png', [950, 380, 1120, 500], 'shots/s91_crop_east_disc.png');
crop('shots/s91fix_street_day_south.png', [430, 380, 570, 480], 'shots/s91_crop_south_disc.png');

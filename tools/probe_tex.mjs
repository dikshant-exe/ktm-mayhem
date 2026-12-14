// Probe 5b: ASCII brightness map of the asphalt canvas + suspect texel.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', '--port', '5173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 3500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.click('#startBtn', { force: true, timeout: 30000 }).catch(() => {});
await page.waitForTimeout(2500);

const out = await page.evaluate(() => {
  const g = window.__game;
  let tex = null;
  g.scene.traverse((o) => {
    if (o.isMesh && !tex) {
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (m && m.map && m.color && m.color.getHexString() === 'd9d2c4') tex = m.map;
    }
  });
  if (!tex) return null;
  const c = tex.image;
  const ctx = c.getContext('2d');
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const lum = (x, y) => {
    const i = (y * c.width + x) * 4;
    return (img.data[i] + img.data[i + 1] + img.data[i + 2]) / 3;
  };
  // 32x16 ASCII map of the whole 512 canvas
  const chars = ' .:-=+*#%@';
  const rows = [];
  for (let ry = 0; ry < 16; ry++) {
    let row = '';
    for (let rx = 0; rx < 32; rx++) {
      let sum = 0, n = 0;
      for (let y = ry * 32; y < ry * 32 + 32; y += 8)
        for (let x = rx * 16; x < rx * 16 + 16; x += 4) { sum += lum(x, y); n++; }
      const v = sum / n;
      row += chars[Math.min(9, Math.floor((v - 60) / 12))];
    }
    rows.push(row);
  }
  // exact suspect texel brightness vs average
  const sx = Math.floor(0.554 * c.width), sy = Math.floor(0.548 * c.height);
  let avg = 0, n2 = 0;
  for (let y = 0; y < c.height; y += 4) for (let x = 0; x < c.width; x += 4) { avg += lum(x, y); n2++; }
  return { map: rows.join('\n'), suspect: lum(sx, sy), avg: avg / n2, size: c.width + 'x' + c.height };
});
console.log(out ? out.map : 'not found');
console.log('suspect texel:', out && out.suspect, 'avg:', out && out.avg.toFixed(1), out && out.size);
await browser.close();
server.kill();
process.exit(0);

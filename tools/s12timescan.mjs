// s12 probe 5: scan day fractions, measure the same road patch, find the dark band.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

async function roadPx(file) {
  const b64 = readFileSync(file).toString('base64');
  return await page.evaluate(async (b) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b;
    await img.decode();
    const tmp = document.createElement('canvas');
    tmp.width = img.width; tmp.height = img.height;
    const ctx = tmp.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const W = img.width, H = img.height;
    const d = ctx.getImageData(0, 0, W, H).data;
    let s = 0, n = 0, rs = 0, gs = 0, bs = 0;
    for (let y = Math.floor(H * 0.75); y < H * 0.95; y += 2) for (let x = Math.floor(W * 0.4); x < W * 0.6; x += 2) {
      const i = (y * W + x) * 4;
      s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      rs += d[i]; gs += d[i + 1]; bs += d[i + 2]; n++;
    }
    return { l: +(s / n).toFixed(1), rgb: [rs / n, gs / n, bs / n].map(v => Math.round(v)) };
  }, b64);
}

for (const t of [0.25, 0.3, 0.33, 0.37, 0.42, 0.5, 0.58, 0.63, 0.67, 0.7, 0.75]) {
  await page.goto(`http://localhost:4173/?time=${t}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.evaluate(() => {
    const g = window.__game;
    g.dayNight.time = g.dayNight.time; // lock via URL already
    g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
  });
  await page.waitForTimeout(1200);
  const f = `shots/s12t_${t}.png`;
  await page.screenshot({ path: f });
  const px = await roadPx(f);
  const meta = await page.evaluate(() => {
    const g = window.__game;
    const dn = g.dayNight;
    return { time: +dn.time.toFixed(3), h: +dn.sunHeight.toFixed(2), night: +dn.nightFactor.toFixed(2),
      ground: '#' + (g.city.roadMat ? g.city.roadMat.color.getHexString() : '?') };
  });
  console.log(t, JSON.stringify(px), JSON.stringify(meta));
}
await browser.close(); server.kill(); process.exit(0);

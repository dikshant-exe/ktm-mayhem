// s12 probe 4: bisect the post chain — which pass crushes the shadowed road?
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

const variants = [
  ['all_on', {}],
  ['no_gtao', { gtao: false }],
  ['no_grade', { grade: false }],
  ['no_bloom', { bloom: false }],
  ['no_gtao_no_grade', { gtao: false, grade: false }],
];
for (const [name, off] of variants) {
  await page.goto('http://localhost:4173/', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.evaluate((off) => {
    const g = window.__game;
    g.dayNight.time = 0.5;
    g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
    if (off.gtao) g.post.gtao.enabled = false;
    if (off.grade) g.post.grade.enabled = false;
    if (off.bloom) g.post.bloom.enabled = false;
  }, off);
  await page.waitForTimeout(1500);
  const f = `shots/s12p_${name}.png`;
  await page.screenshot({ path: f });
  console.log(name, JSON.stringify(await roadPx(f)));
}
await browser.close(); server.kill(); process.exit(0);

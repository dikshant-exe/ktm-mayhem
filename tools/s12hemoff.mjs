// s12 probe 8: is hemi functionally dead? Toggle hemi.visible on the dark
// street and measure road + facade pixels.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

async function px(file, u0, v0, u1, v1) {
  const b64 = readFileSync(file).toString('base64');
  return await page.evaluate(async ([b, u0, v0, u1, v1]) => {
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
    for (let y = Math.floor(H * v0); y < H * v1; y += 1) for (let x = Math.floor(W * u0); x < W * u1; x += 1) {
      const i = (y * W + x) * 4;
      s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      rs += d[i]; gs += d[i + 1]; bs += d[i + 2]; n++;
    }
    return { l: +(s / n).toFixed(1), rgb: [rs / n, gs / n, bs / n].map(v => Math.round(v)) };
  }, [b64, u0, v0, u1, v1]);
}

for (const mode of ['hemi_on', 'hemi_off', 'hemi_off_fill1']) {
  await page.goto('http://localhost:4173/?time=0.33', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.evaluate(() => {
    const g = window.__game;
    g.dayNight.cycle = 1e9;
    g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
  });
  await page.waitForTimeout(500);
  await page.evaluate((m) => {
    const g = window.__game;
    const dn = g.dayNight;
    if (window.__s12t) clearInterval(window.__s12t);
    if (m === 'hemi_off') window.__s12t = setInterval(() => { dn.hemi.visible = false; }, 16);
    if (m === 'hemi_off_fill1') window.__s12t = setInterval(() => {
      dn.hemi.visible = false;
      for (const o of g.scene.children) if (o.isDirectionalLight && !o.castShadow) o.intensity = 1.2;
    }, 16);
  }, mode);
  await page.waitForTimeout(900);
  const f = `shots/s12y_${mode}.png`;
  await page.screenshot({ path: f });
  console.log(mode,
    'road', JSON.stringify(await px(f, 0.4, 0.75, 0.6, 0.95)),
    'facade', JSON.stringify(await px(f, 0.0, 0.3, 0.15, 0.5)));
}
await browser.close(); server.kill(); process.exit(0);

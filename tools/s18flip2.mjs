import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4207', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('http://localhost:4207/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.waitForTimeout(500);
const out = await page.evaluate(async () => {
  const A = window.__game.assets;
  await A.init();
  const tex = A._paintedCarTex('sedan', 0xcc4433);
  const cv = tex.image, ctx = cv.getContext('2d');
  const px = ctx.getImageData(0, 0, cv.width, cv.height);
  const col = (c) => { const cs = cv.width / 16; const arr = [];
    for (let band = 0; band < 16; band++) {
      const y0 = Math.floor(band * cs + cs * 0.4), x0 = Math.floor((c + 0.5) * cs);
      const i = (Math.floor(y0) * cv.width + Math.floor(x0)) * 4;
      arr.push(band + ':' + [px.data[i], px.data[i+1], px.data[i+2]].join(','));
    } return arr; };
  return { col7: col(7) };
});
console.log(JSON.stringify(out.col7));
await browser.close(); server.kill(); process.exit(0);

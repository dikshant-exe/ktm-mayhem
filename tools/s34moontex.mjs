import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const PORT = 4266;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const data = await page.evaluate(() => {
  const g = window.__game;
  const cv = g.sky.moonDisc.material.map.image;
  const ctx2 = cv.getContext('2d');
  // sample centre, maria centre, rim
  const px = (x, y) => Array.from(ctx2.getImageData(x, y, 1, 1).data).slice(0, 3);
  return { centre: px(128, 128), mariaUL: px(92, 104), mariaC: px(158, 122), south: px(126, 156), url: cv.toDataURL('image/png') };
});
writeFileSync('shots/s34_moontex.png', Buffer.from(data.url.split(',')[1], 'base64'));
delete data.url;
console.log(JSON.stringify(data));
await browser.close(); server.kill(); process.exit(0);

// Dump painted texture + a classification overlay as PNGs
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const server = spawn('npx', ['vite', 'preview', '--port', '4225', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('http://localhost:4225/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.waitForTimeout(500);
const b64 = await page.evaluate(() => {
  const A = window.__game.assets;
  const tex = A._paintedCarTex('sedan', 0xcc4433);
  const cv = tex.image;
  // overlay: paint cells tinted green outline, glass red outline
  const ctx = cv.getContext('2d');
  const cs = cv.width / 16;
  const mark = (k, color) => {
    const [cx, cy] = k.split(',').map(Number);
    ctx.strokeStyle = color; ctx.lineWidth = 4;
    ctx.strokeRect(cx * cs + 2, cy * cs + 2, cs - 4, cs - 4);
  };
  for (const k of A.carSkins['sedan'].paint) mark(k, '#00ff00');
  for (const k of A.carSkins['sedan'].glass) mark(k, '#ff0066');
  return cv.toDataURL('image/png').split(',')[1];
});
writeFileSync('shots/s18tex.png', Buffer.from(b64, 'base64'));
console.log('saved');
await browser.close(); server.kill(); process.exit(0);

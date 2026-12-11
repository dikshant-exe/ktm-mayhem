// Crop + magnify a region of a screenshot: node tools/cropshot.mjs src.png x y w h out.png
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const [srcPng, x, y, w, h, out] = process.argv.slice(2);
const b64 = readFileSync(srcPng).toString('base64');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: w * 2, height: h * 2 } });
await page.goto('data:text/html,<canvas></canvas>');
await page.evaluate(async ([b64, x, y, w, h]) => {
  const img = new Image();
  img.src = 'data:image/png;base64,' + b64;
  await img.decode();
  const c = document.querySelector('canvas');
  c.width = w * 2; c.height = h * 2;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, x, y, w, h, 0, 0, w * 2, h * 2);
}, [b64, +x, +y, +w, +h]);
await page.screenshot({ path: out, clip: { x: 0, y: 0, width: w * 2, height: h * 2 } });
await browser.close();

// Probe 11: render the generated cloud texture standalone for inspection.
import { chromium } from 'playwright';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 512, height: 300 } });
await page.setContent(`<body style="margin:0;background:#6fa8d8"><canvas id="c" width="512" height="256"></canvas>`);
await page.evaluate(() => {
  const c = document.querySelector('#c');
  const ctx = c.getContext('2d');
  ctx.scale(2, 2);
  // — copy of the cloud texture code from src/sky.js —
  const puff = (x, y, r, topLit = 1) => {
    const g = ctx.createRadialGradient(x, y - r * 0.35 * topLit, r * 0.1, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.4, 'rgba(250,252,255,0.6)');
    g.addColorStop(0.75, 'rgba(206,218,236,0.28)');
    g.addColorStop(1, 'rgba(198,212,232,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  puff(128, 84, 44);
  puff(86, 92, 30, 0.7);
  puff(170, 90, 32, 0.8);
  puff(58, 100, 18, 0.5);
  puff(206, 100, 16, 0.5);
  puff(108, 64, 24);
  puff(146, 62, 20);
  ctx.fillStyle = 'rgba(146,162,188,0.30)';
  ctx.beginPath();
  ctx.ellipse(128, 106, 92, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  const m = ctx.getImageData(0, 0, 256, 128);
  const d = m.data;
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 256; x++) {
      const fx = Math.min(1, Math.min(x, 255 - x) / 26);
      const fy = Math.min(1, Math.min(y, 127 - y) / 14);
      d[(y * 256 + x) * 4 + 3] *= fx * fy;
    }
  }
  ctx.putImageData(m, 0, 0);
});
await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/cloudtex.png' });
await browser.close();
process.exit(0);

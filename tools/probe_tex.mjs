// Render the cloud canvas texture generation code standalone and screenshot it.
import { chromium } from 'playwright';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
await page.goto('data:text/html,<canvas width=512 height=512></canvas>');
await page.evaluate(() => {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  for (const [x, y, r, a] of [[64, 88, 34, 0.30], [118, 72, 40, 0.26], [176, 86, 32, 0.30], [142, 96, 26, 0.20]]) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.5, `rgba(250,251,255,${a * 0.45})`);
    g.addColorStop(1, 'rgba(250,251,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
  }
  const out = document.querySelector('canvas');
  const octx = out.getContext('2d');
  octx.fillStyle = '#3a6a9a';
  octx.fillRect(0, 0, 512, 512);
  octx.imageSmoothingEnabled = false;
  octx.drawImage(c, 0, 0, 512, 256);
});
await page.screenshot({ path: 'shots/probe_tex.png' });
await browser.close();
process.exit(0);

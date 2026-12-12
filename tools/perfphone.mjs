import { chromium, devices } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4204', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['Pixel 5'], viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
await page.goto('http://localhost:4204/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(9000);
const out = await page.evaluate(() => new Promise(res => {
  const g = window.__game;
  const r = g.renderer;
  r.info.autoReset = false;
  r.info.reset();
  let n = 0;
  function frame() {
    if (++n === 3) {
      r.info.autoReset = true;
      return res({ calls: r.info.render.calls, tris: r.info.render.triangles, coarse: matchMedia('(pointer: coarse)').matches, px: r.getPixelRatio() });
    }
    g.post.composer.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}));
console.log('phone-coarse counts:', JSON.stringify(out));
await browser.close(); server.kill(); process.exit(0);

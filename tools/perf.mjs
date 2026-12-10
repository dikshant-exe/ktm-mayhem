// Density + frame-time probe: teleports mid-city, drives, measures rAF dt.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.click('#startBtn');
await page.waitForTimeout(300);
await page.keyboard.press('KeyE'); // enter scooter
await page.waitForTimeout(200);
// Drive around centre for a while
await page.keyboard.down('KeyW');
const stats = await page.evaluate(() => new Promise(res => {
  let n = 0, sum = 0, worst = 0, last = performance.now();
  function frame(t) {
    const dt = t - last; last = t;
    if (n > 10) { sum += dt; worst = Math.max(worst, dt); }
    if (++n > 170) {
      const g = window.__game;
      let ai = 0, near = 0;
      for (const v of g.vehicles.vehicles) {
        if (v.mode === 'ai') { ai++; if (Math.hypot(v.pos.x - g.focus().pos.x, v.pos.z - g.focus().pos.z) < 90) near++; }
      }
      res({ avg: +(sum / (n - 10)).toFixed(1), worst: +worst.toFixed(0), ai, near });
      return;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}));
console.log('FPS stats:', JSON.stringify(stats), 'errors:', errors.length ? errors.join(';') : 'none');
await browser.close(); server.kill(); process.exit(0);

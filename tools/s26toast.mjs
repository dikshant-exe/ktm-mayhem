import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4262', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4262/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const st = await page.evaluate(() => {
  const g = window.__game;
  g.police.onWantedChange(3);
  const t = document.getElementById('toast');
  const cs = getComputedStyle(t);
  const r = t.getBoundingClientRect();
  return { text: t.textContent, cls: t.className, opacity: cs.opacity, display: cs.display,
           rect: { x: r.x, y: r.y, w: r.width, h: r.height }, zIndex: cs.zIndex,
           color: cs.color, fontSize: cs.fontSize };
});
console.log(JSON.stringify(st, null, 1));
await page.screenshot({ timeout: 180000, path: 'shots/s26t_toast.png' });
await browser.close(); server.kill(); process.exit(0);

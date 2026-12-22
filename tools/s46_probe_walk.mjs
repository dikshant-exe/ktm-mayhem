// s46: is walking broken ONLY near spawn? Teleport to road centre & walk.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4188', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
await page.goto('http://localhost:4188/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(500);
async function walkTest(x, z, label) {
  const r = await page.evaluate(([x, z]) => {
    const g = window.__game; const f = g.focus();
    f.pos.set(x, f.pos.y, z);
    return [f.pos.x, f.pos.z];
  }, [x, z]);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(2500);
  const p = await page.evaluate(() => { const f = window.__game.focus(); return [f.pos.x, f.pos.z]; });
  await page.keyboard.up('KeyW');
  const d = Math.hypot(p[0] - r[0], p[1] - r[1]);
  console.log(label, 'from', r, '->', p, 'moved', d.toFixed(1), 'm');
}
await walkTest(0, 0, 'road origin');
await walkTest(23, 44.5, 'spawn');
await walkTest(-46, -20, 'road -46');
await walkTest(23, 44.5, 'spawn again');
process.exit(0);

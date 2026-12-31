// s95: rain-road black attribution — same rain pose, render once through the
// composer (GTAO chain) and once straight through renderer.render, sample the
// same road/facade pixels from each. If raw is bright and composer black,
// the crush lives in the post chain.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import { readFileSync, mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
for (let i = 0; i < 150; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  window.__pumpHidden = (n) => {
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(n);
    g.renderer.render = real;
  };
});
await page.evaluate(() => window.__pumpHidden(30));

await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 44, y: 0, z: -44 }, Math.PI);
  g.monsoon.state = 'rain'; g.monsoon.timer = 99999; g.monsoon.rain = 1;
  window.__setPaused(false);
  window.__pumpHidden(600);
  g.dayNight.time = 14 / 24;
  window.__pumpHidden(8);
  window.__setPaused(true);
  // park the loop so the screenshot shows exactly the frame we render next
  window.__pump(1);
});

const PIX = [[640, 690], [640, 560], [640, 500], [900, 500], [640, 400]];

async function shotAndSample(name) {
  const path = `shots/s95_ao_${name}.png`;
  await page.screenshot({ path, timeout: 45000 });
  const png = PNG.sync.read(readFileSync(path));
  return PIX.map(([px, py]) => {
    const i = (png.width * py + px) << 2;
    return `${px},${py}:${png.data[i]},${png.data[i + 1]},${png.data[i + 2]}`;
  });
}

// 1. composer frame (what the loop renders)
const a = await shotAndSample('composer');

// 2. raw render, no post chain
await page.evaluate(() => {
  const g = window.__game;
  g.__realRender = g.__realRender || g.renderer.render.bind(g.renderer);
  g.renderer.render(g.scene, g.camera);
});
const b = await shotAndSample('raw');

console.log('composer:', a.join('  '));
console.log('raw     :', b.join('  '));
console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close();
server.kill();
process.exit(0);

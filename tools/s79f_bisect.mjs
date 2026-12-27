// s79f: bisect the mint band — hide each scene child, diff band brightness.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
const PORT = 4494;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 200)));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(30);
  g.renderer.render = real;
  window.__kids = g.scene.children.map((c, i) => ({ i, name: c.name || c.type, isSprite: !!c.isSprite, isLight: !!c.isLight }));
});
const kids = await page.evaluate(() => window.__kids);
console.log('children:', kids.map(k => `${k.i}:${k.name}${k.isSprite ? '(sprite)' : ''}`).join(' '));

function bandMean(buf) {
  const png = PNG.sync.read(buf);
  let sum = 0, n = 0;
  for (let y = 455; y < 525; y += 2)
    for (let x = 150; x < 1130; x += 4) {
      const i = (y * 1280 + x) * 4;
      sum += png.data[i] + png.data[i + 1] + png.data[i + 2];
      n += 3;
    }
  return sum / n;
}
async function shot() {
  await page.evaluate(() => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(0, 1.7, -225);
    cam.lookAt(0, 40, -700);
    g.renderer.render(g.scene, cam);
  });
  return page.screenshot();
}
const baseBuf = await shot();
const base = bandMean(baseBuf);
console.log('baseline band mean', base.toFixed(1));
for (const k of kids) {
  if (k.isLight) continue;
  const st = await page.evaluate((i) => {
    const g = window.__game;
    const c = g.scene.children[i];
    const v = c.visible;
    c.visible = false;
    return v;
  }, k.i);
  const m = bandMean(await shot());
  await page.evaluate((i) => { window.__game.scene.children[i].visible = true; }, k.i);
  console.log(`${k.name}: ${m.toFixed(1)} (delta ${(m - base).toFixed(1)})`);
}
await browser.close(); server.kill(); process.exit(0);

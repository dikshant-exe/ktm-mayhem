// s79i: definitive — hide outer ring / ridge in separate runs, verify, shoot.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4491;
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
for (let i = 0; i < 90; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
const variants = [
  { name: 'full', hide: 'none' },
  { name: 'noouter', hide: 'outer' },
  { name: 'noridge', hide: 'ridge' },
  { name: 'noouter_noridge', hide: 'both' },
];
for (const v of variants) {
  await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
  for (let i = 0; i < 90; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(600);
  const res = await page.evaluate((hide) => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(40);
    g.renderer.render = real;
    let ridge = null, outer = null;
    g.scene.traverse((o) => {
      if (o.name === 'ridgeField') ridge = o;
      if (o.userData && o.userData.probe === 'outer') outer = o;
    });
    if ((hide === 'outer' || hide === 'both') && outer) outer.visible = false;
    if ((hide === 'ridge' || hide === 'both') && ridge) ridge.visible = false;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(0, 1.7, -225);
    cam.lookAt(0, 40, -700);
    g.renderer.render(g.scene, cam);
    return { ridgeHidden: ridge ? !ridge.visible : 'notfound', outerHidden: outer ? !outer.visible : 'notfound' };
  }, v.hide);
  console.log(v.name, JSON.stringify(res));
  await page.screenshot({ path: `shots/s79i_${v.name}.png` });
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);

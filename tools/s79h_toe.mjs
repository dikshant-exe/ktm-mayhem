// s79h: toe-haze battery — kills/variations of the valley-haze band term.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const SRC = 'src/ridgefield.js';
const ORIG = readFileSync(SRC, 'utf8');

const VAR = [
  { name: 'base', from: null },
  { name: 'novalley', from: 'hz *= 1.32 - 0.78 * clamp(y / 260.0, 0.0, 1.0);', to: 'hz *= 1.0;' },
  { name: 'softvalley', from: 'hz *= 1.32 - 0.78 * clamp(y / 260.0, 0.0, 1.0);', to: 'hz *= 1.08 - 0.16 * clamp(y / 260.0, 0.0, 1.0);' },
  { name: 'nobaseband', from: 'float bandK = 0.55 + 0.45 * smoothstep(540.0, 800.0, rBand);', to: 'float bandK = 1.0;' },
  { name: 'noairlift', from: 'hz *= mix(1.0, 1.0 + airK * (0.55 + 0.30 * lowSun) * flank * uDayK, hbK);', to: ';' },
];
const PORT = 4492;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
const POSES = [
  { name: 'street', ex: 0, ey: 1.7, ez: -225, tx: 0, ty: 40, tz: -700 },
  { name: 'high', ex: 0, ey: 40, ez: -225, tx: 0, ty: 10, tz: -700 },
];
for (const v of VAR) {
  if (v.from) writeFileSync(SRC, ORIG.includes(v.from) ? ORIG.replace(v.from, v.to) : ORIG);
  const build = spawn('npx', ['vite', 'build'], { stdio: 'pipe', cwd: process.cwd() });
  await new Promise(r => build.on('exit', r));
  for (const pose of POSES) {
    await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
    for (let i = 0; i < 90; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
    await page.evaluate(() => document.querySelector('#startBtn')?.click());
    await page.waitForTimeout(600);
    await page.evaluate(() => {
      const g = window.__game;
      g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
      const real = g.renderer.render.bind(g.renderer);
      g.renderer.render = () => {};
      window.__pump(40);
      g.renderer.render = real;
    });
    await page.evaluate((p) => {
      const g = window.__game;
      const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
      cam.position.set(p.ex, p.ey, p.ez);
      cam.lookAt(p.tx, p.ty, p.tz);
      g.renderer.render(g.scene, cam);
    }, pose);
    await page.screenshot({ path: `shots/s79h_${v.name}_${pose.name}.png` });
    console.log(v.name, pose.name, errors[0] || ''); errors.length = 0;
  }
}
writeFileSync(SRC, ORIG);
console.log('DONE (restored)');
await browser.close(); server.kill(); process.exit(0);

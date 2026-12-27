// s79c stripe attribution: patch ridgefield shader term-by-term, rebuild,
// shoot the street mountain view, restore. Which kill cleans the pale band?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const SRC = 'src/ridgefield.js';
const ORIG = readFileSync(SRC, 'utf8');

const KILLS = [
  { name: 'base', patch: null },
  { name: 'noterrace', from: 'float fieldK = max(plainK, terraceK * terraceMelt);', to: 'float fieldK = plainK;' },
  { name: 'nofield', from: 'if (fieldK > 0.02) {', to: 'if (false) {' },
  { name: 'noterracemelt_on', from: 'float terraceMelt = 1.0 - smoothstep(110.0, 240.0, dist);', to: 'float terraceMelt = 1.0;' },
  { name: 'nodry', from: 'smoothstep(0.58, 0.78, dryN)', to: '0.0' },
  { name: 'noscrub', from: 'alb = mix(alb, vec3(0.268, 0.286, 0.208), scrubG * 0.5);', to: ';' },
];

const PORT = 4497;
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
  { name: 'street', ex: 0, ey: 1.7, ez: -225, tx: 0, ty: 90, tz: -800 },
  { name: 'closeup', ex: 0, ey: 220, ez: -500, tx: 0, ty: 260, tz: -950 },
];

for (const k of KILLS) {
  if (k.patch) writeFileSync(SRC, ORIG.replace(k.from, k.to));
  const build = spawn('npx', ['vite', 'build'], { stdio: 'pipe', cwd: process.cwd() });
  await new Promise(r => build.on('exit', r));
  for (const pose of POSES) {
    await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
    for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
    await page.evaluate(() => document.querySelector('#startBtn')?.click());
    await page.waitForTimeout(800);
    await page.evaluate(() => {
      const g = window.__game;
      g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
      const real = g.renderer.render.bind(g.renderer);
      g.renderer.render = () => {};
      window.__pump(60);
      g.renderer.render = real;
      const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
      window.__cam = cam;
    });
    await page.evaluate((p) => { window.__cam.position.set(p.ex, p.ey, p.ez); window.__cam.lookAt(p.tx, p.ty, p.tz); }, pose);
    await page.evaluate(() => { const g = window.__game; g.renderer.render(g.scene, window.__cam); });
    await page.screenshot({ path: `shots/s79c_${k.name}_${pose.name}.png` });
    console.log(k.name, pose.name, errors[0] || ''); errors.length = 0;
  }
}
writeFileSync(SRC, ORIG);
console.log('DONE (source restored)');
await browser.close(); server.kill(); process.exit(0);

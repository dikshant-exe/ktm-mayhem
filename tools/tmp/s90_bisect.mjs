// s90: bisect the no_everything compile failure. Cumulative kill groups.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4643;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
let err = '';
page.on('console', m => { if (m.type() === 'error') err += ' | ' + m.text().slice(0, 200); });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = []; window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(30);
  window.__setPaused(true);
  g.renderer.render = real;
  const mesh = g.scene.getObjectByName('ridgeField');
  window.__origFS = mesh.material.fragmentShader;
  window.__G = {
    A: [
      ['snowK *= patchK;', 'snowK *= 1.0;'],
      ['float snowGate = snowK * (1.0 - far2 * 0.55);', 'float snowGate = 0.0;'],
      ['float snowTexK = snowK * (1.0 - far * 0.25);', 'float snowTexK = 0.0;'],
    ],
    B: [
      ['float stratK = ', 'float stratK___unused = '],
      ['alb = mix(alb, alb * vec3(0.55, 0.60, 0.66), stratK * 0.9 * noonK);',
       'alb = mix(alb, alb * vec3(0.55, 0.60, 0.66), 0.0);'],
    ],
    C: [
      ['alb *= mix(vec3(1.0), vec3(geoB * 1.06, geoB, geoB * 0.90), giantBand * (1.0 - snowK * 0.75));',
       'alb *= mix(vec3(1.0), vec3(geoB * 1.06, geoB, geoB * 0.90), 0.0);'],
      ['col *= mix(1.0, 0.84 + pat * 0.30, 0.5);', 'col *= 1.0;'],
    ],
  };
  window.__apply = (names) => {
    const g = window.__game;
    const mesh = g.scene.getObjectByName('ridgeField');
    let fs = window.__origFS;
    for (const n of names) for (const [a, b] of window.__G[n]) fs = fs.split(a).join(b);
    mesh.material.fragmentShader = fs;
    mesh.material.needsUpdate = true;
    window.__pump(2);
    return 'ok';
  };
});
for (const names of [['A'], ['A', 'B'], ['A', 'B', 'C']]) {
  err = '';
  const r = await page.evaluate((n) => window.__apply(n), names);
  console.log(names.join('+'), r, err || 'clean');
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);

// s97 p2: correct facing (player looks -z at oncoming dir=+1 lane), mesh-position
// motion metrics, per-member axis/along tracking across junctions, framed shots.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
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

await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 5.5, y: 0, z: -20 }, Math.PI); // face -z, oncoming lane
  g.monsoon.state = 'dry'; g.monsoon.rain = 0;
  window.__setPaused(false);
  g.dayNight.time = 14 / 24;
  window.__pumpHidden(120);
});

// spawn + re-place convoy on x=0 N-S road, leader 25m south of the player
// so tempos drive toward (-z past) the camera... dir=1 lane x=-2.6, heading +z.
// For an ONCOMING view we want heading toward the player: put convoy north,
// heading -z => dir=-1, lane x = +2.6. Leader z = -55 (35m north of player).
await page.evaluate(() => {
  const g = window.__game;
  g.swarm._spawn();
  g.swarm.convoy.forEach((v, i) => v.placeOn('z', -1, 0, -50 + i * 9));
  window.__pumpHidden(1);
});
const track = async (label) => {
  const s = await page.evaluate(() => {
    const g = window.__game;
    return g.swarm.convoy.map(v => {
      const p = v.mesh.position;
      return { x: +p.x.toFixed(1), z: +p.z.toFixed(1), axis: v.axis, along: +v.along.toFixed(1) };
    });
  });
  console.log(label, JSON.stringify(s));
  return s;
};
await track('t0');

const shoot = async (name) => {
  await page.evaluate(() => { window.__setPaused(true); window.__pump(2); });
  await page.screenshot({ path: `shots/s97b_${name}.png`, timeout: 45000 });
  await page.evaluate(() => window.__setPaused(false));
};

// approach shot: convoy 25-70m out, driving toward camera
await page.evaluate(() => window.__pumpHidden(240));
await track('t4s');
await shoot('approach');

// 8 more seconds: have they crossed the first junction (z=-46) and turned?
await page.evaluate(() => window.__pumpHidden(480));
const t12 = await track('t12s');
await shoot('later');
console.log('AXES at t12:', t12.map(v => v.axis).join(','));

console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close(); server.kill(); process.exit(0);

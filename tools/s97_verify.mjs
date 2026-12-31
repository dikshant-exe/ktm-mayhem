// s97 verify: after the noTurn+mutual-brake+proximity-announce fix, does the
// parade stay a procession? Does the toast fire near the player?
// NOTE (s97 harness lesson): 1 pump frame ~= 0.05 s of sim (main.js dt clamp).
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
  g.player.placeAt({ x: 5.5, y: 0, z: -20 }, 0); // face +z, oncoming dir=-1 lane
  g.monsoon.state = 'dry'; g.monsoon.rain = 0;
  window.__setPaused(false);
  g.dayNight.time = 14 / 24;
  window.__pumpHidden(120);
  g.swarm.onSwarm = () => { window.__announced = true; };
  g.swarm._spawn();
  // leader 60m south of the player heading -z (toward them), 9 m line behind
  g.swarm.convoy.forEach((v, i) => v.placeOn('z', -1, 0, 40 - i * 9));
  window.__announced = false;
});

const track = async (label) => {
  const s = await page.evaluate(() => {
    const g = window.__game;
    return {
      announced: window.__announced,
      n: g.swarm.convoy.length,
      members: g.swarm.convoy.map(v => ({ axis: v.axis, dir: v.dir, along: +v.along.toFixed(0) })),
    };
  });
  console.log(label, JSON.stringify(s));
  return s;
};

const shoot = async (name) => {
  await page.evaluate(() => { window.__setPaused(true); window.__pump(2); });
  await page.screenshot({ path: `shots/s97v_${name}.png`, timeout: 45000 });
  await page.evaluate(() => window.__setPaused(false));
};

// approach: leader ~35m out, whole line in view
await page.evaluate(() => window.__pumpHidden(50));
await track('t2.5s');
await shoot('approach');

// passing the camera: leader just beside the player
await page.evaluate(() => window.__pumpHidden(20));
await shoot('passing');

// 40s of sim: multiple junction crossings — axes must all still be z, order kept
await page.evaluate(() => window.__pumpHidden(800));
const t42 = await track('t42s');
console.log('ALL-Z:', t42.members.every(m => m.axis === 'z' && m.dir === -1));

// night shot: re-place a fresh convoy for a clean mid-street pose
await page.evaluate(() => {
  const g = window.__game;
  g.dayNight.time = 20.5 / 24;
  g.swarm._spawn();
  g.swarm.convoy.forEach((v, i) => v.placeOn('z', -1, 0, 30 - i * 9));
  window.__pumpHidden(50);
});
await shoot('night');

console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close(); server.kill(); process.exit(0);

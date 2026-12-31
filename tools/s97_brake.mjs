// s97: why is the convoy frozen? instrument swarm.update + per-member brake state
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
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
  g.player.placeAt({ x: 5.5, y: 0, z: -20 }, 0);
  g.monsoon.state = 'dry'; g.monsoon.rain = 0;
  window.__setPaused(false);
  g.dayNight.time = 14 / 24;
  window.__pumpHidden(60);
  g.swarm._spawn();
  g.swarm.convoy.forEach((v, i) => v.placeOn('z', -1, 0, 40 - i * 9));
  window.__swarmSteps = 0;
  const orig = g.swarm.update.bind(g.swarm);
  g.swarm.update = (...a) => { window.__swarmSteps++; return orig(...a); };
});
for (let k = 0; k < 6; k++) {
  const s = await page.evaluate(() => {
    const g = window.__game;
    window.__pumpHidden(20);
    return {
      steps: window.__swarmSteps,
      paused: window.__pausedState ?? null,
      members: g.swarm.convoy.map(v => ({
        along: +v.along.toFixed(1), sp: +v.speed.toFixed(1), braking: !!v.braking,
        stop: +v.stopTimer.toFixed(2), axis: v.axis, dir: v.dir, next: +v.next.toFixed(1),
      })),
    };
  });
  console.log(`t+${(k + 1) * 20}f`, JSON.stringify(s));
}
console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close(); server.kill(); process.exit(0);

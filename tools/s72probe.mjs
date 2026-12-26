// s72 probe: where does a freshly spawned parked tempo actually end up?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4495;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) {
  try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); }
}
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.addInitScript(() => {
  let t = 0;
  performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => {
    for (let i = 0; i < n; i++) {
      const q = cbs.splice(0);
      if (!q.length) break;
      for (const cb of q) cb(t);
    }
  };
});
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) {
  if (await page.evaluate(() => !!window.__game).catch(() => false)) break;
  await page.waitForTimeout(2000);
}
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

const info = await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.police.wanted = 0;
  const before = g.vehicles.vehicles.length;
  const v = window.__spawnKind('tempo');
  v.parkAt(new g.THREE.Vector3(43.8, 0, 10), 0);
  const snap = () => ({
    pos: v.pos.toArray().map(n => +n.toFixed(2)),
    mesh: v.mesh.position.toArray().map(n => +n.toFixed(2)),
    visible: v.mesh.visible, inScene: !!v.mesh.parent, parent: v.mesh.parent?.type,
  });
  const s0 = snap();
  window.__pump(2);
  const s2 = snap();
  window.__pump(58);
  const s60 = snap();
  // any other vehicles near (44,10)?
  const near = g.vehicles.vehicles
    .filter(o => Math.abs(o.pos.x - 44) < 12 && Math.abs(o.pos.z - 10) < 12)
    .map(o => ({ kind: o.kind, mode: o.mode, p: o.pos.toArray().map(n => +n.toFixed(1)) }));
  return { before, after: g.vehicles.vehicles.length, s0, s2, s60, near };
});
console.log(JSON.stringify(info, null, 1));
await browser.close(); server.kill(); process.exit(0);

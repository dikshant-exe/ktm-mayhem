// s72: fresh-eyes sweep. Carry items from s71b (pastry case head-on ~4m,
// tempo side profile close, ped clothing contrast at distance) + scenes not
// recently judged (night intersection, city-edge haze vs mountains, market row).
// Frozen-frame custom camera; road-coordinate poses (multiples of SPACING=46).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4494;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) {
  try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); }
}
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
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

const shots = JSON.parse(process.argv[2] || '[]');
for (const s of shots) {
  await page.goto(`http://localhost:${PORT}/?time=${s.time}`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) {
    if (await page.evaluate(() => !!window.__game).catch(() => false)) break;
    await page.waitForTimeout(2000);
  }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  await page.evaluate((t) => {
    const g = window.__game;
    window.__s72tempo = t.tempo;
    g.monsoon.timer = 99999; g.monsoon.rain = 0;
    g.police.wanted = 0;
    if (window.__s72tempo) {
      // deterministic tempo for the side-profile carry pose
      const v = window.__spawnKind('tempo');
      v.parkAt(new g.THREE.Vector3(window.__s72tempo[0], 0, window.__s72tempo[1]), window.__s72tempo[2]);
    }
  }, { tempo: s.tempo });
  // stub renderer during the warm pumps (s69), then unstub
  await page.evaluate(() => {
    const g = window.__game;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(60);
    g.renderer.render = real;
  });
  const diag = await page.evaluate(({ ex, ey, ez, tx, ty, tz }) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(ex, ey, ez);
    cam.lookAt(tx, ty, tz);
    cam.updateMatrixWorld(true);
    window.__applyFog(g.dayNight.time);
    const last = g.vehicles.vehicles.slice(-1).map(v => {
      const w = new g.THREE.Vector3();
      v.mesh.getWorldPosition(w);
      return { kind: v.kind, mode: v.mode, pos: v.pos.toArray().map(n => +n.toFixed(2)),
        mesh: w.toArray().map(n => +n.toFixed(2)),
        vis: v.mesh.visible, proj: w.project(cam).toArray().map(n => +n.toFixed(3)) };
    });
    g.renderer.render(g.scene, cam);
    return { count: g.vehicles.vehicles.length, last };
  }, s);
  if (s.tempo) console.log('DIAG', JSON.stringify(diag));
  await page.waitForTimeout(150); // present WITHOUT pumping (s70 trap)
  await page.screenshot({ path: `shots/${s.name}.png`, timeout: 120000 });
  console.log('shot', s.name, errors[0] || '');
  errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);

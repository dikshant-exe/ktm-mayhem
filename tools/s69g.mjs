// s69g: two last shots — a racing rival frozen IN-evaluate (zero drift), and
// the night cruiser with cruisers retired first (s69f spawn hit the cap).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4473;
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
    let done = 0;
    for (let i = 0; i < n; i++) {
      const q = cbs.splice(0);
      if (!q.length) break;
      for (const cb of q) cb(t);
      done++;
    }
    return done;
  };
});

await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) {
  if (await page.evaluate(() => !!window.__game).catch(() => false)) break;
  await page.waitForTimeout(2000);
  if (i % 10 === 9) console.log('waiting for __game...', i);
}
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  window.__realRender = g.renderer.render.bind(g.renderer);
  window.__stub = () => { g.renderer.render = () => {}; };
  window.__unstub = () => { g.renderer.render = window.__realRender; };
  window.__stub();
  window.__froze = (px, py, pz, tx, ty, tz, fov) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov || 55, 16 / 9, 0.05, 4000);
    cam.position.set(px, py, pz);
    cam.lookAt(tx, ty, tz);
    cam.updateMatrixWorld(true);
    window.__applyFog(0.5);
    window.__unstub();
    g.renderer.render(g.scene, cam);
    window.__stub();
  };
});
const shot = async (name) => {
  await page.waitForTimeout(80);
  await page.screenshot({ path: `shots/${name}.png`, timeout: 20000 });
  console.log('shot', name, errors[0] || '');
};

// ============ 1. RIVAL RACING (frozen in-evaluate) ============
const rival = await page.evaluate(() => {
  const g = window.__game;
  g.police.wanted = 0;
  for (const c of [...g.police.cruisers]) { try { g.police._retireCruiser(c); } catch {} }
  const gate = g.races.ring.position;
  // race needs driving=true and player inside the ring; use the player car
  window.__giveCar();
  const p = g.state.vehicle;
  p.pos.set(gate.x, 0, gate.z);
  p.mesh.position.copy(p.pos);
  let waited = 0;
  while (g.races.state !== 'racing' && waited < 400) { window.__pump(5); waited += 5; }
  for (let i = 0; i < 60 && g.races.state === 'racing'; i++) window.__pump(5); // rivals get away
  const rv = g.races.rivals[0];
  if (!rv) return { racing: g.races.state, none: true };
  rv.mesh.updateMatrixWorld(true);
  const fw = new g.THREE.Vector3(Math.sin(rv.heading), 0, Math.cos(rv.heading));
  // rear-quarter chase cam, rendered in THIS tick so the rival can't drift
  window.__froze(rv.pos.x - fw.x * 8 + fw.z * 2.5, 2.1, rv.pos.z - fw.z * 8 - fw.x * 2.5,
    rv.pos.x + fw.x * 8, 0.9, rv.pos.z + fw.z * 8, 52);
  return {
    racing: g.races.state, cp: rv.cpIdx,
    x: rv.pos.x, z: rv.pos.z, h: rv.heading,
  };
});
console.log('rival state:', JSON.stringify(rival));
await shot('s69g_rival_race');
await page.evaluate(() => { window.__unstub(); window.__pump(1); window.__stub(); });
await shot('s69g_rival_live');

// ============ 2. NIGHT CRUISER (cap cleared) ============
const nc = await page.evaluate(() => {
  const g = window.__game;
  g.dayNight.time = 0.94;
  g.police.wanted = 0;
  if (g.races.state === 'racing' || g.races.state === 'countdown') {
    g.races._cleanupRivals();
    if (g.races._finish) g.races._finish();
  }
  g.state.driving = false;
  if (g.state.vehicle) { g.state.vehicle.mode = 'parked'; g.state.vehicle = null; }
  const pv = g.player.pos;
  pv.set(0, 0, -20);
  for (const c of [...g.police.cruisers]) { try { g.police._retireCruiser(c); } catch {} }
  g.police.addCrime(2);
  const c = g.police._spawnCruiser(pv);
  if (c) {
    c.pos.set(pv.x + 2.5, 0, pv.z + 12);
    c.heading = 0;
    c.speed = 0; c.vel.set(0, 0, 0);
    c.mesh.position.copy(c.pos);
    c.mesh.rotation.y = 0;
  }
  return c ? { x: c.pos.x, z: c.pos.z, px: pv.x, pz: pv.z } : null;
});
console.log('night cruiser:', JSON.stringify(nc));
if (nc) {
  await page.evaluate((c) => {
    // player-eye view from behind/side: cruiser ahead in the torch+streetlight mix
    window.__froze(c.px, 1.6, c.pz - 5.5, c.x, 1.0, c.z, 55);
  }, nc);
  await shot('s69g_night_cruiser');
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

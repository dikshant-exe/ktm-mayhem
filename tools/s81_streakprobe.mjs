// s81: identify the magenta streak in s80_golden — raycast through the pixel.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4511;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message.slice(0, 200)));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/?time=0.70`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const out = await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(30);
  g.renderer.render = real;
  const cam = new g.THREE.PerspectiveCamera(55, 16 / 9, 0.05, 4000);
  cam.position.set(-46, 1.7, -30);
  cam.lookAt(-46, 2.2, -90);
  cam.updateMatrixWorld();
  const ndc = new g.THREE.Vector2(0.5, 1 - (205 / 720) * 2);
  const rc = new g.THREE.Raycaster();
  rc.setFromCamera(ndc, cam);
  const hits = rc.intersectObjects(g.scene.children, true)
    .filter(h => h.object.visible !== false && h.object.isMesh);
  const report = [];
  for (const h of hits.slice(0, 6)) {
    const m = h.object.material;
    report.push({
      dist: +h.distance.toFixed(1),
      pt: h.point.toArray().map(v => +v.toFixed(1)),
      matType: m && m.type,
      matColor: m && m.color ? m.color.getHexString() : null,
      emissive: m && m.emissive ? m.emissive.getHexString() : null,
      matUuid: m && m.uuid.slice(0, 8),
      name: h.object.name || '(unnamed)',
    });
  }
  // Also: what does nightFactor read at this time? And which dial list owns
  // the magenta material?
  const mag = report.find(r => r.matColor && /d1|fb/.test(r.matColor));
  let owner = null;
  if (mag) {
    const u = mag.matUuid;
    const inList = (name) => {
      const list = name === 'shopSignMats' ? (window.__shopSignMats || g.shopSignMats || []) : g.city[name];
      return list ? list.some(m => m.uuid === u) : 'n/a';
    };
    owner = {
      neonMats: inList('neonMats'),
      neonTrimMats: inList('neonTrimMats'),
      signMatsList: inList('signMatsList'),
      shopSignMats: inList('shopSignMats'),
    };
  }
  return { report: report.slice(0, 4), owner, night: g.dayNight ? { nf: g.dayNight.nightFactor, ls: g.dayNight.loadshedding } : null };
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);

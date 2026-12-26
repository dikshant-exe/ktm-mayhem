// s71c: night void probe — live hemi/sun/lamp state at t=0.95 + lamp census
// near the west-road pose, plus a second night shot closer to Thamel centre.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4495;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) {
  try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); }
}
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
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
await page.goto(`http://localhost:${PORT}/?time=0.95`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) {
  if (await page.evaluate(() => !!window.__game).catch(() => false)) break;
  await page.waitForTimeout(2000);
}
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(60);
  g.renderer.render = real;
});
const state = await page.evaluate(() => {
  const g = window.__game;
  const d = g.dayNight;
  return {
    time: d.time, night: d.nightFactor, powerOn: d.powerOn, loadshed: d.loadshedding,
    hemiI: g.scene.children.find(o => o.isHemisphereLight)?.intensity,
    hemiC: g.scene.children.find(o => o.isHemisphereLight)?.color.getHexString(),
    hemiG: g.scene.children.find(o => o.isHemisphereLight)?.groundColor.getHexString(),
    sunI: g.scene.children.filter(o => o.isDirectionalLight).map(l => ({ i: l.intensity, c: l.color.getHexString() })),
    // lamps: additive pool quads near the pose
    lampsNear: (() => {
      let n = 0; const pts = [];
      g.scene.traverse(o => {
        if (o.material && o.material.userData && o.material.userData.lampPool) { n++; }
      });
      return n;
    })(),
    lampsTotal: (() => {
      let n = 0;
      g.scene.traverse(o => { if (o.material && o.material.isMeshBasicMaterial && o.material.transparent) n++; });
      return n;
    })(),
    rendererToneMappingExposure: g.renderer.toneMappingExposure,
  };
});
console.log(JSON.stringify(state, null, 1));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

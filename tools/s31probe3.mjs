import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4242', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto('http://localhost:4242/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const r = await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find(v => v && !v.wrecked && v.kind !== 'scooter');
  v.takeDamage(999);
  for (let i = 0; i < 40; i++) g.explosions.update(1 / 30, g.camera.quaternion);
  const smoke = g.explosions.active.filter(e => e.mesh && e.mesh.geometry && e.mesh.geometry.type === 'PlaneGeometry');
  const info = smoke.map(s => {
    const wp = s.mesh.position.toArray().map(n => +n.toFixed(1));
    const sp = wp ? s.mesh.position.clone().project(g.camera) : null;
    return {
      wp, scale: +s.mesh.scale.x.toFixed(1),
      opacity: +s.mesh.material.opacity.toFixed(2),
      visible: s.mesh.visible,
      inScene: !!s.mesh.parent,
      ndc: sp ? [+sp.x.toFixed(2), +sp.y.toFixed(2), +sp.z.toFixed(2)] : null,
      blending: s.mesh.material.blending,
      mapOK: !!s.mesh.material.map,
    };
  });
  return info;
});
console.log(JSON.stringify(r, null, 1));
await browser.close(); server.kill(); process.exit(0);

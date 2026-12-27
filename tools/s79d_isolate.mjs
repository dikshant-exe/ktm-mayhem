// s79d: isolate the pale band — full scene vs ground hidden vs ridge hidden,
// plus a column profile through the band.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4496;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 200)));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

const variants = [
  { name: 'full', fn: `() => {}` },
  { name: 'noground', fn: `() => { const g=window.__game; g.scene.traverse(o=>{ if(o.isMesh && o.material && !Array.isArray(o.material) && o.name!=='ridgeField'){ o.userData.__v=o.visible; if(o.geometry && o.geometry.attributes && o.geometry.boundingSphere && o.geometry.boundingSphere.radius<3000) o.visible=false; } }); }` },
  { name: 'noridge', fn: `() => { const g=window.__game; const r=g.scene.getObjectByName('ridgeField'); r.visible=false; }` },
];
for (const v of variants) {
  await page.evaluate(() => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(30);
    g.renderer.render = real;
  });
  await page.evaluate(v.fn);
  await page.evaluate(() => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(0, 1.7, -225);
    cam.lookAt(0, 90, -800);
    g.renderer.render(g.scene, cam);
    window.__snap = cam;
  });
  await page.screenshot({ path: `shots/s79d_${v.name}.png` });
  if (v.name === 'full') {
    // column profile x=640, y 380..470
    const prof = await page.evaluate(async () => {
      const g = window.__game;
      const gl = g.renderer.getContext();
      const w = 1280, h = 720;
      const px = new Uint8Array(w * 4);
      const rows = {};
      for (const y of [235, 250, 265, 280, 295, 310, 325, 340, 355]) {
        gl.readPixels(0, y - 1, w, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const p = px[640 * 4];
        rows[y] = [px[640 * 4], px[640 * 4 + 1], px[640 * 4 + 2]];
      }
      return rows;
    });
    console.log('profile(full)', JSON.stringify(prof));
  }
  console.log('shot', v.name);
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);

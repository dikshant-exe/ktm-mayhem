// s88: raycast the ridge mesh through the aerial cam's cream-region pixels;
// report rBand/y/frontBody/giantBand/steep per hit so the gate miss is term-level.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4659;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  let tt = 0;
  performance.now = () => { tt += 16.7; return tt; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(tt); } };
});
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(30);
  window.__setPaused(true);
  g.renderer.render = real;
  window.__setpose = () => {
    const g = window.__game;
    window.__setPaused(false);
    g.dayNight.time = 0.5;
    window.__pump(8);
    window.__setPaused(true);
  };
  window.__ray = () => {
    const g = window.__game;
    g.camera.position.set(60, 190, -80);
    g.camera.lookAt(0, 60, -760);
    g.camera.updateMatrixWorld();
    g.camera.fov = 62; g.camera.aspect = 1280 / 720; g.camera.updateProjectionMatrix();
    const rc = new g.THREE.Raycaster();
    const out = [];
    for (const [px, py] of [[400, 480], [640, 480], [900, 480], [400, 560], [640, 560], [900, 560], [640, 300], [640, 380]]) {
      const ndc = new g.THREE.Vector2((px / 1280) * 2 - 1, -(py / 720) * 2 + 1);
      rc.setFromCamera(ndc, g.camera);
      const hits = rc.intersectObject(g.sky.field.mesh, false);
      if (hits.length) {
        const p = hits[0].point;
        const rB = Math.hypot(p.x, p.z);
        const gb = Math.min(1, Math.max(0, (rB - 600) / 120));
        const fb = (1 - gb) * Math.min(1, Math.max(0, (p.y - 10) / 30)) * (1 - Math.min(1, Math.max(0, (p.y - 150) / 70)));
        out.push({ px, py, x: p.x.toFixed(0), y: p.y.toFixed(0), z: p.z.toFixed(0), rB: rB.toFixed(0), gb: gb.toFixed(2), fb: fb.toFixed(2) });
      } else out.push({ px, py, miss: true });
    }
    return out;
  };
});
await page.evaluate(() => window.__setpose());
console.log(JSON.stringify(await page.evaluate(() => window.__ray()), null, 1));
await browser.close(); server.kill(); process.exit(0);

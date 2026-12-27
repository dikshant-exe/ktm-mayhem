// s77: flat-white discriminator — replace the field material with MeshBasic.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4507;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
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
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(60);
  g.renderer.render = real;
  let mesh = null;
  g.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uRockDiff && !mesh) mesh = o; });
  window.__mesh = mesh;
  
  
  window.__useFlat = (on) => { const m = window.__mesh.material; if (!m.__origFS) m.__origFS = m.fragmentShader; m.fragmentShader = on ? m.__origFS.replace("gl_FragColor = vec4(col, 1.0);", "gl_FragColor = vec4(0.95, 0.955, 0.96, 1.0);") : m.__origFS; m.needsUpdate = true; };
  window.__snap = (ex, ey, ez, tx, ty, tz, fov) => {
    const g = window.__game;
    g.camera.fov = fov; g.camera.position.set(ex, ey, ez); g.camera.lookAt(tx, ty, tz);
    g.camera.updateProjectionMatrix(); g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  };
});
const cam = [0, 1.7, -225, 0, 90, -800, 55];
await page.evaluate((c) => { window.__useFlat(false); window.__snap(c[0], c[1], c[2], c[3], c[4], c[5], c[6]); }, cam);
await page.screenshot({ path: 'shots/s77e_shaded.png' });
await page.evaluate((c) => { window.__useFlat(true); window.__snap(c[0], c[1], c[2], c[3], c[4], c[5], c[6]); }, cam);
await page.screenshot({ path: 'shots/s77e_flat.png' });
console.log('shot flat+shaded, err', errors[0] || '');
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);

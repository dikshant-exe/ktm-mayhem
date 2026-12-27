// s78c: dome orientation probe — magenta above horizon, green below.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4536;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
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
  let dome = null;
  g.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.uniforms && m.uniforms.topColor) dome = m; });
  window.__dome = dome;
  window.__snap = () => {
    const g = window.__game;
    g.camera.position.set(0, 220, -500); g.camera.lookAt(0, 260, -950);
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  };
  const m = window.__dome;
  let fs = m.fragmentShader;
  if (!fs.includes('KTM78')) {
    fs = fs.replace('void main() {', 'void main() {\n  if (vDir.y > 0.004) { gl_FragColor = vec4(1.0, 0.0, 1.0, 1.0); return; }\n  if (vDir.y < 0.0) { gl_FragColor = vec4(0.0, 1.0, 0.2, 1.0); return; }\n  // KTM78');
    m.fragmentShader = fs; m.needsUpdate = true;
  }
});
await page.evaluate(() => window.__snap());
await page.screenshot({ path: 'shots/s78hz3_orient.png' });
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);

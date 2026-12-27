import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4481;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${PORT}/?time=0.70`, { waitUntil: 'load' });
for (let i = 0; i < 90; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(400);
const out = await page.evaluate(() => {
  const g = window.__game;
  const o = new THREE.Vector3(-150, 1.7, -180);
  const dir = new THREE.Vector3(-250, 0.5, -420).normalize();
  const hits = [];
  const M = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  g.scene.traverse((m) => {
    if (!m.isInstancedMesh) return;
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, M);
      M.decompose(p, q, sc);
      const toP = p.clone().sub(o);
      const t = toP.dot(dir);
      if (t < 3 || t > 80) continue;
      const perp = toP.clone().sub(dir.clone().multiplyScalar(t)).length();
      if (perp < 4) hits.push({ name: m.name || 'instanced', i, x: +p.x.toFixed(1), y: +p.y.toFixed(2), z: +p.z.toFixed(1), t: +t.toFixed(0), s: +sc.x.toFixed(2) });
    }
  });
  return hits;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);

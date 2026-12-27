import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4482;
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
  // objects near the sight line: cam (-150,1.7,-180) dir to (-400,2.2,-600)
  const o = new THREE.Vector3(-150, 1.7, -180);
  const dir = new THREE.Vector3(-250, 0.5, -420).normalize();
  const hits = [];
  g.scene.traverse((m) => {
    if (!m.isInstancedMesh) return;
    const p = new THREE.Vector3();
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, new THREE.Matrix4()).decompose(p, new THREE.Quaternion(), new THREE.Vector3());
      const toP = p.clone().sub(o);
      const t = toP.dot(dir);
      if (t < 3 || t > 80) continue;
      const perp = toP.clone().sub(dir.clone().multiplyScalar(t)).length();
      if (perp < 4) hits.push({ name: m.name || m.type || 'instanced', i, x: p.x.toFixed(1), y: p.y.toFixed(2), z: p.z.toFixed(1), t: t.toFixed(0), ground: heightAt ? '?' : '?' });
    }
  });
  return hits;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);

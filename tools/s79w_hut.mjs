import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4479;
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
  const M = new THREE.Matrix4(); const p = new THREE.Vector3();
  const res = [];
  g.scene.traverse((m) => {
    if (!m.isInstancedMesh) return;
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, M); M.decompose(p, new THREE.Quaternion(), new THREE.Vector3());
      if (Math.abs(p.x + 178) < 4 && Math.abs(p.z + 223) < 4) {
        const az = Math.atan2(p.x, p.z), r = Math.hypot(p.x, p.z);
        res.push({ i, y: +p.y.toFixed(2), r: +r.toFixed(1), hAt: +g.heightAt(az, r).toFixed(2) });
      }
    }
  });
  return res;
});
console.log(JSON.stringify(out));
await browser.close(); server.kill(); process.exit(0);

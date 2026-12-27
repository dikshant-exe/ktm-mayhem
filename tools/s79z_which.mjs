import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4476;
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
  const M = new THREE.Matrix4(); const p = new THREE.Vector3(); const q = new THREE.Quaternion(); const sc = new THREE.Vector3();
  const res = [];
  g.scene.traverse((m) => {
    if (!m.isInstancedMesh) return;
    let shown = 0;
    for (let i = 0; i < m.count && shown < 2; i++) {
      m.getMatrixAt(i, M); M.decompose(p, q, sc);
      const r = Math.hypot(p.x, p.z);
      if (r < 246 || r > 500) continue;
      const ground = g.heightAt(Math.atan2(p.x, p.z), r);
      if (p.y > ground + sc.y + 1.2) {
        shown++;
        res.push({ geo: m.geometry.type, col: m.material.color.getHexString(), cnt: m.count, i, x: +p.x.toFixed(0), z: +p.z.toFixed(0), y: +p.y.toFixed(2), ground: +ground.toFixed(2), scy: +sc.y.toFixed(2), gap: +(p.y - ground - sc.y).toFixed(2) });
      }
    }
  });
  return res;
});
console.log(JSON.stringify(out, null, 0));
await browser.close(); server.kill(); process.exit(0);

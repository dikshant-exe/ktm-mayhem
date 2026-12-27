import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4478;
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
  const groups = {};
  g.scene.traverse((m) => {
    if (!m.isInstancedMesh) return;
    let floats = 0, total = 0, minY = 1e9, maxY = -1e9;
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, M); M.decompose(p, q, sc);
      const r = Math.hypot(p.x, p.z);
      if (r < 246 || r > 500) continue;
      total++;
      const ground = g.heightAt(Math.atan2(p.x, p.z), r);
      const h = sc.y; // half-ish height of instance
      if (p.y > ground + h + 1.2) { floats++; if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y; }
    }
    if (total && floats) {
      const key = (m.geometry.type || '?') + '|' + (m.material.color ? m.material.color.getHexString() : '?') + '|' + m.count;
      groups[key] = (groups[key] || 0) + floats;
    }
  });
  return groups;
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);

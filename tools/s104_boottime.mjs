// s104: boot-time probe — time from load to __game + first frame, and tri count.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4516;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const t0 = Date.now();
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
for (let i = 0; i < 240; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(500); }
const tGame = Date.now() - t0;
const info = await page.evaluate(() => {
  try {
    const g = window.__game;
    let tris = 0, ridgeTris = 0, ridgeDraws = 0;
    g.scene.traverse(o => {
      if (o.isMesh && o.geometry) {
        const ix = o.geometry.index;
        const n = ix ? ix.count / 3 : (o.geometry.getAttribute('position')?.count || 0) / 3;
        tris += n;
        if (o.material && o.material.uniforms && o.material.uniforms.uRockDiff !== undefined) { ridgeTris += n; ridgeDraws++; }
      }
    });
    return { tris: Math.round(tris), ridgeTris: Math.round(ridgeTris), ridgeDraws };
  } catch (e) { return { err: String(e) }; }
});
console.log(JSON.stringify(info));
await browser.close(); server.kill(); process.exit(0);

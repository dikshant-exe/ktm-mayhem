import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4513;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const info = await page.evaluate(() => {
  const hits = [];
  window.__game.scene.traverse(o => {
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) if (m && (m.isShaderMaterial || m.isMaterial) && m.uniforms && m.uniforms.uRockDiff) hits.push({ type: o.type, name: o.name, visible: o.visible, fragLen: m.fragmentShader?.length, same: m.fragmentShader?.length });
  });
  return hits;
});
console.log(JSON.stringify(info, null, 1));
await browser.close(); server.kill(); process.exit(0);

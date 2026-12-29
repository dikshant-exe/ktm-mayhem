import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 4606;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
await page.evaluate(() => { document.querySelector('#startBtn')?.click(); });
await page.waitForTimeout(800);
const mats = await page.evaluate(() => {
  const g = window.__game;
  const list = [];
  g.scene.traverse(o => {
    const m = o.material;
    if (m && m.isShaderMaterial) list.push({ hasRock: !!(m.uniforms && m.uniforms.uRockDiff), fsLen: (m.fragmentShader || '').length });
  });
  return list;
});
console.log('MATS', JSON.stringify(mats));
const ridge = await page.evaluate(() => {
  const g = window.__game;
  let f = null;
  g.scene.traverse(o => {
    const m = o.material;
    if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uRockDiff && !f) f = m.fragmentShader;
  });
  return f;
});
fs.writeFileSync('/tmp/ridge_fs.txt', ridge || 'NONE');
console.log('ridge fs len', ridge ? ridge.length : 0);
await browser.close(); server.kill(); process.exit(0);

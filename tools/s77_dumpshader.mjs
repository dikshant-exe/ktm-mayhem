import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 4509;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const fs2 = await page.evaluate(() => {
  let found = null;
  window.__game.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uRockDiff && !found) found = m; });
  return found.fragmentShader;
});
fs.writeFileSync('/tmp/field_frag.glsl', fs2);
console.log('dumped', fs2.length, 'chars');
await browser.close(); server.kill(); process.exit(0);

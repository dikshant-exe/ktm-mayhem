// s100: aerial with the LIVE loop running (applyFog converges at height).
import { chromium } from 'playwright';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
const PORT = 4621;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  const realRAF = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = realRAF;
  let t = 40;
  window.__usePump = () => {
    const cbs = [];
    window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
    window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t += 16.7); } };
  };
});
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
  g.camera.position.set(0, 520, 0); g.camera.lookAt(0, 0, -90);
});
// let the real loop tick ~12s so applyFog converges to the aerial state
await page.waitForTimeout(12000);
const foginfo = await page.evaluate(() => {
  window.__usePump();
  const g = window.__game;
  return { fog: g.scene.fog.color.getHexString(), far: +g.scene.fog.far.toFixed(0), hazeBase: +g.sky.field.uniforms.uHazeBase.value.toFixed(0) };
});
console.log('fogstate', JSON.stringify(foginfo));
await page.evaluate(() => { window.__pump(3); window.__game.post.composer.render(); });
const dataUrl = await page.evaluate(() => { window.__pump(3); window.__game.post.composer.render(); return window.__game.renderer.domElement.toDataURL('image/png'); });
const b64 = dataUrl.split(',')[1];
fs.writeFileSync('shots/s100_aerial_live.png', Buffer.from(b64, 'base64'));
console.log('done');
await browser.close(); server.kill(); process.exit(0);

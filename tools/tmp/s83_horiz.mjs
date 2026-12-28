import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4579;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.70`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const d = await page.evaluate(() => {
  const g = window.__game, du = g.sky.domeUniforms;
  const f = c => [ Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255) ];
  return { horizon: f(du.horizonColor.value), effNight: du.nightFactor.value, fog: f(g.scene.fog.color) };
});
console.log(JSON.stringify(d));
await browser.close(); server.kill(); process.exit(0);

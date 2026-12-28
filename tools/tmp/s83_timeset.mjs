import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4595;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);
for (const t of [0.5, 21.5, 0.78, 10.5]) {
  const r = await page.evaluate((t) => {
    const g = window.__game;
    g.dayNight.time = t;
    return new Promise(res => setTimeout(() => res({ t, time: g.dayNight.time, label: g.dayNight.label, night: g.dayNight.nightFactor }), 1000));
  }, t);
  console.log(JSON.stringify(r));
}
await browser.close(); server.kill(); process.exit(0);

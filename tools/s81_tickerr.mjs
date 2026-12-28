// Listen for the swallowed 'tick error' console.error.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4519;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
const errs = [];
page.on('console', m => { const t = m.text(); if (t.includes('error') || t.includes('Error')) errs.push(t.slice(0, 400)); });
await page.goto(`http://localhost:${PORT}/?time=0.70`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);
await page.evaluate(() => window.__pump(10));
console.log(JSON.stringify(errs.slice(0, 5), null, 1));
await browser.close(); server.kill(); process.exit(0);

import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4571;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: '/home/runner/work/ktm-mayhem/ktm-mayhem' });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errs = [];
page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 60; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1500);
for (const e of errs.filter(e => /Shader|GLSL|compil/i.test(e))) console.log('=====\n' + e.slice(0, 3000));
console.log('total errors:', errs.length);
await browser.close(); server.kill(); process.exit(0);

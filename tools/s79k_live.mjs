// s79k: does the band exist through the LIVE game camera? Teleport player to
// the city edge facing -z, screenshot without any detached render.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4490;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 200)));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 90; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
});
// teleport to south edge, face -z; let the live loop render ~40 frames
const ok = await page.evaluate(() => {
  const g = window.__game;
  const f = g.focus();
  if (f.pos) { f.pos.set ? f.pos.set(0, f.pos.y, -235) : null; }
  return { pos: f.pos ? [f.pos.x, f.pos.y, f.pos.z] : null };
});
console.log(JSON.stringify(ok));
// pump frames with real rendering on
await page.evaluate(() => window.__kickLoop ? null : null);
await page.waitForTimeout(2500);
await page.screenshot({ path: 'shots/s79k_live_edge.png' });
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);

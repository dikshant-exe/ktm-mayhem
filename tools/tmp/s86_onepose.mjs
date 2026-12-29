// s86: single-pose repro of the fixed sweep for street_day_north — log the
// camera world pos at freeze time and render the frame.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4633;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 160)));
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(3000);
await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 44, y: 0, z: -44 }, Math.PI);
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  g.dayNight.time = 10.5 / 24;
});
await page.waitForFunction(() => {
  const g = window.__game, f = g.focus();
  return Math.hypot(g.camera.position.x - f.pos.x, g.camera.position.z - f.pos.z) < 1.5;
}, null, { timeout: 20000, pollInterval: 200 }).then(() => console.log('boom converged')).catch(e => console.log('boom TIMEOUT'));
const st = await page.evaluate(() => {
  const g = window.__game, f = g.focus();
  const c = g.camera;
  return { focus: [+f.pos.x.toFixed(1), +f.pos.y.toFixed(2), +f.pos.z.toFixed(1)],
           cam: [+c.position.x.toFixed(1), +c.position.y.toFixed(2), +c.position.z.toFixed(1)],
           driving: g.state.driving, time: +g.dayNight.time.toFixed(3) };
});
console.log('STATE', JSON.stringify(st));
await page.evaluate(() => window.__setPaused(true));
await page.waitForTimeout(4000);
await page.screenshot({ path: 'shots/s86one_north.png', timeout: 45000 });
console.log('shot');
await browser.close(); server.kill(); process.exit(0);

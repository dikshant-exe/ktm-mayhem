// dump ridge light uniforms + derived keys at golden hour and noon
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4577;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
for (const time of [0.70, 0.5]) {
  await page.goto(`http://localhost:${PORT}/?time=${time}`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  await page.evaluate(() => { const g = window.__game; g.monsoon.timer = 99999; g.monsoon.rain = 0; });
  const d = await page.evaluate(() => {
    const g = window.__game, u = g.sky.field.uniforms;
    const s = u.uSunDir.value;
    const f3 = v => v.map ? [ ...v ].map(x => Math.round(x * 1000) / 1000) : [ Math.round(v.r * 1000) / 1000, Math.round(v.g * 1000) / 1000, Math.round(v.b * 1000) / 1000 ];
    return { sy: Math.round(s.y * 1000) / 1000, sunCol: f3(u.uSunCol.value), ambCol: f3(u.uAmbCol.value),
      glowK: Math.round(u.uGlowK.value * 1000) / 1000, dayK: u.uDayK.value, nightK: u.uNightK.value,
      hazeCol: f3(u.uHazeColor.value), hazeK: u.uHazeK ? u.uHazeK.value : null,
      sunDir: [ Math.round(s.x * 1000) / 1000, Math.round(s.y * 1000) / 1000, Math.round(s.z * 1000) / 1000 ] };
  });
  console.log('time', time, JSON.stringify(d));
}
await browser.close(); server.kill(); process.exit(0);

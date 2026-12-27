// s72: probe — does wanted/score go non-zero during the stub pump on fresh loads?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4499;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message.slice(0, 200)));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = []; window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
for (let run = 0; run < 8; run++) {
  await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  const r0 = await page.evaluate(() => { const g = window.__game; return { w: g.police.wanted, score: g.state.score, driving: g.state.driving }; });
  await page.evaluate(() => { const g = window.__game; g.monsoon.timer = 99999; g.police.wanted = 0; const real = g.renderer.render.bind(g.renderer); g.renderer.render = () => {}; window.__pump(60); g.renderer.render = real; });
  const r1 = await page.evaluate(() => { const g = window.__game; return { w: g.police.wanted, stars: g.police.stars, score: g.state.score, driving: g.state.driving, lastCrime: +g.police.lastCrime.toFixed(2) }; });
  console.log(`run ${run}: pre ${JSON.stringify(r0)} post ${JSON.stringify(r1)}`);
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

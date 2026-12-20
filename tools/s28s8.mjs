import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4296', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 300)));
await page.goto('http://localhost:4296/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
// immediately after start: create a siren-like node pair and a write, via evaluate
await page.evaluate(() => {
  const a = window.__game.audio;
  const ctx = a.ctx;
  const osc = ctx.createOscillator(); osc.type = 'square';
  const g = ctx.createGain(); g.gain.value = 0;
  osc.connect(g).connect(a.master); osc.start();
  window.__earlyOsc = osc; window.__earlyGain = g;
  g.gain.setTargetAtTime(0.2, ctx.currentTime, 0.1);
  window.__ctAtCreate = +ctx.currentTime.toFixed(2);
});
for (const ms of [400, 1500, 3000]) {
  await page.waitForTimeout(ms === 400 ? 400 : ms === 1500 ? 1100 : 1500);
  console.log(ms, await page.evaluate(() => {
    const a = window.__game.audio;
    return { early: +window.__earlyGain.gain.value.toFixed(4), ct: +a.ctx.currentTime.toFixed(2), state: a.ctx.state };
  }));
}
await browser.close(); server.kill(); process.exit(0);

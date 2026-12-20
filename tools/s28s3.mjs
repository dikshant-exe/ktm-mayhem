import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4291', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 300)));
await page.goto('http://localhost:4291/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(800);
console.log('t0', await page.evaluate(() => {
  const a = window.__game.audio;
  return { state: a.ctx.state, ct: +a.ctx.currentTime.toFixed(2), baseT: a.ctx.baseTimeToDestination === undefined ? null : 'n/a' };
}));
await page.waitForTimeout(5000);
console.log('t5', await page.evaluate(() => {
  const a = window.__game.audio;
  const ctx = a.ctx;
  const out = { state: ctx.state, ct: +ctx.currentTime.toFixed(2), engineGain: +a.engineGain.gain.value.toFixed(4),
                engineFreq: +a.engineOsc.frequency.value.toFixed(1) };
  // raw param automation test on the same ctx
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.connect(g).connect(a.master); o.start();
  g.gain.setTargetAtTime(0.5, ctx.currentTime, 0.05);
  out.t0gain = +g.gain.value.toFixed(4);
  window.__rawGain = g;
  return out;
}));
await page.waitForTimeout(1000);
console.log('t6', await page.evaluate(() => {
  const a = window.__game.audio;
  const out = { rawGain: +window.__rawGain.gain.value.toFixed(4), state: a.ctx.state, ct: +a.ctx.currentTime.toFixed(2),
                engineGain: +a.engineGain.gain.value.toFixed(4) };
  return out;
}));
await browser.close(); server.kill(); process.exit(0);

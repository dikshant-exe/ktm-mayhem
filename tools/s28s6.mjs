import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4294', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 300)));
await page.goto('http://localhost:4294/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const a = window.__game.audio;
  a.setSiren(true); // force nodes now, in-page
  window.__m = a;
});
await page.waitForTimeout(300);
console.log('matrix', await page.evaluate(() => {
  const a = window.__m;
  const ctx = a.ctx;
  const out = {};
  // 1: fresh gain param + setTargetAtTime
  const g1 = ctx.createGain();
  g1.gain.setTargetAtTime(0.4, ctx.currentTime, 0.05);
  out.fresh = +g1.gain.value.toFixed(3);
  // 2: sirenGain cancel + setTargetAtTime
  a.sirenGain.gain.cancelScheduledValues(ctx.currentTime);
  a.sirenGain.gain.setTargetAtTime(0.4, ctx.currentTime, 0.05);
  out.sirenCancelTgt = +a.sirenGain.gain.value.toFixed(3);
  // 3: sirenGain setTargetAtTime alone
  a.sirenGain.gain.setTargetAtTime(0.5, ctx.currentTime, 0.05);
  out.sirenTgt = +a.sirenGain.gain.value.toFixed(3);
  out.intrinsic = a.sirenGain.gain.value;
  out.scheduledCount = '?';
  return out;
}));
await page.waitForTimeout(600);
console.log('after600', await page.evaluate(() => {
  const a = window.__m;
  return { sirenGain: +a.sirenGain.gain.value.toFixed(4), state: a.ctx.state, ct: +a.ctx.currentTime.toFixed(2) };
}));
await browser.close(); server.kill(); process.exit(0);

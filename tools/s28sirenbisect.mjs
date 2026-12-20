// Follow-up: why is the siren silent? Check _sirenTimer liveness, ctx
// currentTime advance, and a fresh toggle cycle.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4289', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 200)));
await page.goto('http://localhost:4289/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(800);

console.log('state0', await page.evaluate(() => {
  const a = window.__game.audio;
  return { enabled: a.enabled, ctxState: a.ctx.state, ct0: +a.ctx.currentTime.toFixed(2) };
}));
await page.waitForTimeout(2000);
console.log('timeAdvances', await page.evaluate(() => {
  const a = window.__game.audio;
  return { ct: +a.ctx.currentTime.toFixed(2) };
}));

// fresh siren cycle
console.log('toggle', await page.evaluate(() => {
  const a = window.__game.audio;
  a.setSiren(true);
  return { sirenOn: a._sirenOn, hasTimer: !!a._sirenTimer, hasOsc: !!a.sirenOsc };
}));
await page.waitForTimeout(1500);
console.log('after1.5s', await page.evaluate(() => {
  const a = window.__game.audio;
  return { freq: a.sirenOsc ? +a.sirenOsc.frequency.value.toFixed(0) : null,
           gain: a.sirenGain ? +a.sirenGain.gain.value.toFixed(4) : null };
}));
// does a manual interval fire at all?
console.log('intervalsFire', await page.evaluate(() => new Promise(res => {
  let n = 0; const t0 = performance.now();
  const iv = setInterval(() => { n++; if (n >= 5) { clearInterval(iv); res({ ticks: n, ms: performance.now() - t0 }); } }, 380);
})));
await browser.close(); server.kill(); process.exit(0);

import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4300', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 300)));
await page.goto('http://localhost:4300/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(500);
await page.evaluate(() => { window.__game.police.addCrime(2); });
await page.waitForTimeout(2500);
await page.evaluate(() => {
  const a = window.__game.audio;
  const an = a.ctx.createAnalyser(); an.fftSize = 1024;
  a.master.connect(an);
  window.__an = an; window.__buf = new Float32Array(1024);
});
const rms = () => page.evaluate(() => {
  window.__an.getFloatTimeDomainData(window.__buf);
  let s = 0; for (const v of window.__buf) s += v * v;
  return +Math.sqrt(s / window.__buf.length).toFixed(5);
});
console.log('baseline (ambience):', await rms());
console.log('forced sirenGain 0.25:', await page.evaluate(() => {
  const a = window.__game.audio;
  a.sirenGain.gain.value = 0.25;              // direct assignment, next quantum
  return { assigned: true, hasOsc: !!a.sirenOsc, hasLfo: !!a.sirenLfo };
}));
await page.waitForTimeout(1500);
console.log('rms with siren forced:', await rms());
console.log('back to 0:', await page.evaluate(() => { window.__game.audio.sirenGain.gain.value = 0; return true; }));
await page.waitForTimeout(1200);
console.log('rms after restore:', await rms());
await browser.close(); server.kill(); process.exit(0);

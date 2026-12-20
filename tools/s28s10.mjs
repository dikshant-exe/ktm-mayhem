import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4298', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 300)));
await page.goto('http://localhost:4298/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(800);
// Analyser on master: is the ambience bed (always-on 0.05) actually producing samples?
await page.evaluate(() => {
  const a = window.__game.audio;
  const an = a.ctx.createAnalyser();
  an.fftSize = 1024;
  a.master.connect(an);
  window.__an = an;
  window.__buf = new Float32Array(1024);
});
await page.waitForTimeout(1200);
const rms = () => page.evaluate(() => {
  window.__an.getFloatTimeDomainData(window.__buf);
  let s = 0; for (const v of window.__buf) s += v * v;
  return { rms: +Math.sqrt(s / window.__buf.length).toFixed(5) };
});
console.log('master rms (ambience bed expected):', await rms());
// force the siren audible via a DIRECT value write (proven path), see if master rms rises
await page.evaluate(() => { window.__game.audio.sirenGain.gain.value = 0.25; });
await page.waitForTimeout(1000);
console.log('master rms with siren forced 0.25:', await rms());
await page.evaluate(() => { window.__game.audio.sirenGain.gain.value = 0.0; });
await browser.close(); server.kill(); process.exit(0);

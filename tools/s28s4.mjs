import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4292', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 300)));
await page.goto('http://localhost:4292/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(800);
console.log('raise', await page.evaluate(() => {
  const a = window.__game.audio, g = window.__game;
  g.police.addCrime(2);
  return { enabled: a.enabled, sirenOn: a._sirenOn };
}));
await page.waitForTimeout(2500);
console.log('inspect', await page.evaluate(() => {
  const a = window.__game.audio;
  const out = { sirenOn: a._sirenOn, hasOsc: !!a.sirenOsc, hasGain: !!a.sirenGain, hasLfo: !!a.sirenLfo, hasPanner: !!a.sirenPanner };
  // direct write to the siren gain
  a.sirenGain.gain.cancelScheduledValues(a.ctx.currentTime);
  a.sirenGain.gain.setValueAtTime(0.3, a.ctx.currentTime);
  out.immediate = +a.sirenGain.gain.value.toFixed(3);
  out.updateSirenMixSrc = a.updateSirenMix.toString().slice(0, 200);
  return out;
}));
await page.waitForTimeout(500);
console.log('after500ms', await page.evaluate(() => {
  const a = window.__game.audio;
  return { directGain: +a.sirenGain.gain.value.toFixed(4), freq: +a.sirenOsc.frequency.value.toFixed(0) };
}));
await browser.close(); server.kill(); process.exit(0);

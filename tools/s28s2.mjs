import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4290', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 300)));
await page.goto('http://localhost:4290/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(800);
await page.evaluate(() => { window.__game.police.addCrime(2); });
await page.waitForTimeout(2500);
console.log('manual', await page.evaluate(() => {
  const a = window.__game.audio, g = window.__game;
  a.updateSirenMix(83, 0.5);
  return { called: typeof a.updateSirenMix, sirenOn: a._sirenOn, hasGain: !!a.sirenGain };
}));
await page.waitForTimeout(800);
console.log('gainAfterManual', await page.evaluate(() => {
  const a = window.__game.audio;
  return { gain: +a.sirenGain.gain.value.toFixed(4), pan: a.sirenPanner ? +a.sirenPanner.pan.value.toFixed(2) : null,
           freq: +a.sirenOsc.frequency.value.toFixed(0) };
}));
// is police.update running at all?
console.log('tickCheck', await page.evaluate(() => new Promise(res => {
  const g = window.__game;
  const orig = g.police.update.bind(g.police);
  let n = 0;
  g.police.update = (...a) => { n++; return orig(...a); };
  setTimeout(() => { g.police.update = orig; res({ ticksIn2s: n }); }, 2000);
})));
await browser.close(); server.kill(); process.exit(0);

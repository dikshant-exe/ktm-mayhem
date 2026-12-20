import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4297', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 300)));
await page.goto('http://localhost:4297/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(600);
await page.evaluate(() => { window.__game.police.addCrime(2); });
await page.waitForTimeout(2500);
console.log(await page.evaluate(() => {
  const a = window.__game.audio, d = window.__sirenDebug || {};
  return {
    debug: { sameInstance: d.sameInstance, ct: d.ct, mixCalls: d.mixCalls },
    gainObjMatchesProbe: d.gainObj === a.sirenGain,
    probeGainObj: !!a.sirenGain,
    gain: a.sirenGain ? +a.sirenGain.gain.value.toFixed(4) : null,
    oscFreq: a.sirenOsc ? +a.sirenOsc.frequency.value.toFixed(0) : null,
    policeSirenOn: window.__game.police.sirenOn,
  };
}));
await browser.close(); server.kill(); process.exit(0);

import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4293', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 300)));
await page.goto('http://localhost:4293/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(800);
console.log('setup', await page.evaluate(() => {
  const a = window.__game.audio, g = window.__game;
  g.police.addCrime(2);
  const calls = [];
  const orig = a.updateSirenMix.bind(a);
  a.updateSirenMix = (d, p) => { calls.push([+d.toFixed(0), +p.toFixed(2), a.ctx.state, +a.ctx.currentTime.toFixed(2)]); return orig(d, p); };
  window.__calls = calls;
  return true;
}));
await page.waitForTimeout(2500);
console.log('calls+gain', await page.evaluate(() => {
  const a = window.__game.audio;
  return { n: window.__calls.length, first: window.__calls[0], last: window.__calls.at(-1),
           gain: +a.sirenGain.gain.value.toFixed(4), ct: +a.ctx.currentTime.toFixed(2), state: a.ctx.state };
}));
await browser.close(); server.kill(); process.exit(0);

import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4295', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 300)));
await page.goto('http://localhost:4295/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(800);
await page.evaluate(() => { window.__game.police.addCrime(2); });
const read = () => page.evaluate(() => {
  const a = window.__game.audio;
  const ev = a.sirenGain.gain._events ? 'hasEvents' : 'noEventsApi';
  return { gain: a.sirenGain ? +a.sirenGain.gain.value.toFixed(4) : null,
           ct: +a.ctx.currentTime.toFixed(2), nEv: ev };
});
for (const w of [0, 300, 700, 1200, 2000, 3000]) {
  await page.waitForTimeout(w === 0 ? 400 : w - [0,300,700,1200,2000,3000][[0,300,700,1200,2000,3000].indexOf(w)-1] || w);
  console.log(w, JSON.stringify(await read()));
}
await browser.close(); server.kill(); process.exit(0);

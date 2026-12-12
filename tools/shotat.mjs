// Screenshot at an arbitrary spot/time: node tools/shotat.mjs out.png x z heading [time] [rain]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const [out, x, z, heading, time = '', rain = ''] = process.argv.slice(2);
mkdirSync('shots', { recursive: true });
const q = new URLSearchParams();
if (time) q.set('time', time);
if (rain) q.set('rain', '1');

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.goto(`http://localhost:4173/?${q}`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector("#startBtn").click());
await page.waitForTimeout(300);
await page.evaluate(([px, pz, h]) => {
  const g = window.__game;
  g.player.placeAt({ x: px, y: 0, z: pz }, h);
}, [parseFloat(x), parseFloat(z), parseFloat(heading)]);
await page.waitForTimeout(2500); // past the boot grace period — early frames can be stale
await page.screenshot({ path: `shots/${out}.png` });
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

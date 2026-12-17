// s12 probe 15: fireworks with streak trails — night chaos, wait for bursts.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('http://localhost:4173/?time=0.97', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
  g.fireworks.startChaos(25);
});
await page.waitForTimeout(10000);
// catch a burst young: poll until one is under 1s old, snap immediately
await page.waitForFunction(() => {
  const g = window.__game;
  return g.fireworks.bursts.some(b => b.life < 1.0);
}, null, { timeout: 30000 });
await page.screenshot({ path: 'shots/s12m_fw1.png' });
await page.waitForTimeout(700);
await page.screenshot({ path: 'shots/s12m_fw2.png' });
const st = await page.evaluate(() => {
  const g = window.__game;
  return { rockets: g.fireworks.rockets.length, bursts: g.fireworks.bursts.length };
});
console.log('state', JSON.stringify(st), 'ERRORS:', errors.length ? errors.join('|') : 'none');
await browser.close(); server.kill(); process.exit(0);

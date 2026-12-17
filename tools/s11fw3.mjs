// Fireworks evidence, road-centre pose (plaza-adjacent teleports engulf the
// chase camera in stalls — harness note from s7).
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
await page.waitForTimeout(300);
await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -92 }, 0); // road centre, facing north
  g.fireworks.startChaos(120);
});
await page.waitForTimeout(15000);
await page.screenshot({ path: 'shots/s11w_fw3.png' });
console.log('shot fw3');
await page.waitForTimeout(4000);
await page.screenshot({ path: 'shots/s11w_fw4.png' });
console.log('shot fw4');
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

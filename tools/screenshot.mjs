// Screenshot harness: serves dist/, loads the game, drives it for N seconds,
// captures screenshots + console errors.
// Usage: node tools/screenshot.mjs [outPrefix] [--wait seconds] [--url query]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const prefix = process.argv[2] || 'shot';
const waitSec = parseFloat(process.argv[process.argv.indexOf('--wait') + 1] || '4');
const query = process.argv.includes('--url') ? process.argv[process.argv.indexOf('--url') + 1] : '';

mkdirSync('shots', { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.goto(`http://localhost:4173/${query}`, { waitUntil: 'load' });

// The main thread is blocked during loading/city-gen, so wait until the game
// object is fully wired before clicking PLAY.
const hasStart = await page.$('#startBtn');
if (hasStart) {
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  // page.click() hangs waiting for "scheduled navigations" in headless shell;
  // evaluate-click returns immediately like the other harness tools.
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(400);
}

// Let it simulate
await page.waitForTimeout(waitSec * 1000);

await page.screenshot({ path: `shots/${prefix}_1.png` });

// Drive around a bit (W key)
await page.keyboard.down('KeyW');
await page.waitForTimeout(2500);
await page.screenshot({ path: `shots/${prefix}_2.png` });

// Game state dump
const state = await page.evaluate(() => {
  const g = window.__game;
  if (!g) return null;
  const f = g.focus();
  return {
    driving: g.state.driving,
    pos: { x: +f.pos.x.toFixed(1), z: +f.pos.z.toFixed(1) },
    cash: g.state.cash,
    vehicles: g.vehicles ? g.vehicles.vehicles.length : null,
    score: Math.round(g.state.score),
  };
});
console.log('STATE:', JSON.stringify(state));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');

await browser.close();
server.kill();
process.exit(0);

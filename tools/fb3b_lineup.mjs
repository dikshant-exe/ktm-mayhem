// Lineup probe 2: the five upper-storey candidates, wide spacing, no overlap.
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
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(400);
const info = await page.evaluate(() => {
  const g = window.__game;
  const names = ['Brick_Plain_3','Brick_Plain_4','Brick_Inset_Window','Brick_Inset_Window_Curved',
    'Brick_RedWhite_DoubleWindow','Brick_Window_Square_Single','Brick_Window_CurvedDouble'];
  const placed = [];
  names.forEach((n, i) => {
    const t = g.assets.kit(n);
    if (!t) { placed.push(n + ':MISS'); return; }
    const c = t.clone(true);
    c.position.set(-16 + i * 5, 0, 28);
    g.scene.add(c);
    placed.push(n + ':' + Math.round(c.position.x));
  });
  g.player.placeAt({ x: 8, y: 0, z: 28 }, Math.PI / 2);
  return placed;
});
console.log('PLACED:', JSON.stringify(info));
await page.waitForTimeout(2500);
await page.screenshot({ path: 'shots/fb3b_lineup.png' });
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

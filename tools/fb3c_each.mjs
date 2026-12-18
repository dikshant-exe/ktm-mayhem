// One module per shot: unambiguous attribution.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(400);
const names = ['Brick_Plain_3','Brick_Plain_4','Brick_Inset_Window','Brick_Inset_Window_Curved',
  'Brick_RedWhite_DoubleWindow','Brick_Window_Square_Single','Brick_Window_CurvedDouble'];
const spot = { x: 60, z: 60 }; // open ground east of the center block? use plaza edge
for (const n of names) {
  await page.evaluate((name) => {
    const g = window.__game;
    window.__m && g.scene.remove(window.__m);
    const t = g.assets.kit(name).clone(true);
    t.position.set(23, 0, 34);
    g.scene.add(t);
    window.__m = t;
    g.player.placeAt({ x: 23, y: 0, z: 40 }, Math.PI);
  }, n);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `shots/fb3c_${n}.png` });
  console.log('shot', n);
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

// Identify the brown blob mid-road: hide cow meshes / dog meshes / vehicles in
// sequence (cows have no .group — hide via cows.cows[i].mesh).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(400);
await page.evaluate(() => { window.__game.player.placeAt({ x: 0, y: 0, z: -8 }, 1.57); });
await page.waitForTimeout(2500);
await page.screenshot({ path: 'shots/blob2_all.png' });
await page.evaluate(() => { for (const c of window.__game.cows.cows) c.mesh.visible = false; });
await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/blob2_nocows.png' });
await page.evaluate(() => { for (const c of window.__game.cows.cows) c.mesh.visible = true; });
const kinds = await page.evaluate(() => {
  const g = window.__game;
  return {
    cows: g.cows?.cows?.length,
    cowSpots: g.cows?.cows?.map(c => [c.pos.x.toFixed(0), c.pos.z.toFixed(0)].join(',')),
    dogs: g.peds?.dogs?.length ?? g.peds?.dogs?.length ?? 'n/a',
    pedKeys: Object.keys(g.peds || {}),
  };
});
console.log(JSON.stringify(kinds, null, 1));
await browser.close();
server.kill();
process.exit(0);

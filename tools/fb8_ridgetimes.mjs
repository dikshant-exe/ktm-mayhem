// Ridge sanity at dawn/dusk/night after the 2D flank-shading change.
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
async function snap(name, url, waitMs = 3500) {
  await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.evaluate(() => {
    const g = window.__game;
    window.__giveCar();
    const me = g.state.vehicle;
    me.pos.set(0, 0, 170); me.heading = 0; me.vel.set(0, 0, 0);
    me.mesh.position.copy(me.pos);
  });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(2500);
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}
await snap('fb8_dawn', '/?time=0.27');
await snap('fb8_dusk', '/?time=0.73');
await snap('fb8_night', '/?time=0.93');
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

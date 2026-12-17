// s12 verify: A/B the neon-trim + noon-mountain fixes.
// 1. noon street with garage neon strips (day, fix should mute them)
// 2. same pose at night (strips must still glow)
// 3. noon out-of-town mountain ring (contrast pass)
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

async function load(q) {
  await page.goto(`http://localhost:4173/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(400);
}

// 1+2: garage pose (race-start street; Lakpa's Garage with trim strips on the right)
await load('/?time=0.5');
await page.evaluate(() => {
  const g = window.__game;
  window.__giveCar();
  const me = g.state.vehicle;
  me.pos.set(0, 0, -50); me.heading = 0; me.vel.set(0, 0, 0);
});
await page.waitForTimeout(1500);
await page.screenshot({ path: 'shots/s12v_trim_day.png' });
console.log('shot trim_day');

await load('/?time=0.97');
await page.evaluate(() => {
  const g = window.__game;
  window.__giveCar();
  const me = g.state.vehicle;
  me.pos.set(0, 0, -50); me.heading = 0; me.vel.set(0, 0, 0);
});
await page.waitForTimeout(1500);
await page.screenshot({ path: 'shots/s12v_trim_night.png' });
console.log('shot trim_night');

// 3: mountains at noon
await load('/?time=0.5');
await page.evaluate(() => {
  const g = window.__game;
  window.__giveCar();
  const me = g.state.vehicle;
  me.pos.set(0, 0, 170); me.heading = 0; me.vel.set(0, 0, 0);
});
await page.waitForTimeout(1500);
await page.screenshot({ path: 'shots/s12v_mountains_noon.png' });
console.log('shot mountains_noon');

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

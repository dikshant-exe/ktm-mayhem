// Race flow: jack a car, drive into the start gate, verify countdown ->
// racing -> checkpoint advance, shoot the gate at gameplay distance.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(400);
await page.evaluate(() => window.__giveCar());
await page.waitForTimeout(600);
// park just south of the gate, then teleport into it (headless slow-mo makes
// an actual drive-in take forever)
await page.evaluate(() => {
  const g = window.__game;
  g.state.vehicle.pos.set(0, 0, -42);
  g.state.vehicle.heading = Math.PI / 2;
  g.player.pos.set(0, 0, -42);
});
await page.waitForTimeout(500);
await page.screenshot({ path: 'shots/gate_approach.png' });
await page.evaluate(() => {
  const g = window.__game;
  g.state.vehicle.pos.set(0, 0, -30.5);
  g.player.pos.set(0, 0, -30.5);
});
await page.waitForTimeout(400);
const st1 = await page.evaluate(() => {
  const g = window.__game;
  return { race: g.races.state, hud: g.races.hud, driving: g.state.driving };
});
console.log('after drive:', JSON.stringify(st1));
await page.waitForTimeout(4500); // countdown 3.2s
const st2 = await page.evaluate(() => {
  const g = window.__game;
  return { race: g.races.state, cp: g.races.cpIdx, rivals: g.races.rivals.length };
});
console.log('after countdown:', JSON.stringify(st2));
await page.screenshot({ path: 'shots/gate_race.png' });
// race a while — floor it toward cp0 (north on x=0)
await page.keyboard.down('KeyW');
await page.waitForTimeout(6000);
await page.keyboard.up('KeyW');
const st3 = await page.evaluate(() => {
  const g = window.__game;
  const p = g.state.vehicle.pos;
  return { race: g.races.state, cp: g.races.cpIdx, pos: [+p.x.toFixed(0), +p.z.toFixed(0)], rivals: g.races.rivals.map(r => r.cpIdx) };
});
console.log('mid race:', JSON.stringify(st3));
await page.screenshot({ path: 'shots/gate_race2.png' });
console.log('ERRORS:', errors.length ? errors.join(' || ') : 'none');
await browser.close();
server.kill();
process.exit(0);

// Debug the jack step: what does E do near a tempo?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4181', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
page.on('pageerror', e => console.log('PAGEERR:', e.message.slice(0, 200)));
await page.goto('http://localhost:4181/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(400);
await page.evaluate(() => window.__giveCar());
await page.waitForTimeout(300);

const probe1 = await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find(o => o.kind === 'tempo');
  if (!v) return { noTempo: true };
  g.focus().pos.set(v.pos.x + 1.5, 0, v.pos.z);
  return { tempoPos: { x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1) }, wrecked: !!v.wrecked, mode: v.mode, focusIsPlayer: g.focus() === g.player };
});
console.log('probe1:', JSON.stringify(probe1));
await page.keyboard.press('KeyE'); // exit car
await page.waitForTimeout(400);
const probe2 = await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find(o => o.kind === 'tempo');
  const d = Math.hypot(g.player.pos.x - v.pos.x, g.player.pos.z - v.pos.z);
  return { driving: g.state.driving, distToTempo: +d.toFixed(2), tempoMode: v.mode, tempoWrecked: !!v.wrecked, playerPos: { x: +g.player.pos.x.toFixed(1), z: +g.player.pos.z.toFixed(1) } };
});
console.log('probe2:', JSON.stringify(probe2));
await page.keyboard.press('KeyE'); // should enter tempo
await page.waitForTimeout(600);
const probe3 = await page.evaluate(() => {
  const g = window.__game;
  return { driving: g.state.driving, kind: g.state.vehicle ? g.state.vehicle.kind : null, storyIdx: g.story.idx, storyState: g.story.state };
});
console.log('probe3:', JSON.stringify(probe3));
await browser.close(); server.kill(); process.exit(0);

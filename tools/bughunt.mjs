// 40s free-drive bug hunt: random throttle/steer/brake/handbrake inputs,
// vehicle jacks, chai stops; watch for page errors, NaNs, stuck states.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4183', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message.slice(0, 200)));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
await page.goto('http://localhost:4183/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(500);

const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'];
let report = [];
for (let i = 0; i < 20; i++) {
  const k = keys[Math.floor(Math.random() * keys.length)];
  await page.keyboard.down(k);
  await page.waitForTimeout(900 + Math.random() * 800);
  await page.keyboard.up(k);
  if (i === 6 || i === 14) {
    // occasionally jack another vehicle
    const kind = await page.evaluate(() => {
      const g = window.__game;
      if (g.state.driving) { g.input.exit && g.input.exit(); }
      return g.state.driving;
    });
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(400);
  }
  const st = await page.evaluate(() => {
    const g = window.__game;
    const f = g.focus();
    return {
      driving: g.state.driving, pos: +f.pos.x.toFixed(0) + ',' + +f.pos.z.toFixed(0),
      finite: Number.isFinite(f.pos.x + f.pos.z + f.pos.y),
      stars: g.police.stars, cash: g.state.cash, vehicles: g.vehicles.vehicles.length,
    };
  });
  report.push(st);
}
const bad = report.filter(r => !r.finite);
console.log('samples:', JSON.stringify(report.slice(0, 20)));
console.log('bad:', JSON.stringify(bad));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

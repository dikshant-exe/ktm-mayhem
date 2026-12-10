// Probe gameplay: enter vehicle, gain wanted stars, drive, screenshot chase.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.click('#startBtn');
await page.waitForTimeout(300);

// Enter nearest vehicle and drive
await page.keyboard.press('KeyE');
await page.waitForTimeout(300);
const s1 = await page.evaluate(() => {
  const g = window.__game;
  g.police.addCrime(3);
  return { driving: g.state.driving, kind: g.state.vehicle?.kind, stars: g.police.stars };
});
console.log('AFTER ENTER:', JSON.stringify(s1));

// Hold W for 6s while police chase
await page.keyboard.down('KeyW');
await page.waitForTimeout(6000);
await page.screenshot({ path: 'shots/probe_chase.png' });
const s2 = await page.evaluate(() => {
  const g = window.__game;
  const f = g.focus();
  return {
    pos: { x: +f.pos.x.toFixed(0), z: +f.pos.z.toFixed(0) },
    speed: g.state.driving ? +(g.state.vehicle.speed * 3.6).toFixed(0) : 0,
    stars: g.police.stars,
    health: g.state.vehicle?.health,
    cash: g.state.cash,
    raceState: g.races.state,
    mission: g.missions.state,
  };
});
console.log('AFTER CHASE:', JSON.stringify(s2));
await page.keyboard.up('KeyW');
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

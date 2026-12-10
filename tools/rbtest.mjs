import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.click('#startBtn');
await page.waitForTimeout(300);
await page.keyboard.press('KeyE');
await page.waitForTimeout(200);
await page.evaluate(() => { const g = window.__game; g.police.wanted = 4.2; g.police.rbCooldown = 0.5; });
await page.keyboard.down('KeyW');
await page.waitForTimeout(4000);
await page.evaluate(() => { const v = window.__game.state.vehicle; const g = window.__game; g.police.wanted = 0.5; g.police.onWantedChange(0); v.pos.set(-66.5, 0, 4); v.vel.set(20, 0, 0); });
await page.waitForTimeout(2500);
const info = await page.evaluate(() => {
  const g = window.__game;
  const v = g.state.vehicle;
  const p = g.police.roadblock;
  return { hasRB: !!p, pos: p ? { x: +p.cx.toFixed(0), z: +p.cz.toFixed(0) } : null,
           player: { x: +v.pos.x.toFixed(0), z: +v.pos.z.toFixed(0) },
           heading: +v.heading.toFixed(2), puncture: v.puncture };
});
console.log('ROADBLOCK:', JSON.stringify(info));
await page.screenshot({ path: 'shots/roadblock_hit.png' });
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

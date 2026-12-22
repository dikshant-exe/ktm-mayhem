// s46: is the bughunt "0.3 m in 4 s of throttle" a spawn wedge or physics?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4186', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
await page.goto('http://localhost:4186/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(500);
const probe = () => page.evaluate(() => {
  const g = window.__game; const f = g.focus();
  return { x: +f.pos.x.toFixed(1), z: +f.pos.z.toFixed(1), y: +f.pos.y.toFixed(1), driving: g.state.driving };
});
console.log('spawn:', await probe());
// On foot: rotate while walking — is it a wall or general stuckness?
await page.keyboard.down('KeyW'); await page.keyboard.down('KeyA');
await page.waitForTimeout(2000); await page.keyboard.up('KeyA');
await page.waitForTimeout(2000); await page.keyboard.up('KeyW');
console.log('after W+A 4s:', await probe());
// walk backwards
await page.keyboard.down('KeyS');
await page.waitForTimeout(2000); await page.keyboard.up('KeyS');
console.log('after S 2s:', await probe());
// enter vehicle, then reverse out
await page.keyboard.press('KeyE'); await page.waitForTimeout(600);
await page.keyboard.down('KeyW'); await page.waitForTimeout(1500);
const fwd = await probe();
await page.keyboard.up('KeyW');
await page.keyboard.down('KeyS'); await page.waitForTimeout(2000);
const rev = await probe();
await page.keyboard.up('KeyS');
console.log('veh W 1.5s:', fwd, ' then S 2s:', rev);
process.exit(0);

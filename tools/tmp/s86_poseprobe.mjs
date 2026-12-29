// s86: why do road-anchored poses render walls? Place the player, then poll
// focus + camera from NODE (page timers throttle in headless-shell — the
// s86 hung-probe lesson; the working tools use the __pump rAF shim for the
// same reason).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4631;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
console.log('server up');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 160)));
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 60000 });
for (let i = 0; i < 90; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
console.log('game ready:', await page.evaluate(() => !!window.__game).catch(() => 'evalfail'));
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(3000);
const read = () => page.evaluate(() => {
  const g = window.__game, f = g.focus();
  return [+f.pos.x.toFixed(1), +f.pos.z.toFixed(1), +g.camera.position.x.toFixed(1), +g.camera.position.z.toFixed(1)];
});
const POSES = [[44, -44, Math.PI], [-44, 44, Math.PI / 2], [44, -60, 0]];
for (const [x, z, h] of POSES) {
  await page.evaluate(([px, pz, ph]) => { window.__game.player.placeAt({ x: px, y: 0, z: pz }, ph); }, [x, z, h]);
  console.log('POSE', x, z, h.toFixed(2));
  for (let n = 0; n <= 50; n++) {
    if (n % 10 === 0) console.log('  t' + n, JSON.stringify(await read().catch(() => 'evalfail')));
    await page.waitForTimeout(100);
  }
}
await browser.close(); server.kill(); process.exit(0);

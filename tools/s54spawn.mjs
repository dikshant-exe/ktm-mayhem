// s54 dog-spawn census: dogs should now exist beyond the old ±120 spawn bound.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4345;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 320, height: 240 } });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
const out = await page.evaluate(() => {
  const ds = window.__game.peds.dogs.map(d => [Math.round(d.pos.x), Math.round(d.pos.z)]);
  const beyond = ds.filter(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) > 120).length;
  const onRoad = ds.filter(([x, z]) => Math.abs(x - Math.round(x / 46) * 46) < 4 || Math.abs(z - Math.round(z / 46) * 46) < 4).length;
  return { n: ds.length, beyond120: beyond, onRoadLines: onRoad, ds };
});
console.log(JSON.stringify(out));
await browser.close(); server.kill(); process.exit(0);

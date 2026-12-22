// s44 corridor census: mean peds in a 130m x 26m view corridor per probe
// point, player-anchored (visibility follows the player).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4317;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1000);

// corridors: [camPos, forward dir] approximated as origin + axis
const probes = [
  { x: -92, z: -150, axis: 'z', from: -185, to: -55 },  // north road looking south
  { x: 92, z: 150, axis: 'z', from: 85, to: 215 },
  { x: 180, z: 92, axis: 'x', from: 245, to: 115 },
  { x: -180, z: 138, axis: 'x', from: -245, to: -115 },
  { x: 138, z: -92, axis: 'z', from: -185, to: 0 },
  { x: -138, z: 92, axis: 'z', from: 25, to: 155 },
];
const out = [];
for (const p of probes) {
  await page.evaluate(([x, z]) => { window.__game.player.pos.set(x, 0, z); }, [p.x, p.z]);
  await page.waitForTimeout(1500);
  const n = await page.evaluate(([p]) => {
    const g = window.__game;
    let c = 0;
    for (const pd of g.peds.peds) {
      if (!pd.model.visible) continue;
      if (p.axis === 'z') {
        if (Math.abs(pd.pos.x - p.x) < 13 && pd.pos.z > p.from && pd.pos.z < p.to) c++;
      } else {
        if (Math.abs(pd.pos.z - p.z) < 13 && pd.pos.x > p.from && pd.pos.x < p.to) c++;
      }
    }
    return c;
  }, [p]);
  out.push({ ...p, inView: n });
  console.log(JSON.stringify(out[out.length - 1]));
}
const mean = out.reduce((s, o) => s + o.inView, 0) / out.length;
console.log('MEAN in-view peds:', mean);
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();
process.exit(0);

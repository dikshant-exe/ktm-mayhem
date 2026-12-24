// s51 chase probe: do cruisers actually converge on the player?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4323;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));

await page.goto(`http://localhost:4323/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => { document.querySelector('#startBtn')?.click(); });
await page.waitForTimeout(600);

// Give the player a vehicle with constant speed via manual sim steps:
// instead of setInterval (can't fire during a sync loop), set speed before
// every chunk.
for (let sec = 0; sec < 14; sec++) {
  const log = await page.evaluate(() => {
    const g = window.__game;
    const v = g.state.vehicle;
    if (!v) {
      g.player.pos.set(0, 0, -30);
      const s = g.vehicles.vehicles.find((x) => x.kind === 'scooter' && x.mode === 'parked');
      if (s) { s.pos.set(1.5, 0, -28.5); s.mesh.position.copy(s.pos); }
      window.__giveCar();
      g.police.addCrime(3);
    }
    const veh = g.state.vehicle;
    if (veh) { veh.speed = 12; veh.throttle = 1; }
    return veh ? veh.pos.toArray().map(n => +n.toFixed(1)) : null;
  });
  // 20 steps x 0.05 = 1s
  const cops = await page.evaluate(() => {
    const g = window.__game;
    const t = g.state.vehicle || g.player.pos;
    for (let i = 0; i < 20; i++) {
      if (g.state.vehicle) g.state.vehicle.speed = 12;
      window.__stepOnce(0.05);
    }
    return {
      p: (g.state.vehicle || g.player.pos).toArray?.().map(n => +n.toFixed(1)) || null,
      cops: g.police.cruisers.map(c => [+c.pos.x.toFixed(1), +c.pos.z.toFixed(1), +c.speed.toFixed(1)]),
      stars: g.police.stars,
      wrecked: g.state.vehicle?.wrecked || false,
    };
  });
  const dist = cops.cops.map(c => cops.p ? Math.hypot(c[0] - cops.p[0], c[1] - cops.p[2]).toFixed(0) : 'n/a');
  console.log(`t=${sec}s p=[${log}] stars=${cops.stars} wrecked=${cops.wrecked} cops=`, JSON.stringify(cops.cops), 'dists=', dist.join(','));
}
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

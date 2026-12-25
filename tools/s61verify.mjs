// s61 gates: qcar fleet boot, driver census, wheel pivots, police flash,
// wreck soot, night lamps.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4426;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

// 1. census: car names, wheel pivots, driver heads
const census = await page.evaluate(() => {
  const g = window.__game;
  const out = { cars: {}, noWheels: [], noSteer: [], police: 0 };
  for (const v of g.vehicles.vehicles) {
    const n = v.mesh.userData.carName || v.kind;
    out.cars[n] = (out.cars[n] || 0) + 1;
    if (v.kind === 'car') {
      const w = (v.mesh.userData.wheels || []).length;
      if (w !== 3) out.noWheels.push(n + ':' + w);
      if (!v.steer || v.steer.length !== 2) out.noSteer.push(n + ':' + (v.steer ? v.steer.length : 0));
    }
    if (v.kind === 'police') { out.police++; if (!v.lightbar) out.noSteer.push('police-nobar'); }
  }
  return out;
});
console.log('CENSUS', JSON.stringify(census));

// 2. driver head clamp census
const drivers = await page.evaluate(() => window.__driverProbe());
console.log('DRIVERS', JSON.stringify(drivers));

// 3. police: force wanted, step, verify cruiser + flash materials alive
const police = await page.evaluate(() => {
  const g = window.__game;
  g.police.wanted = 2;
  for (let i = 0; i < 40; i++) window.__stepOnce(1 / 30);
  const cops = g.vehicles.vehicles.filter(v => v.kind === 'police');
  const flash = cops.map(c => c.lightbar ? [+c.lightbar[0].material.emissiveIntensity.toFixed(2), +c.lightbar[1].material.emissiveIntensity.toFixed(2), c.lightbar[0].material.name] : null);
  return { n: cops.length, flash, wanted: g.police.wanted };
});
console.log('POLICE', JSON.stringify(police));

// 4. wreck one car -> soot materials applied
const wreck = await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find(v => v.kind === 'car' && v.mode === 'ai');
  v.takeDamage(200);
  let husked = 0, mats = 0;
  v.mesh.traverse(o => { if (o.isMesh) { mats++; if (/201d20|0d0f11/.test(o.material.color.getHexString()) || o.material.roughness > 0.8) husked++; } });
  return { wrecked: v.wrecked, mats, husked };
});
console.log('WRECK', JSON.stringify(wreck));

// 5. player enters a qcar + drives
const drive = await page.evaluate(() => {
  const g = window.__game;
  window.__giveCar();
  for (let i = 0; i < 20; i++) window.__stepOnce(1 / 30);
  const v = g.player.veh;
  return { veh: v ? (v.mesh.userData.carName || v.kind) : null, speed: v ? +v.speed.toFixed(2) : 0 };
});
console.log('DRIVE', JSON.stringify(drive));
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

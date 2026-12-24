// s51: fresh-eyes batch over the LEAST-RECENTLY-JUDGED gameplay systems.
// Recent sessions (44-50) polished only sky/mountains/weather; the last
// harsh judgments of police chase, race-in-progress, fireworks, market
// stalls, animals and crowd close-ups were s7-s11. Judge those now.
// Road-centre rule: camera/player x,z on multiples of 46 +/- 5.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4319;
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q, start = true) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  if (start) {
    await page.evaluate(() => document.querySelector('#startBtn')?.click());
    await page.waitForTimeout(800);
  }
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });
const step = (n, dt = 0.05) => page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) window.__stepOnce(dt); }, [n, dt]);

async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s51_${name}.png` });
  console.log('shot', name);
}

// Enter a parked vehicle at a road centre and carry it along the centreline
async function ride(z, heading = 0) {
  const kind = await page.evaluate(([z, heading]) => {
    const g = window.__game;
    g.player.pos.set(1.5, 0, z);
    g.player.heading = heading;
    const v = g.vehicles.vehicles.find((x) => x.kind === 'scooter' && x.mode === 'parked');
    if (v) { v.pos.set(1.5, 0, z + 1.5); v.mesh.position.copy(v.pos); }
    return window.__giveCar();
  }, [z, heading]);
  console.log('entered:', kind);
  await page.evaluate(() => {
    const g = window.__game;
    g.__carry = setInterval(() => {
      const v = g.state.vehicle;
      if (!v) { clearInterval(g.__carry); return; }
      v.pos.z -= 1.6;
      v.speed = 12;
    }, 120);
  });
}

// ============ 1. POLICE CHASE, DAY ============
await load('?time=0.5');
await ride(-30);
await page.evaluate(() => window.__game.police.addCrime(3));
await step(200); // 10s sim: cruisers spawn at ~90m and close in
await freeze();
const chase = await page.evaluate(() => {
  const g = window.__game;
  const v = g.state.vehicle;
  const cops = g.vehicles.vehicles.filter(x => x.kind === 'police');
  return { p: v ? v.pos.toArray() : g.player.pos.toArray(), cops: cops.map(c => c.pos.toArray()), stars: g.police.stars };
});
console.log('chase', JSON.stringify(chase));
{
  const [px, , pz] = chase.p;
  // behind the player looking forward — cruisers should be in frame
  await snap('chase_day_behind', [px + 1.5, 2.8, pz + 9], [px, 1.2, pz - 14], 62);
  // side view
  await snap('chase_day_side', [px - 11, 2.2, pz - 4], [px, 1.0, pz - 1], 55);
}
await thaw();

// ============ 2. POLICE CHASE, NIGHT (lightbar + siren pool) ============
await load('?time=0.93');
await ride(-30);
await page.evaluate(() => window.__game.police.addCrime(3));
await step(200);
await freeze();
await snap('chase_night_behind', [1.5, 2.8, -21], [0, 1.2, -44], 62);
await page.evaluate(() => {
  const g = window.__game;
  const cop = g.vehicles.vehicles.find(x => x.kind === 'police');
  if (cop) { g.__copPos = cop.pos.toArray(); }
});
await thaw();

// ============ 3. NAKABANDI ROADBLOCK (4+ stars) ============
await load('?time=0.5');
await ride(-30);
await page.evaluate(() => window.__game.police.addCrime(4.5));
await step(260);
await freeze();
await snap('nakabandi', [1.5, 3.4, -16], [0, 1.4, -48], 60);
await thaw();

// ============ 4. RACE IN PROGRESS (rivals on track) ============
await load('?time=0.5');
await ride(-30);
await page.evaluate(() => {
  const g = window.__game;
  // START ring is (0,0,-30) — we are already in it; force the countdown flow
  g.races.state = 'countdown';
  g.races.countdown = 3.3;
  g.races._spawnRivals();
});
await step(120); // countdown -> racing, rivals off the line
await freeze();
const race = await page.evaluate(() => {
  const g = window.__game;
  const v = g.state.vehicle;
  const rivals = g.vehicles.vehicles.filter(x => x.raceRival);
  return { p: v ? v.pos.toArray() : null, rivals: rivals.map(r => r.pos.toArray()), state: g.races.state };
});
console.log('race', JSON.stringify(race));
{
  const [px, , pz] = race.p || [1.5, 0, -40];
  await snap('race_action', [px + 4, 3.0, pz + 10], [px - 2, 1.2, pz - 16], 62);
}
await thaw();

// ============ 5. FIREWORKS, NIGHT ============
await load('?time=0.93');
await page.evaluate(() => { window.__game.player.pos.set(0, 0, -30); });
await page.evaluate(() => window.__game.fireworks.startChaos(60));
await step(70); // ~3.5s: rockets up, first bursts
await freeze();
await snap('fireworks_night', [0, 2.0, -14], [0, 9, -50], 58);
await thaw();

// ============ 6. MARKET STALL ROW, DAY ============
await load('?time=0.5');
await freeze();
// east footpath row at x=+6.6, z -38..-8; view from road centre
await snap('market_day', [0, 1.7, -20], [6.5, 1.6, -30], 55);
await snap('market_stall_close', [2.5, 1.9, -24], [6.8, 1.5, -30], 60);
await thaw();

// ============ 7. COW + DOG close-up, DAY ============
await load('?time=0.5');
await freeze();
const cow = await page.evaluate(() => {
  const g = window.__game;
  const list = (g.cows && g.cows.animals) || [];
  const c = list[0];
  return c ? c.pos ? c.pos.toArray() : c.group?.position.toArray() : null;
});
console.log('cow at', cow);
if (cow) await snap('cow_close', [cow[0] - 4.5, 2.2, cow[2] + 3], [cow[0], 1.4, cow[2]], 55);
await thaw();

// ============ 8. CROWD close-up, DAY ============
await load('?time=0.5');
await freeze();
const ped = await page.evaluate(() => {
  const g = window.__game;
  const list = (g.peds && g.peds.peds) || [];
  const p = list.find(x => x.group && x.group.position);
  return p ? p.group.position.toArray() : null;
});
console.log('ped at', ped);
if (ped) await snap('ped_close', [ped[0] - 3.5, 1.8, ped[2] + 2.5], [ped[0], 1.5, ped[2]], 58);
await thaw();

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

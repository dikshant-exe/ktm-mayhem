// s51b: corrected probes — cows/peds/rivals live on .cows/.peds/.rivals;
// police close-pass needs cops teleported into the scene (they spawn at 90m).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4321;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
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
  await page.screenshot({ path: `shots/s51b_${name}.png` });
  console.log('shot', name);
}

// 1. CLOSE police pass: 3 stars, cops pulled to ~16m behind the player on
//    the road, then 4s of sim so AI drives them in with sirens on.
await load('?time=0.5');
await page.evaluate(() => {
  const g = window.__game;
  g.player.pos.set(0, 0, -30);
  g.player.heading = 0;
  const v = g.vehicles.vehicles.find((x) => x.kind === 'scooter' && x.mode === 'parked');
  if (v) { v.pos.set(1.5, 0, -28.5); v.mesh.position.copy(v.pos); }
  window.__giveCar();
  g.police.addCrime(3);
  const cops = g.vehicles.vehicles.filter(x => x.kind === 'police').slice(0, 2);
  cops.forEach((c, i) => { c.pos.set(i ? -1.5 : 1.5, 0, -12 + i * 4); c.mesh.position.copy(c.pos); });
});
await step(80);
await freeze();
const copState = await page.evaluate(() => {
  const g = window.__game;
  const v = g.state.vehicle;
  const cops = g.vehicles.vehicles.filter(x => x.kind === 'police');
  return { p: v ? v.pos.toArray() : null, cops: cops.map(c => c.pos.toArray().map(n => +n.toFixed(1))), stars: g.police.stars };
});
console.log('cops', JSON.stringify(copState));
{
  const [px, , pz] = copState.p || [1.5, 0, -40];
  await snap('police_close_behind', [px + 1.2, 2.6, pz + 8], [px - 0.5, 1.2, pz - 10], 62);
  const [cx, , cz] = copState.cops[0] || [1.5, 0, -20];
  await snap('police_cruiser_close', [cx + 3.4, 2.0, cz + 3.6], [cx, 1.1, cz], 55);
}
await thaw();

// 2. RACE rivals on track (correct list: g.races.rivals)
await load('?time=0.5');
await page.evaluate(() => {
  const g = window.__game;
  g.player.pos.set(0, 0, -30);
  g.player.heading = 0;
  const v = g.vehicles.vehicles.find((x) => x.kind === 'scooter' && x.mode === 'parked');
  if (v) { v.pos.set(1.5, 0, -28.5); v.mesh.position.copy(v.pos); }
  window.__giveCar();
  g.races.state = 'countdown';
  g.races.countdown = 3.3;
  g.races._spawnRivals();
});
await step(150);
await freeze();
const race = await page.evaluate(() => {
  const g = window.__game;
  const v = g.state.vehicle;
  return { p: v ? v.pos.toArray().map(n => +n.toFixed(1)) : null, rivals: g.races.rivals.map(r => r.pos.toArray().map(n => +n.toFixed(1))), state: g.races.state };
});
console.log('race', JSON.stringify(race));
{
  const [px, , pz] = race.p || [1.5, 0, -40];
  const rv = race.rivals[0];
  await snap('race_field', [px + 5, 3.4, pz + 12], [px - 3, 1.2, pz - 20], 62);
  if (rv) await snap('race_rival_close', [rv[0] + 3.2, 2.2, rv[2] + 3.2], [rv[0], 1.2, rv[2]], 55);
}
await thaw();

// 3. COW close-up (g.cows.cows) + DOG
await load('?time=0.5');
await freeze();
const cow = await page.evaluate(() => {
  const g = window.__game;
  const list = g.cows.cows || [];
  const c = list.find(x => (x.group || x.mesh)?.position);
  return c ? (c.group || c.mesh).position.toArray().map(n => +n.toFixed(1)) : null;
});
console.log('cow', cow);
if (cow) await snap('cow_close', [cow[0] - 4.2, 2.4, cow[2] + 3.4], [cow[0], 1.5, cow[2]], 55);
await thaw();

// 4. PED close-up (g.peds.peds[].group)
await load('?time=0.5');
await freeze();
const ped = await page.evaluate(() => {
  const g = window.__game;
  const list = g.peds.peds || [];
  const p = list.find(x => x.group && x.group.position);
  return p ? p.group.position.toArray().map(n => +n.toFixed(1)) : null;
});
console.log('ped', ped);
if (ped) await snap('ped_close', [ped[0] - 3.2, 1.8, ped[2] + 2.6], [ped[0], 1.5, ped[2]], 58);
await thaw();

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

// s58 evidence batch — the least-recently-judged SCENES as themselves:
//   A. monsoon downpour (day canyon / day junction / night neon rain / far view)
//   B. stunt ramps (approach + side profile)
//   C. explosion at noon (fireball + 4s husk aftermath)
//   D. dawn street + east mountains
//   E. police close pass (re-verify the s51 chase fix holds)
// Rules baked in: preview serves STALE dist (built before run); freeze BEFORE
// every snap; cameras on road corridors (roads = k*46, +-5m); __applyFog once.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4371;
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
  await page.waitForTimeout(600);
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });
const step = (n, dt = 0.05) => page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) window.__stepOnce(dt); }, [n, dt]);
async function snap(name, from, to, fov = 58) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s58_${name}.png` });
  console.log('shot', name);
}
const hidePlayer = () => page.evaluate(() => {
  const g = window.__game;
  if (g.player && g.player.model) g.player.model.visible = false;
  const sc = g.player && g.player.vehicle && g.player.vehicle.model;
  if (sc) sc.visible = false;
});

// ---- A. MONSOON (forced via ?rain=1; timer pinned so it never dries out) ----
await load('?rain=1&time=0.5');
await page.evaluate(() => { window.__game.monsoon.timer = 99999; });
await step(30, 0.05); await freeze(); await hidePlayer();
console.log('rain', await page.evaluate(() => window.__game.monsoon.rain));
await snap('rain_day_canyon', [1.5, 1.7, 60], [0, 1.5, 0], 58);
await snap('rain_day_junction', [-46 + 2, 1.7, -38 + 18], [-46, 1.2, -50], 62);
await snap('rain_day_far', [0, 1.9, 138], [0, 8, 210], 58);
await thaw();
await load('?rain=1&time=0.97');
await page.evaluate(() => { window.__game.monsoon.timer = 99999; });
await step(30, 0.05); await freeze(); await hidePlayer();
await snap('rain_night_canyon', [1.5, 1.7, 60], [0, 1.5, 0], 58);
await snap('rain_night_neon', [-46 + 1.5, 1.7, -20], [-46, 1.4, -70], 58);
await thaw();

// ---- B. STUNT RAMPS (day) ----
await load('?time=0.5');
const ramps = await page.evaluate(() => (window.__game.stunts?.ramps || []).map(r => ({ x: +r.pos.x.toFixed(1), z: +r.pos.z.toFixed(1), a: +r.pos.y.toFixed(2), ang: r.angleY })));
console.log('ramps', JSON.stringify(ramps));
freeze(); await hidePlayer();
if (ramps[1]) {
  const r = ramps[1]; // (-86, 0) along +x
  await snap('ramp_approach', [r.x - 16, 1.7, r.z + 1.5], [r.x + 4, 1.6, r.z], 58);
  await snap('ramp_side', [r.x - 2, 1.7, r.z + 9], [r.x + 1, 1.4, r.z], 55);
}
thaw();

// ---- C. EXPLOSION at noon (parked target so the blast stays framed) ----
await load('?time=0.5');
await page.evaluate(() => {
  const g = window.__game;
  window.__giveCar();
  const me = g.state.vehicle;
  me.pos.set(0, 0, -60); me.heading = 0;
  const other = g.vehicles.vehicles.find(o => o !== me);
  other.pos.set(0, 0, -48); other.heading = 0;
  other.mode = 'parked'; other.speed = 0;
  window.__other = other;
});
await step(10);
await page.evaluate(() => { const g = window.__game; g.explosions.explode(window.__other.pos, 1); window.__other.takeDamage(999); });
freeze();
const boom = await page.evaluate(() => {
  const g = window.__game, o = window.__other;
  return { p: o.pos.toArray().map(n => +n.toFixed(1)), cam: g.camera.position.toArray().map(n => +n.toFixed(1)) };
});
await snap('boom_0.3s', [boom.p[0] + 2.5, 2.6, boom.p[2] + 9], [boom.p[0], 1.4, boom.p[2]], 62);
await snap('boom_street', [1.5, 1.7, -20], [0, 1.2, -52], 58);
await thaw();
await page.waitForTimeout(4000); await freeze();
await snap('boom_husk_4s', [boom.p[0] + 3, 2.2, boom.p[2] + 8], [boom.p[0], 1.0, boom.p[2]], 55);
thaw();

// ---- D. DAWN ----
await load('?time=0.30');
step(10); freeze(); await hidePlayer();
await snap('dawn_street', [1.5, 1.7, 60], [0, 1.5, 0], 58);
await snap('dawn_mountains_east', [138, 1.9, 46], [220, 26, 46], 58);
thaw();

// ---- E. POLICE CLOSE PASS (s51 fix re-verify) ----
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
await step(80); freeze();
const cop = await page.evaluate(() => {
  const g = window.__game;
  const cops = g.vehicles.vehicles.filter(x => x.kind === 'police');
  const v = g.state.vehicle;
  return { p: v ? v.pos.toArray().map(n => +n.toFixed(1)) : null, cops: cops.map(c => c.pos.toArray().map(n => +n.toFixed(1))), stars: g.police.stars };
});
console.log('cops', JSON.stringify(cop));
if (cop.cops[0]) {
  const [cx, , cz] = cop.cops[0];
  const [px, , pz] = cop.p || [1.5, 0, -40];
  await snap('police_chase', [px + 1.2, 2.6, pz + 8], [px - 0.5, 1.2, pz - 10], 62);
  await snap('police_close', [cx + 3.4, 2.0, cz + 3.6], [cx, 1.1, cz], 55);
}
thaw();

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

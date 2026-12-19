// s24 fresh-eyes batch: scenes never/rarely judged on their own —
// story giver spot (is there actually a person there?), police cruiser
// day+night, nakabandi roadblock approach, wreck aftermath, sunrise,
// race start gate glancing.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4221', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q) {
  await page.goto(`http://localhost:4221/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
}
async function snap(name, from, to) {
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s24_${name}.png` });
  console.log('shot', name);
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; });

// ---------- DAY ----------
await load('?time=0.5');

// 1) story giver spot: chai-run at ~(-20,26). Judge: is there a PERSON?
const spot = await page.evaluate(() => {
  const s = window.__game.story._def().spot;
  return { x: s.x, z: s.z };
});
console.log('giver spot', JSON.stringify(spot));
await freeze();
await snap('giver_close', [spot.x + 7, 1.7, spot.z + 9], [spot.x, 1.4, spot.z]);
await snap('giver_wide', [spot.x + 2, 1.8, spot.z + 20], [spot.x, 2.5, spot.z]);
await thaw();

// 2) wreck aftermath: blow a parked car, judge husk + scorch
const wreckPos = await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find(v => v.mode === 'parked');
  if (!v) return null;
  v.takeDamage(999);
  return { x: v.pos.x, z: v.pos.z };
});
if (wreckPos) {
  await page.waitForTimeout(2500);
  await freeze();
  await snap('wreck_after', [wreckPos.x + 8, 2.2, wreckPos.z + 8], [wreckPos.x, 1.0, wreckPos.z]);
  await thaw();
}

// 3) race start gate glancing (carried item)
await freeze();
await snap('gate_glance', [12, 1.8, -44], [0, 2.4, -30]);
await snap('gate_far', [-3, 1.8, -78], [0, 2.6, -30]);
await thaw();

// ---------- SUNRISE ----------
await load('?time=0.27');
await freeze();
await snap('sunrise_street', [0, 1.8, -60], [0, 2.2, 60]);
await snap('sunrise_ridge', [12, 1.8, 12], [-700, 120, -700]);
await thaw();

// ---------- NIGHT: police ----------
await load('?time=0.05');
await page.evaluate(() => { window.__giveCar(); });
await page.waitForTimeout(600);
await page.evaluate(() => { window.__game.police.addCrime(5); });
await page.waitForTimeout(5000);
const cruiser = await page.evaluate(() => {
  const g = window.__game;
  const c = g.police.cruisers[0];
  return c ? { x: c.pos.x, z: c.pos.z, h: c.heading } : null;
});
console.log('cruiser', JSON.stringify(cruiser));
if (cruiser) {
  await freeze();
  const fx = Math.sin(cruiser.h), fz = Math.cos(cruiser.h);
  await snap('cruiser_night', [cruiser.x - fx * 7 + 3, 1.8, cruiser.z - fz * 7], [cruiser.x, 1.1, cruiser.z]);
  await thaw();
}
// roadblock: stage directly, shot the approach
const rb = await page.evaluate(() => {
  const g = window.__game;
  const pv = g.player.vehicle;
  if (!pv) return null;
  pv.vel.set(0, 0, 12);
  g.police._spawnRoadblock(pv.pos, pv);
  return g.police.roadblock ? { cx: g.police.roadblock.cx, cz: g.police.roadblock.cz, vertical: g.police.roadblock.vertical } : null;
});
console.log('roadblock', JSON.stringify(rb));
if (rb) {
  await freeze();
  const from = rb.vertical ? [rb.cx, 1.8, rb.cz - 26] : [rb.cx - 26, 1.8, rb.cz];
  const to = rb.vertical ? [rb.cx, 1.0, rb.cz] : [rb.cx, 1.0, rb.cz];
  await snap('roadblock', from, to);
  await thaw();
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

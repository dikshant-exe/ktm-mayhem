// s25 probe b: traffic in motion (lower speed filter), live deliver mission
// marker, cruiser lightbar world-position census.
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
  await page.screenshot({ path: `shots/s25_${name}.png` });
  console.log('shot', name);
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; });

// ---------- DAY: cruiser lightbar census ----------
await load('?time=0.5');
await page.evaluate(() => { window.__giveCar(); });
await page.waitForTimeout(500);
await page.evaluate(() => { window.__game.police.addCrime(6); });
await page.waitForTimeout(6000);
{
  const census = await page.evaluate(() => {
    const g = window.__game;
    const out = [];
    for (const c of g.police.cruisers) {
      const m = c.mesh || c.model;
      if (!m) continue;
      const box = new window.__game.THREE.Box3().setFromObject(m);
      out.push({ pos: [c.pos.x.toFixed(1), c.pos.z.toFixed(1)], h: c.heading, top: box.max.y.toFixed(2), n: m.children ? m.children.length : -1 });
    }
    return { cruisers: out, total: g.police.cruisers.length };
  });
  console.log('census', JSON.stringify(census));
  // stage ONE cruiser alone: teleport others away? instead shot the closest cruiser from rear 3/4 with nothing behind
  const c0 = await page.evaluate(() => {
    const g = window.__game;
    const pv = g.state.vehicle;
    const cs = g.police.cruisers;
    let best = null, bd = 1e9;
    for (const c of cs) { const d = c.pos.distanceTo(pv.pos); if (d < bd) { bd = d; best = c; } }
    // push the player far so nothing of ours photobombs
    return best ? { x: best.pos.x, z: best.pos.z, h: best.heading, d: bd } : null;
  });
  console.log('closest cruiser', JSON.stringify(c0));
  await page.evaluate(([c]) => {
    const g = window.__game;
    // move player vehicle 60m away so only the cruiser + street are in frame
    const pv = g.state.vehicle;
    pv.pos.set(c.x + 60, 0, c.z + 60);
    pv.vel.set(0, 0, 0);
  }, [c0]);
  await page.waitForTimeout(400);
  const c1 = await page.evaluate(() => {
    const g = window.__game;
    const c = g.police.cruisers[0];
    return { x: c.pos.x, z: c.pos.z, h: c.heading };
  });
  await freeze();
  const fx = Math.sin(c1.h), fz = Math.cos(c1.h);
  await snap('cruiser_rear34', [c1.x - fx * 6.5 + 3.2, 1.7, c1.z - fz * 6.5 + 3.2], [c1.x, 1.0, c1.z]);
  await thaw();
}

// ---------- DAY: traffic in motion (any speed) ----------
{
  const tv = await page.evaluate(() => {
    const g = window.__game;
    const drv = g.vehicles.vehicles.filter(v => v.mode === 'ai');
    const ranked = drv.map(v => ({ x: v.pos.x, z: v.pos.z, h: v.heading, s: Math.hypot(v.vel.x, v.vel.z) })).sort((a, b) => b.s - a.s);
    return ranked.slice(0, 4);
  });
  console.log('ai speeds', JSON.stringify(tv));
  await freeze();
  let i = 0;
  for (const v of tv) {
    if (v.s < 1) continue;
    const fx = Math.sin(v.h), fz = Math.cos(v.h);
    await snap(`traffic_${i++}`, [v.x - fx * 7 + 4, 1.6, v.z - fz * 7 + 3], [v.x, 0.9, v.z]);
  }
  await thaw();
}

// ---------- DAY: deliver mission marker live ----------
await load('?time=0.5');
{
  await page.evaluate(() => {
    const g = window.__game;
    g.story.idx = 0;
    g.story.state = 'active';
    g.story._startObjective();
  });
  await page.waitForTimeout(1200);
  const mk = await page.evaluate(() => {
    const g = window.__game;
    return { goal: g.story.markerGoal.position.toArray().slice(0, 2), vis: g.story.markerGoal.visible, obj: g.story.objectiveText() };
  });
  console.log('marker', JSON.stringify(mk));
  await freeze();
  if (mk.vis) {
    await snap('mission_marker', [mk.goal[0] + 7, 1.8, mk.goal[2] + 11], [mk.goal[0], 1.5, mk.goal[2]]);
    await snap('mission_marker_far', [mk.goal[0] - 18, 1.7, mk.goal[2] - 26], [mk.goal[0], 2.5, mk.goal[2]]);
  }
  await thaw();
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

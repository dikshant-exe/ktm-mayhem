// s25 probe c: traffic close-ups via v.speed (lane-follow AI), deliver
// marker with correct z, cruiser pinned before freeze.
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

// ---------- DAY: traffic in motion ----------
await load('?time=0.5');
await page.waitForTimeout(2500);
{
  const tv = await page.evaluate(() => {
    const g = window.__game;
    const ranked = g.vehicles.vehicles
      .filter(v => v.mode === 'ai' && v.speed > 3)
      .map(v => ({ x: v.pos.x, z: v.pos.z, h: v.heading, s: v.speed }))
      .sort((a, b) => b.s - a.s);
    return ranked.slice(0, 3);
  });
  console.log('moving ai', JSON.stringify(tv));
  await freeze();
  let i = 0;
  for (const v of tv) {
    const fx = Math.sin(v.h), fz = Math.cos(v.h);
    await snap(`traffic_${i++}`, [v.x - fx * 7 + 4, 1.6, v.z - fz * 7 + 3], [v.x, 0.9, v.z]);
  }
  await thaw();
}

// ---------- DAY: cruiser pinned at its natural chase spot ----------
await load('?time=0.5');
await page.evaluate(() => { window.__giveCar(); });
await page.waitForTimeout(500);
await page.evaluate(() => { window.__game.police.addCrime(3); });
await page.waitForTimeout(7000);
{
  const c1 = await page.evaluate(() => {
    const g = window.__game;
    const pv = g.state.vehicle;
    const cs = g.police.cruisers || [];
    let best = null, bd = 1e9;
    for (const c of cs) { const d = c.pos.distanceTo(pv.pos); if (d < bd) { bd = d; best = c; } }
    return best ? { x: best.pos.x, z: best.pos.z, h: best.heading, d: bd } : null;
  });
  console.log('cruiser', JSON.stringify(c1));
  if (c1) {
    await freeze();
    const fx = Math.sin(c1.h), fz = Math.cos(c1.h);
    await snap('cruiser_rear34', [c1.x - fx * 6.5 + 3.2, 1.7, c1.z - fz * 6.5 + 3.2], [c1.x, 1.0, c1.z]);
    await snap('cruiser_front34', [c1.x + fx * 7 + 3, 1.6, c1.z + fz * 7 + 3], [c1.x, 1.0, c1.z]);
    await thaw();
  }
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
    const p = g.story.markerGoal.position;
    return { x: p.x, y: p.y, z: p.z, vis: g.story.markerGoal.visible };
  });
  console.log('marker', JSON.stringify(mk));
  await freeze();
  await snap('mission_marker', [mk.x + 7, 1.8, mk.z + 11], [mk.x, 1.5, mk.z]);
  await snap('mission_marker_far', [mk.x - 18, 1.7, mk.z - 26], [mk.x, 2.5, mk.z]);
  await thaw();
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

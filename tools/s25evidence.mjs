// s25 fresh-eyes batch: scenes never or rarely judged on their own —
// the hero ON FOOT (never judged up close), a live mission in progress,
// AI traffic in motion, a daytime police chase, animals at natural spawn,
// and the overhead wire canopy from below.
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
// rig needs mixer ticks before freeze or characters T-pose
const pose = (ms) => page.waitForTimeout(ms);

// ---------- DAY: hero on foot ----------
await load('?time=0.5');
const pp = await page.evaluate(() => {
  const g = window.__game;
  const p = g.player;
  return { x: p.pos.x, z: p.pos.z, h: p.heading };
});
console.log('player', JSON.stringify(pp));
await pose(1200);
await freeze();
{
  const { x, z, h } = pp;
  // front 3/4, medium
  const fx = Math.sin(h), fz = Math.cos(h);
  await snap('hero_front', [x + fx * 4 + 2.2, 1.6, z + fz * 4 + 1.6], [x, 1.0, z]);
  await snap('hero_close', [x + fx * 2.4 + 1.0, 1.4, z + fz * 2.4 + 0.8], [x, 1.0, z]);
  // behind, walking pose (thaw briefly after to get mid-walk? keep frozen)
  await snap('hero_back', [x - fx * 5 + 1.5, 1.9, z - fz * 5], [x, 1.1, z]);
}
await thaw();

// ---------- DAY: AI traffic in motion on a main road ----------
{
  // find driving vehicles, pick two, judge side-on
  const tv = await page.evaluate(() => {
    const g = window.__game;
    const drv = g.vehicles.vehicles.filter(v => v.mode === 'ai' && v.vel && (Math.abs(v.vel.x) + Math.abs(v.vel.z)) > 4);
    return drv.slice(0, 3).map(v => ({ x: v.pos.x, z: v.pos.z, h: v.heading, s: Math.abs(v.vel.x) + Math.abs(v.vel.z) }));
  });
  console.log('driving', JSON.stringify(tv));
  await freeze();
  for (let i = 0; i < Math.min(tv.length, 3); i++) {
    const v = tv[i];
    const fx = Math.sin(v.h), fz = Math.cos(v.h);
    await snap(`traffic_${i}`, [v.x - fx * 7 + 4, 1.7, v.z - fz * 7 + 3], [v.x, 0.9, v.z]);
  }
  await thaw();
}

// ---------- DAY: animals at natural spawn ----------
{
  const cows = await page.evaluate(() => {
    const g = window.__game;
    const arr = (g.cows && g.cows.cows) || [];
    return arr.slice(0, 2).map(c => ({ x: c.pos.x, z: c.pos.z }));
  });
  console.log('cows', JSON.stringify(cows));
  await freeze();
  for (let i = 0; i < Math.min(cows.length, 2); i++) {
    const c = cows[i];
    await snap(`cow_${i}`, [c.x + 3.4, 1.5, c.z + 3.0], [c.x, 0.8, c.z]);
  }
  await thaw();
}

// ---------- DAY: police chase ----------
await load('?time=0.5');
await page.evaluate(() => { window.__giveCar(); });
await page.waitForTimeout(600);
await page.evaluate(() => { window.__game.police.addCrime(6); });
await page.waitForTimeout(6000);
{
  const st = await page.evaluate(() => {
    const g = window.__game;
    const c = g.police.cruisers && g.police.cruisers[0];
    const pv = g.state.vehicle;
    return { c: c ? { x: c.pos.x, z: c.pos.z, h: c.heading } : null, p: pv ? { x: pv.pos.x, z: pv.pos.z } : null };
  });
  console.log('chase', JSON.stringify(st));
  await freeze();
  if (st.c) {
    const fx = Math.sin(st.c.h), fz = Math.cos(st.c.h);
    await snap('chase_cruiser_day', [st.c.x - fx * 8 + 4, 1.7, st.c.z - fz * 8 + 3], [st.c.x, 1.0, st.c.z]);
  }
  await thaw();
}

// ---------- DAY: live mission in progress (chapter 2: jack a tempo) ----------
await load('?time=0.5');
{
  // start chapter 2
  await page.evaluate(() => {
    const g = window.__game;
    g.story.idx = 1;
    g.story.state = 'active';
  });
  await page.waitForTimeout(1500);
  const mk = await page.evaluate(() => {
    const g = window.__game;
    return { goal: g.story.markerGoal.position.toArray(), vis: g.story.markerGoal.visible };
  });
  console.log('marker', JSON.stringify(mk));
  await freeze();
  if (mk.vis) {
    await snap('mission_marker', [mk.goal[0] + 6, 1.8, mk.goal[2] + 10], [mk.goal[0], 1.4, mk.goal[2]]);
  }
  await thaw();
}

// ---------- DAY: wire canopy from below, narrow street ----------
await freeze();
await snap('wires_up', [1.5, 1.7, -60], [0, 7.5, 0]);
await snap('wires_up2', [-20, 1.7, -20], [10, 8, 20]);
await thaw();

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

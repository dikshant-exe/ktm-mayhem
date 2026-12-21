// s40 verify — re-shoot the states after the fixes:
//   1. shop census (bays must now clear building footprints across loads)
//   2. respray / repair / garage in action, street-side cameras
//   3. busted tableau mid-beat (held cruiser + constable + overlay)
//   4. signal heads with honest poses (front-on this time)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4319;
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
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; });
const step = (n) => page.evaluate((n) => { for (let i = 0; i < n; i++) window.__stepOnce(1 / 30); }, n);
async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s40v_${name}.png` });
  console.log('shot', name);
}
const clearStreets = () => page.evaluate(() => {
  const g = window.__game;
  for (const v of g.vehicles.vehicles) {
    if (v === g.state.vehicle || v.kind === 'police') continue;
    v.pos.set(120 + Math.random() * 40, 0, v.pos.z); v.mesh.position.copy(v.pos);
  }
});
// Stand a camera ON the nearest road line, 13m south of the bay, looking at it.
const roadVantage = (bay) => page.evaluate(([bx, bz]) => {
  const g = window.__game;
  const roads = [-184, -138, -92, -46, 0, 46, 92, 138, 184];
  const rx = roads.reduce((a, r) => Math.abs(r - bx) < Math.abs(a - bx) ? r : a, roads[0]);
  return [rx, 2.4, bz + 13];
}, bay);

// ---------- 1. census across loads ----------
const names = ['paint', 'repair', 'garage'];
for (let run = 0; run < 3; run++) {
  await load('?time=0.5');
  const out = await page.evaluate((names) => {
    const g = window.__game;
    const obs = g.city.obstacles;
    const res = [];
    for (let i = 0; i < g.shops.shops.length; i++) {
      const s = g.shops.shops[i];
      const hits = [];
      for (const o of obs) {
        const dx = Math.max(Math.abs(s.world.x - o.x) - o.hw, 0);
        const dz = Math.max(Math.abs(s.world.z - o.z) - o.hz, 0);
        const d = Math.hypot(dx, dz);
        if (d < 1.1 && d > 0.01) hits.push({ d: +d.toFixed(2) });
        // exact-containment check too (bay centre inside a footprint)
        if (Math.abs(s.world.x - o.x) < o.hw && Math.abs(s.world.z - o.z) < o.hz) hits.push({ inside: true, x: +o.x.toFixed(1), z: +o.z.toFixed(1) });
      }
      res.push({ shop: names[i], pos: [+s.pos.x.toFixed(1), +s.pos.z.toFixed(1)], hits });
    }
    return res;
  }, names);
  console.log('census', run, JSON.stringify(out));
}

// ---------- 2. shop actions, street-side cameras ----------
await load('?time=0.5');
{
  await clearStreets();
  await page.evaluate(() => { const g = window.__game; g.state.cash = 1000; return window.__giveCar(); });
  for (const [i, kind] of [['0', 'paint'], ['1', 'repair'], ['2', 'garage']]) {
    const bay = await page.evaluate((i) => {
      const g = window.__game;
      const s = g.shops.shops[+i];
      const v = g.state.vehicle;
      v.pos.set(s.world.x, 0, s.world.z);
      v.heading = 0; v.speed = 0; v.vel.set(0, 0, 0);
      v.mesh.position.copy(v.pos); v.mesh.rotation.y = 0;
      if (+i === 1) { v.health = 15; v.applyDamageLook(); }
      return { x: s.world.x, z: s.world.z };
    }, i);
    const cam = await roadVantage([bay.x, bay.z]);
    await freeze();
    await snap(`${kind}_bay`, cam, [bay.x, 0.9, bay.z], 52);
    await thaw();
    // pin the vehicle in place while the sim steps (collisions can nudge it)
    const res = await page.evaluate(({ i, kind }) => {
      const g = window.__game;
      const s = g.shops.shops[+i];
      const v = g.state.vehicle;
      let frames = 0;
      const before = kind === 'paint' ? v.mesh.userData.paint.color.getHexString() : kind === 'repair' ? v.health : g.vehicles.vehicles.length;
      while (frames < 100) {
        v.pos.set(s.world.x, 0, s.world.z); v.speed = 0; v.vel.set(0, 0, 0);
        v.mesh.position.copy(v.pos);
        window.__stepOnce(1 / 30);
        frames++;
        const now = kind === 'paint' ? v.mesh.userData.paint.color.getHexString() : kind === 'repair' ? v.health : g.vehicles.vehicles.length;
        if (now !== before) break;
      }
      const after = kind === 'paint' ? v.mesh.userData.paint.color.getHexString() : kind === 'repair' ? v.health : g.vehicles.vehicles.length;
      return { frames, before, after, toast: document.querySelector('#toast')?.textContent };
    }, { i: +i, kind });
    console.log(kind, JSON.stringify(res));
    const cam2 = await roadVantage([bay.x, bay.z]);
    await freeze();
    await snap(`${kind}_after`, cam2, [bay.x, 0.9, bay.z], 52);
    await thaw();
  }
}

// ---------- 3. busted tableau ----------
await load('?time=0.5');
{
  await clearStreets();
  await page.evaluate(() => {
    const g = window.__game;
    g.state.cash = 400;
    g.player.placeAt({ x: 0, y: 0, z: 30 }, Math.PI);
    g.police.wanted = 2.2; g.police.lastCrime = 0;
    const v = new (g.vehicles.vehicles[0].constructor)('police', 'police');
    v.pos.set(0.6, 0, 33.6);
    v.heading = Math.atan2(0 - 0.6, 30 - 33.6);
    v.speed = 0; v.vel.set(0, 0, 0);
    v.mesh.position.copy(v.pos); v.mesh.rotation.y = v.heading;
    g.vehicles.add(v);
    g.police.cruisers.push(v);
  });
  const bust = await page.evaluate(() => {
    const g = window.__game;
    let frames = 0;
    while (g.police.bustedSeq <= 0 && frames < 200) { window.__stepOnce(1 / 30); frames++; }
    // hold mid-beat (~1.2s in)
    for (let k = 0; k < 36; k++) window.__stepOnce(1 / 30);
    return {
      frames,
      seq: g.police.bustedSeq,
      cruiser: !!g.police.bustedCruiser,
      overlayShown: document.getElementById('busted')?.classList.contains('show'),
      fine: document.getElementById('bustedFine')?.textContent,
      cruisers: g.police.cruisers.length,
      pPos: [g.player.pos.x, g.player.pos.z],
      cPos: g.police.bustedCruiser ? [g.police.bustedCruiser.pos.x, g.police.bustedCruiser.pos.z] : null,
    };
  });
  console.log('bust', JSON.stringify(bust));
  await freeze();
  await snap('busted_beat', [0, 1.65, 23.5], [0, 1.3, 32], 58);
  await snap('busted_beat_hi', [5.5, 8, 21], [0, 1.0, 31], 55);
  await thaw();
  const after = await page.evaluate(() => {
    const g = window.__game;
    let frames = 0;
    while (g.police.bustedSeq > 0 && frames < 200) { window.__stepOnce(1 / 30); frames++; }
    return { cruisers: g.police.cruisers.length, overlay: document.getElementById('busted')?.classList.contains('show') };
  });
  console.log('beat end', JSON.stringify(after));
  await freeze();
  await snap('busted_cleared', [0, 1.65, 23.5], [0, 1.3, 32], 58);
  await thaw();
}

// ---------- 4. signals, honest poses ----------
await load('?time=0.5');
{
  await freeze();
  await page.evaluate(() => { const g = window.__game; g.trafficLights.t = 2; g.trafficLights._apply(0.1); });
  // NS head front faces +Z: stand north of it looking south
  await snap('signal_day_NS_from_N', [6.2, 1.75, 12.5], [6.2, 3.55, 6.4], 44);
  // EW head front faces -X: stand west of it looking east
  await snap('signal_day_EW_from_W', [-0.5, 1.75, 6.2], [6.0, 2.15, 6.2], 40);
  await page.evaluate(() => { const g = window.__game; g.trafficLights.t = 12; g.trafficLights._apply(0.1); });
  await snap('signal_day_EW_from_W_green', [-0.5, 1.75, 6.2], [6.0, 2.15, 6.2], 40);
  await thaw();
}
await load('?time=0.94');
{
  await freeze();
  await page.evaluate(() => { const g = window.__game; g.trafficLights.t = 2; g.trafficLights._apply(1); });
  await snap('signal_night_NS_from_N', [6.2, 1.75, 12.5], [6.2, 3.55, 6.4], 44);
  await page.evaluate(() => { const g = window.__game; g.trafficLights.t = 12; g.trafficLights._apply(1); });
  await snap('signal_night_EW_from_W', [-0.5, 1.75, 6.2], [6.0, 2.15, 6.2], 40);
  await thaw();
}

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

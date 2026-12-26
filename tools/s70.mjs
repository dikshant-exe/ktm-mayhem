// s70: parked police cruisers (jackable), lightbar dials, tipped-scooter probe.
// Segments:
//  A. census parked cruisers; noon close-up (lightbar must NOT glow at day)
//  B. jack one via real KeyE: driving=true, kind police, wanted=2, toast;
//     driven cruiser shot + flashing lightbar probe
//  C. exit, re-enter: no double crime (stars unchanged)
//  D. night parked cruiser close-up (time write THEN pumps — s69g lesson)
//  E. scripted scooter drive, sample mesh roll + speedo consistency
//     (the s69e "tipped scooter + stale speedo" carried item)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4477;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) {
  try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); }
}
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(() => {
  let t = 0;
  performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => {
    let done = 0;
    for (let i = 0; i < n; i++) {
      const q = cbs.splice(0);
      if (!q.length) break;
      for (const cb of q) cb(t);
      done++;
    }
    return done;
  };
});

await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) {
  if (await page.evaluate(() => !!window.__game).catch(() => false)) break;
  await page.waitForTimeout(2000);
  if (i % 10 === 9) console.log('waiting for __game...', i);
}
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  window.__realRender = g.renderer.render.bind(g.renderer);
  window.__stub = () => { g.renderer.render = () => {}; };
  window.__unstub = () => { g.renderer.render = window.__realRender; };
  window.__stub();
  window.__froze = (px, py, pz, tx, ty, tz, fov) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov || 55, 16 / 9, 0.05, 4000);
    cam.position.set(px, py, pz);
    cam.lookAt(tx, ty, tz);
    cam.updateMatrixWorld(true);
    window.__applyFog(0.5);
    window.__unstub();
    g.renderer.render(g.scene, cam);
    window.__stub();
  };
});
const shot = async (name) => {
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/${name}.png`, timeout: 120000 });
  console.log('shot', name, errors[0] || '');
};
// s70 lesson: a liveFrame (pumped game tick) after __froze renders the GAME
// camera over the frozen frame — the noon close-up came back black. The
// frozen render must be the LAST presented frame (s70b pattern): present =
// wait for the compositor, never pump.
const presentFrozen = () => page.waitForTimeout(150);

// ---------- A. census + noon parked close-up ----------
const census = await page.evaluate(() => {
  const g = window.__game;
  const cops = g.vehicles.vehicles.filter(v => v.kind === 'police' && v.mode === 'parked');
  return cops.map(v => ({ x: v.pos.x, z: v.pos.z, h: v.heading, bars: !!v.lightbar }));
});
console.log('parked cruisers:', JSON.stringify(census));
if (!census.length) { console.log('FAIL: no parked cruisers'); }
else {
  const c0 = census[0];
  await page.evaluate((c) => {
    const g = window.__game;
    const v = g.vehicles.vehicles.find(v => v.kind === 'police' && v.mode === 'parked');
    const fwd = { x: Math.sin(v.heading), z: Math.cos(v.heading) };
    // front-3/4 from the road side
    window.__froze(v.pos.x + fwd.x * 5.2 + fwd.z * 2.6, 1.55, v.pos.z + fwd.z * 5.2 - fwd.x * 2.6, v.pos.x, 0.9, v.pos.z, 50);
  }, c0);
  await presentFrozen();
  await shot('s70_cop_parked_noon');
  const barDay = await page.evaluate(() => {
    const v = window.__game.vehicles.vehicles.find(v => v.kind === 'police' && v.mode === 'parked');
    return v.lightbar ? v.lightbar.map(b => +b.material.emissiveIntensity.toFixed(3)) : null;
  });
  console.log('parked lightbar @noon:', JSON.stringify(barDay));
}

// ---------- B. jack ----------
const jack = await page.evaluate(async () => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find(v => v.kind === 'police' && v.mode === 'parked');
  g.state.driving = false;
  if (g.state.vehicle) { g.state.vehicle.mode = 'parked'; g.state.vehicle = null; }
  g.player.pos.set(v.pos.x + 2.4, 0, v.pos.z);
  return { px: v.pos.x + 2.4, pz: v.pos.z, wantedBefore: g.police.stars };
});
console.log('pre-jack:', JSON.stringify(jack));
await page.keyboard.press('KeyE');
await page.evaluate(() => { window.__pump(3); });
const jackState = await page.evaluate(() => {
  const g = window.__game;
  return {
    driving: g.state.driving, kind: g.state.vehicle?.kind, label: document.getElementById('vehicleName')?.textContent,
    stars: g.police.stars, bars: g.state.vehicle?.lightbar?.map(b => +b.material.emissiveIntensity.toFixed(2)),
    hint: document.getElementById('enterHint')?.textContent ?? null,
  };
});
console.log('post-jack:', JSON.stringify(jackState));
// driven cruiser 3/4 + flashing bar over pumps
const flash = await page.evaluate(() => {
  const g = window.__game;
  const v = g.state.vehicle;
  const seq = [];
  for (let i = 0; i < 24; i++) {
    window.__pump(1);
    if (i % 4 === 0) seq.push(v.lightbar.map(b => +b.material.emissiveIntensity.toFixed(2)));
  }
  return seq;
});
console.log('driven lightbar flash seq:', JSON.stringify(flash));
await page.evaluate(() => {
  const g = window.__game;
  const v = g.state.vehicle;
  const fwd = { x: Math.sin(v.heading), z: Math.cos(v.heading) };
  window.__froze(v.pos.x + fwd.x * 5.2 + fwd.z * 2.6, 1.55, v.pos.z + fwd.z * 5.2 - fwd.x * 2.6, v.pos.x, 0.9, v.pos.z, 50);
});
await presentFrozen();
await shot('s70_cop_driven_noon');

// ---------- C. exit + re-enter: no double crime ----------
const rejack = await page.evaluate(() => {
  const g = window.__game;
  const starsBefore = g.police.stars;
  // exit like the game does: walk out then re-enter via E
  g.input.enterPressed = true;
  window.__pump(3);
  const exited = !g.state.driving;
  window.__pump(2);
  g.input.enterPressed = true;
  window.__pump(3);
  return { starsBefore, exited, starsAfterRejack: g.police.stars, driving: g.state.driving, kind: g.state.vehicle?.kind };
});
console.log('rejack:', JSON.stringify(rejack));

// ---------- D. night parked cruiser close-up ----------
const night = await page.evaluate(() => {
  const g = window.__game;
  g.input.enterPressed = true; // hop out
  window.__pump(3);
  g.police.wanted = 0;
  for (const c of [...g.police.cruisers]) { try { g.police._retireCruiser(c); } catch {} }
  g.dayNight.time = 0.94;
  window.__pump(14); // s69g lesson: pumps AFTER the time write
  const v = g.vehicles.vehicles.find(v => v.kind === 'police' && v.mode === 'parked');
  return {
    t: g.dayNight.time, nightF: g.dayNight.nightFactor,
    pos: { x: v.pos.x, z: v.pos.z, h: v.heading },
    bars: v.lightbar.map(b => +b.material.emissiveIntensity.toFixed(2)),
    head: v.headlight ? +v.headlight.emissiveIntensity.toFixed(2) : null,
  };
});
console.log('night:', JSON.stringify(night));
await page.evaluate((n) => {
  const fwd = { x: Math.sin(n.h), z: Math.cos(n.h) };
  window.__froze(n.pos.x + fwd.x * 5.2 + fwd.z * 2.6, 1.55, n.pos.z + fwd.z * 5.2 - fwd.x * 2.6, n.pos.x, 0.9, n.pos.z, 50);
}, night);
await presentFrozen();
await shot('s70_cop_parked_night');

// ---------- E. scripted scooter drive: roll + speedo consistency ----------
const drive = await page.evaluate(() => {
  const g = window.__game;
  g.police.wanted = 0;
  for (const c of [...g.police.cruisers]) { try { g.police._retireCruiser(c); } catch {} }
  g.dayNight.time = 0.5;
  window.__pump(10);
  window.__giveCar();
  const v = g.state.vehicle;
  if (!v) return { fail: 'no vehicle' };
  // force the start scooter if __giveCar grabbed something else
  const v2 = v.kind === 'scooter' ? v : null;
  if (!v2) {
    v.mode = 'parked'; g.state.vehicle = null; g.state.driving = false;
    const sc = window.__spawnKind('scooter');
    sc.parkAt(new (sc.pos.constructor)(0.8, 0, 20), 0);
    g.player.pos.set(sc.pos.x + 1.6, 0, sc.pos.z);
    g.input.enterPressed = true;
    window.__pump(3);
  }
  const vv = g.state.vehicle;
  if (!vv || vv.kind !== 'scooter') return { fail: 'not on scooter: ' + vv?.kind };
  const samples = [];
  const K = g.input._keys;
  for (let seg = 0; seg < 10; seg++) {
    // throttle + alternating steer via the real key set (input.update()
    // recomputes throttle/steer from _keys every tick)
    K.add('ArrowUp');
    if (seg % 2 === 0) K.add('ArrowLeft'); else K.add('ArrowRight');
    window.__pump(24);
    K.delete('ArrowLeft'); K.delete('ArrowRight');
    samples.push({
      rz: +vv.mesh.rotation.z.toFixed(3), rx: +vv.mesh.rotation.x.toFixed(3),
      spd: +vv.speed.toFixed(1), driving: g.state.driving,
      hud: document.getElementById('speedNum')?.textContent,
      wrecked: vv.wrecked, pos: [Math.round(vv.pos.x), Math.round(vv.pos.z)],
    });
  }
  K.delete('ArrowUp');
  return { last: samples[samples.length - 1], samples, maxAbsRz: Math.max(...samples.map(s => Math.abs(s.rz))), maxAbsRx: Math.max(...samples.map(s => Math.abs(s.rx))) };
});
console.log('drive probe:', JSON.stringify(drive));
if (!drive.fail) {
  await page.evaluate((d) => {
    const g = window.__game;
    const v = g.state.vehicle;
    const fwd = { x: Math.sin(v.heading), z: Math.cos(v.heading) };
    window.__froze(v.pos.x - fwd.x * 6.5, 1.9, v.pos.z - fwd.z * 6.5, v.pos.x + fwd.x * 4, 1.0, v.pos.z + fwd.z * 4, 55);
  }, drive);
  await presentFrozen();
  await shot('s70_drive_end');
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

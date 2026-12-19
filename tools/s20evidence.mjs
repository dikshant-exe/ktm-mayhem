// s20 evidence batch: never/recently-unjudged scenes + s19 carried items.
// player on foot close, police cruiser close (day/night), nakabandi roadblock,
// wanted HUD, glancing-angle ridge, vehicle lamp cube crop.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4345;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function goto(q = '') {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(700);
  // freeze the sim; render with a parked custom camera (chase cam can't be posed)
  await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
  await page.waitForTimeout(300);
}

async function shot(name, from, to) {
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 6000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

// ---------- DAY ----------
await goto();
// player on foot, mid-walk stride, front-3/4 (heading PI faces -Z)
await page.evaluate(() => {
  const g = window.__game;
  g.player.rig.play('Walk', { fade: 0, speed: 1.1 });
  g.player.rig.update(0.32);
});
await shot('s20_player_walk', [23 + 1.7, 1.65, 44.5 - 2.9], [23, 1.0, 44.5]);
await shot('s20_player_side', [23 - 3.0, 1.5, 44.5], [23, 1.0, 44.5]);

// police cruiser: spawn one, freeze, frame it 3/4 front and rear
const cop = await page.evaluate(() => {
  const g = window.__game;
  const v = g.police._spawnCruiser(new THREE.Vector3(23, 0, 44.5));
  if (!v) return null;
  const box = new g.THREE.Box3().setFromObject(v.mesh);
  const c = box.getCenter(new g.THREE.Vector3());
  return { x: c.x, y: c.y, z: c.z, h: v.heading, r: box.getSize(new g.THREE.Vector3()).length() };
});
if (cop) {
  const fwd = [Math.sin(cop.h), 0, Math.cos(cop.h)];
  const d = Math.max(5.5, cop.r * 1.4);
  await shot('s20_cop_34', [cop.x + fwd[0] * d * 0.8 + 2.4, cop.y + 2.0, cop.z + fwd[2] * d * 0.8 + 2.4], [cop.x, cop.y + 0.4, cop.z]);
  await shot('s20_cop_rear', [cop.x - fwd[0] * d, cop.y + 1.9, cop.z - fwd[2] * d], [cop.x, cop.y + 0.5, cop.z]);
  await shot('s20_cop_lightbar', [cop.x + 1.3, cop.y + 1.35, cop.z + 1.3], [cop.x, cop.y + 1.1, cop.z]);
} else console.log('NO CRUISER SPAWNED');

// nakabandi roadblock, forced (vel >= 6 required)
await page.evaluate(() => {
  const g = window.__game;
  g.police.wanted = 4.5;
  g.police._spawnRoadblock(new g.THREE.Vector3(0, 0, 20), { vel: new g.THREE.Vector3(0, 0, 14) });
});
const rb = await page.evaluate(() => {
  const rb = window.__game.police.roadblock;
  return rb ? { cx: rb.cx, cz: rb.cz, vertical: rb.vertical } : null;
});
console.log('roadblock', JSON.stringify(rb));
if (rb) {
  if (rb.vertical) {
    await shot('s20_rb_headon', [rb.cx, 1.7, rb.cz - 22], [rb.cx, 1.0, rb.cz]);
    await shot('s20_rb_close', [rb.cx + 2.2, 1.5, rb.cz - 6.5], [rb.cx, 0.9, rb.cz]);
  } else {
    await shot('s20_rb_headon', [rb.cx - 22, 1.7, rb.cz], [rb.cx, 1.0, rb.cz]);
    await shot('s20_rb_close', [rb.cx - 6.5, 1.5, rb.cz + 2.2], [rb.cx, 0.9, rb.cz]);
  }
}

// wanted HUD (DOM over the frozen canvas)
await page.evaluate(() => {
  const g = window.__game;
  g.police.wanted = 3.2;
  if (g.police.onWantedChange) g.police.onWantedChange(3);
});
await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/s20_hud_wanted.png' });
console.log('shot s20_hud_wanted');

// glancing-angle ridge (s19 carried item): oblique poses along the north ring
await shot('s20_mount_glance1', [0, 2.4, -170], [420, 30, -560]);
await shot('s20_mount_glance2', [150, 2.4, -176], [-380, 26, -520]);

// vehicle lamp cube crop (s19 carried item): nearest parked vehicle nose, 2.6m
const lamp = await page.evaluate(() => {
  const g = window.__game;
  let best = null, bd = 1e9;
  for (const v of g.vehicles.vehicles) {
    if (v.wrecked) continue;
    const d = v.pos.distanceTo(g.player.pos);
    if (d < bd) { bd = d; best = v; }
  }
  if (!best) return null;
  const box = new g.THREE.Box3().setFromObject(best.mesh);
  const c = box.getCenter(new g.THREE.Vector3());
  const f = [Math.sin(best.heading), 0, Math.cos(best.heading)];
  return { x: c.x + f[0] * 1.4, y: 0.85, z: c.z + f[2] * 1.4, fx: c.x + f[0] * 4, fz: c.z + f[2] * 4 };
});
if (lamp) await shot('s20_lamp_close', [lamp.x, lamp.y, lamp.z], [lamp.fx, 0.75, lamp.fz]);

// ---------- NIGHT ----------
await goto('?time=0.05');
if (cop) {
  const fwd = [Math.sin(cop.h), 0, Math.cos(cop.h)];
  const d = Math.max(5.5, cop.r * 1.4);
  await shot('s20n_cop_34', [cop.x + fwd[0] * d * 0.8 + 2.4, cop.y + 2.0, cop.z + fwd[2] * d * 0.8 + 2.4], [cop.x, cop.y + 0.4, cop.z]);
}
if (rb) await shot('s20n_rb_headon', [rb.cx, 1.7, rb.cz - 22], [rb.cx, 1.0, rb.cz]);
await shot('s20n_player', [23 + 1.7, 1.65, 44.5 - 2.9], [23, 1.0, 44.5]);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

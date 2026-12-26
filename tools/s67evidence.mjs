// s67 fresh-eyes battery: never/recently-judged scenes.
// wires-up canyon, footpath trees, police cruiser 3/4, explosion husk,
// story giver NPC close, cow on road, ambulance in the fleet, HUD,
// dusk + night drive. One server run, many snaps.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4467;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

const snap = async (name, fn, args) => {
  await page.evaluate(fn, args);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/${name}.png`, timeout: 20000 });
  console.log('shot', name, errors[0] || '');
};

await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

// ---- frozen-frame battery (day) ----
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  if (g.dayNight) g.dayNight.time = 0.5;
  window.__raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;
});

// 1+2: wires-up canyon and footpath tree row (custom camera, road centre)
await snap('s67_wires_up', () => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(62, 16 / 9, 0.05, 4000);
  cam.position.set(0.8, 1.8, -16);
  cam.lookAt(0.8, 10, 34);
  cam.updateMatrixWorld(true);
  window.__applyFog(0.5); window.__applyFog(0.5);
  g.renderer.render(g.scene, cam);
});
await snap('s67_tree_row', () => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(62, 16 / 9, 0.05, 4000);
  cam.position.set(0.8, 1.8, 2);
  cam.lookAt(0.8, 2.5, 40);
  cam.updateMatrixWorld(true);
  window.__applyFog(0.5); window.__applyFog(0.5);
  g.renderer.render(g.scene, cam);
});

// 3: police cruiser 3/4 (isolate rig: teleport to road centreline, freeze)
const pol = await page.evaluate(() => {
  const g = window.__game;
  const v = window.__spawnKind('police');
  v.pos.set(0.8, 0, -60);
  v.heading = 0.6;
  v.mesh.position.set(0.8, 0, -60);
  v.mesh.rotation.set(0, v.heading, 0);
  v.mesh.updateMatrixWorld(true);
  const box = new g.THREE.Box3().setFromObject(v.mesh);
  const c = box.getCenter(new g.THREE.Vector3());
  return { x: c.x, y: c.y, z: c.z };
});
await snap('s67_police_34', ([p]) => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(45, 16 / 9, 0.05, 4000);
  cam.position.set(p.x + 3.6, 1.5, p.z + 3.6);
  cam.lookAt(p.x, 0.9, p.z);
  cam.updateMatrixWorld(true);
  window.__applyFog(0.5); window.__applyFog(0.5);
  g.renderer.render(g.scene, cam);
}, [pol]);

// 4: story giver NPC close (rig stands beside the active chapter marker)
const giv = await page.evaluate(() => {
  const g = window.__game;
  const m = g.story && g.story._giverModel;
  if (!m) return null;
  m.updateMatrixWorld(true);
  return { x: m.position.x, y: m.position.y, z: m.position.z, ry: m.rotation.y };
});
if (giv) {
  await snap('s67_giver', ([p]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(45, 16 / 9, 0.05, 4000);
    // stand 3.2m in front of the NPC (it faces the road along its +Z after ry)
    cam.position.set(p.x + Math.sin(p.ry) * 3.2, 1.5, p.z + Math.cos(p.ry) * 3.2);
    cam.lookAt(p.x, 1.0, p.z);
    cam.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, cam);
  }, [giv]);
} else console.log('no giver rig on page load');

// 5: cow on the road, 6m
const cow = await page.evaluate(() => {
  const g = window.__game;
  if (!g.cows || !g.cows.length) return null;
  let best = g.cows[0];
  for (const c of g.cows) if (Math.hypot(c.pos.x - 23, c.pos.z - 23) < Math.hypot(best.pos.x - 23, best.pos.z - 23)) best = c;
  best.mesh.updateMatrixWorld(true);
  return { x: best.pos.x, y: best.pos.y, z: best.pos.z };
});
if (cow) {
  await snap('s67_cow', ([p]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(45, 16 / 9, 0.05, 4000);
    cam.position.set(p.x + 4, 1.5, p.z + 4);
    cam.lookAt(p.x, 0.9, p.z);
    cam.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, cam);
  }, [cow]);
} else console.log('no cows');

// 6: explosion husk (spawn car, wreck it, let the fireball die, then freeze)
await page.evaluate(() => { window.requestAnimationFrame = window.__raf; });
await page.evaluate(() => {
  const g = window.__game;
  const v = window.__spawnKind('car');
  v.pos.set(0.8, 0, -90); v.heading = 0;
  v.mesh.position.set(0.8, 0, -90); v.mesh.rotation.set(0, 0, 0);
  v.mesh.updateMatrixWorld(true);
  v.takeDamage(999);
});
await page.waitForTimeout(9000);
await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
await snap('s67_husk', () => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(50, 16 / 9, 0.05, 4000);
  cam.position.set(4.6, 1.6, -85.5);
  cam.lookAt(0.8, 0.8, -90);
  cam.updateMatrixWorld(true);
  window.__applyFog(0.5); window.__applyFog(0.5);
  g.renderer.render(g.scene, cam);
});

// 7: ambulance found in the fleet, judged at its natural parked pose
const amb = await page.evaluate(() => {
  const g = window.__game;
  const vs = g.vehicles.vehicles || [];
  for (const v of vs) {
    if (v.mesh && v.mesh.userData.carName === 'ambulance') {
      v.mesh.updateMatrixWorld(true);
      return { x: v.pos.x, y: v.pos.y, z: v.pos.z, h: v.heading };
    }
  }
  return null;
});
if (amb) {
  await snap('s67_amb_fleet', ([p]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(50, 16 / 9, 0.05, 4000);
    cam.position.set(p.x + Math.sin(p.h + 0.7) * 6, 1.7, p.z + Math.cos(p.h + 0.7) * 6);
    cam.lookAt(p.x, 1.0, p.z);
    cam.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, cam);
  }, [amb]);
} else console.log('no ambulance in fleet (rolls randomly)');

// ---- live battery: HUD, dusk drive, night drive ----
// s68 TRAP NOTE: the dayNight.time writes below are effectively no-ops in
// headless (rAF fires ~1 frame/2s here, so the night lerp never converges
// within the 4s "drives" — both shots came out noon). Time-phased evidence
// must either navigate with ?time=0.94 (see s68nightlamps.mjs) or pump the
// loop deterministically (see s68huskprobe.mjs __pump pattern).
await page.evaluate(() => {
  window.requestAnimationFrame = window.__raf;
  window.__setPaused(false);
});
await page.waitForTimeout(1500);
await page.screenshot({ path: 'shots/s67_hud.png' });
console.log('shot s67_hud', errors[0] || '');

await page.evaluate(() => { window.__game.dayNight.time = 0.72; });
await page.keyboard.down('KeyW');
await page.waitForTimeout(4000);
await page.keyboard.up('KeyW');
await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/s67_drive_dusk.png' });
console.log('shot s67_drive_dusk', errors[0] || '');

await page.evaluate(() => { window.__game.dayNight.time = 0.05; });
await page.keyboard.down('KeyW');
await page.waitForTimeout(3500);
await page.keyboard.up('KeyW');
await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/s67_drive_night.png' });
console.log('shot s67_drive_night', errors[0] || '');

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

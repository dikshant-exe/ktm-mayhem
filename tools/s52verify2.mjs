// s52 verify round 2: giver scenes from BOTH road approaches (the blocked
// north approach is the one that failed), parcel close-up, all four givers.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4325;
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q, start = true) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  if (start) {
    await page.evaluate(() => document.querySelector('#startBtn')?.click());
    await page.waitForTimeout(800);
  }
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
  await page.screenshot({ path: `shots/s52w_${name}.png` });
  console.log('shot', name);
}

async function clearParked(x, z, r = 26) {
  await page.evaluate(([x, z, r]) => {
    const g = window.__game;
    for (const v of g.vehicles.vehicles) {
      if (v.mode === 'parked' && Math.hypot(v.pos.x - x, v.pos.z - z) < r) {
        v.pos.x += 140; v.mesh.position.copy(v.pos);
      }
    }
  }, [x, z, r]);
}

// Resolve a chapter, then return marker + giver + LOS verdicts
async function gotoChapter(idx) {
  return page.evaluate(([idx]) => {
    const s = window.__game.story;
    s.idx = idx; s.state = 'to-giver';
    s._placeGiver();
    s.markerGoal.visible = false;
    const sp = s.markerGiver.position;
    const gm = s._giverModel ? s._giverModel.position : null;
    return {
      spot: { x: sp.x, z: sp.z }, giver: gm ? { x: gm.x, z: gm.z } : null,
      losN: s._losClear(sp.x, sp.z, { x0: sp.x, z0: Math.round(sp.z / 46) * 46, ax: 'x' }),
      losX: s._losClear(sp.x, sp.z, { x0: Math.round(sp.x / 46) * 46, z0: sp.z, ax: 'z' }),
    };
  }, [idx]);
}

// Camera from a named approach road: 'x' road (looking along z) or 'z' road
async function giverShots(tag, info) {
  const { spot, giver } = info;
  const aim = giver ? { x: (spot.x + giver.x) / 2, z: (spot.z + giver.z) / 2 } : spot;
  const near = (v) => Math.round(v / 46) * 46;
  const dirZ = Math.sign(aim.z - near(aim.z)) || 1;
  const dirX = Math.sign(aim.x - near(aim.x)) || 1;
  // approach along the horizontal road (camera 20m back on the z-road)
  await snap(`${tag}_fromZroad`, [aim.x, 2.1, near(aim.z) - dirZ * 20], [aim.x, 1.4, aim.z], 55);
  // approach along the vertical road (camera 20m back on the x-road)
  await snap(`${tag}_fromXroad`, [near(aim.x) - dirX * 20, 2.1, aim.z], [aim.x, 1.4, aim.z], 55);
  // close-up of giver
  if (giver) {
    const d = Math.hypot(giver.x - spot.x, giver.z - spot.z) || 1;
    const ux = (giver.x - spot.x) / d, uz = (giver.z - spot.z) / d;
    await snap(`${tag}_close`, [giver.x - ux * 5 + 2, 1.9, giver.z - uz * 5 + 2], [giver.x, 1.3, giver.z], 50);
  }
}

const chapters = [0, 1, 2, 4];
const names = ['baa', 'ratna', 'lakpa', 'bhimsen'];
for (let k = 0; k < chapters.length; k++) {
  await load('?time=0.5');
  const info = await gotoChapter(chapters[k]);
  console.log(names[k], JSON.stringify(info));
  await clearParked(info.spot.x, info.spot.z);
  await freeze();
  await giverShots(names[k], info);
  await thaw();
}

// ============ NIGHT: Baa from the blocked north approach ============
await load('?time=0.93');
{
  const info = await gotoChapter(0);
  await clearParked(info.spot.x, info.spot.z);
  await freeze();
  await snap('baa_night_fromZroad', [info.spot.x, 2.1, Math.round(info.spot.z / 46) * 46 - Math.sign(info.spot.z - Math.round(info.spot.z / 46) * 46 || 1) * 20], [info.spot.x, 1.4, info.spot.z], 55);
  await thaw();
}

// ============ DIALOG with Baa in frame (regression of the PASS) ============
await load('?time=0.5');
{
  const info = await gotoChapter(0);
  await clearParked(info.spot.x, info.spot.z);
  await page.evaluate(([gx, gz]) => {
    const g = window.__game;
    g.player.pos.set(gx + 1.6, 0, gz + 1.2);
    g.player.heading = -2.2;
  }, [info.giver.x, info.giver.z]);
  await step(30);
  await freeze();
  await page.evaluate(([gx, gz]) => {
    const g = window.__game;
    g.camera.position.set(gx + 2.4, 2.1, gz + 4.2);
    g.camera.lookAt(gx, 1.3, gz);
    g.camera.fov = 55;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [info.giver.x, info.giver.z]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: 'shots/s52w_dialog.png' });
  console.log('shot dialog');
  await thaw();
}

// ============ PARCEL close-up (4m, low, aimed AT the box) ============
await load('?time=0.5');
const pk = await page.evaluate(() => {
  const m = window.__game.missions;
  return { x: m.pickupPos.x, z: m.pickupPos.z };
});
await clearParked(pk.x, pk.z);
await freeze();
await snap('parcel_close', [pk.x - 2.5, 1.3, pk.z + 4], [pk.x, 0.55, pk.z], 50);
await thaw();

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

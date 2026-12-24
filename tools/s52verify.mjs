// s52 verify: giver NPCs, resolved giver spots, parcel box, dialog scene.
// Plus two probes: the white SQUARE in the s52 night sky (moon sprite?),
// and the guide arrow (evidence run froze before it ever updated).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4321;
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
  await page.screenshot({ path: `shots/s52v_${name}.png` });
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

// Chapter info: marker + giver world positions after placement
async function gotoChapter(idx) {
  return page.evaluate(([idx]) => {
    const s = window.__game.story;
    s.idx = idx; s.state = 'to-giver';
    s._placeGiver();
    s.markerGoal.visible = false;
    const sp = s.markerGiver.position;
    const gm = s._giverModel ? s._giverModel.position : null;
    return { spot: { x: sp.x, z: sp.z }, giver: gm ? { x: gm.x, z: gm.z, y: gm.y } : null, inObst: s._inObstacle(sp.x, sp.z, 0.5) };
  }, [idx]);
}

// Camera on the nearest road centre, looking at the marker (with the giver
// beside it) — same anchor as the evidence run.
function roadView(spot, giver) {
  const near = (v) => Math.round(v / 46) * 46;
  const aim = giver ? { x: (spot.x + giver.x) / 2, z: (spot.z + giver.z) / 2 } : spot;
  const dxRoad = Math.abs(aim.x - near(aim.x));
  const dzRoad = Math.abs(aim.z - near(aim.z));
  if (dzRoad > dxRoad) return { cam: [aim.x, 2.0, near(aim.z)], look: [aim.x, 1.4, aim.z] };
  return { cam: [near(aim.x), 2.0, aim.z], look: [aim.x, 1.4, aim.z] };
}

// ============ 1-4. GIVER SCENES, all four givers ============
const chapters = [0, 1, 2, 4]; // Baa, Ratna Dai, Lakpa, Bhimsen
const names = ['baa', 'ratna', 'lakpa', 'bhimsen'];
for (let k = 0; k < chapters.length; k++) {
  await load('?time=0.5');
  const info = await gotoChapter(chapters[k]);
  console.log(names[k], JSON.stringify(info));
  await clearParked(info.spot.x, info.spot.z);
  await freeze();
  const v = roadView(info.spot, info.giver);
  await snap(`giver_${names[k]}`, v.cam, v.look, 55);
  await thaw();
}

// ============ 5. BAA NIGHT — the buried-marker regression ============
await load('?time=0.93');
{
  const info = await gotoChapter(0);
  await clearParked(info.spot.x, info.spot.z);
  await freeze();
  const v = roadView(info.spot, info.giver);
  await snap('giver_baa_night', v.cam, v.look, 55);
  await thaw();
}

// ============ 6. DIALOG MOMENT — Baa in frame while he speaks ============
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
  const st = await page.evaluate(() => ({
    state: window.__game.story.state,
    dialog: getComputedStyle(document.getElementById('dialog')).display,
  }));
  console.log('dialog', JSON.stringify(st));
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
  await page.screenshot({ path: 'shots/s52v_dialog_moment.png' });
  console.log('shot dialog_moment');
  await thaw();
}

// ============ 7. PARCEL IN THE RING ============
await load('?time=0.5');
const pk = await page.evaluate(() => {
  const m = window.__game.missions;
  return { x: m.pickupPos.x, z: m.pickupPos.z };
});
await clearParked(pk.x, pk.z);
await freeze();
await snap('pickup_parcel', [pk.x - 1.5, 2.0, pk.z + 8], [pk.x, 0.9, pk.z], 58);
await thaw();

// ============ 8. MOON PROBE — the white square in s52_giver_baa_night ============
await load('?time=0.93');
{
  const mp = await page.evaluate(() => {
    const g = window.__game;
    const m = g.sky.moonDisc;
    return { pos: m.position.toArray(), visible: m.visible, scale: m.scale.x };
  });
  console.log('moon', JSON.stringify(mp));
  await freeze();
  // place the custom camera 60m from the moon sprite, facing it
  const [mx, my, mz] = mp.pos;
  const dir = Math.hypot(mx, mz) || 1;
  const cam = [mx * (1 - 60 / dir) + 0, Math.max(2, my - 20), mz * (1 - 60 / dir)];
  await snap('moon_probe', cam, [mx, my, mz], 50);
  await thaw();
}

// ============ 9. ARROW PROBE — step the sim, THEN read position ============
await load('?time=0.5');
{
  await page.evaluate(() => { window.__game.player.pos.set(1.5, 0, -30); });
  await step(20);
  const ar = await page.evaluate(() => {
    const g = window.__game;
    const m = g.missions;
    return { arrow: m.arrow.position.toArray(), player: g.player.pos.toArray(), visible: m.arrow.visible };
  });
  console.log('arrow', JSON.stringify(ar));
  const [px, , pz] = ar.player;
  await freeze();
  await snap('arrow_probe', [px + 2.2, 3.2, pz + 8], [px + (ar.arrow[0] - px), ar.arrow[1] + 1, pz + (ar.arrow[2] - pz)], 60);
  await thaw();
}

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

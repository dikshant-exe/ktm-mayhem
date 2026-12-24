// s52: fresh-eyes batch over the MISSION & STORY layer judged as itself.
// Story markers last got judgment in s13/s25 (daylight findability) and the
// dialog box position in s43 — but the SCENES themselves (the giver spot,
// the parcel pickup, the dialog moment) were never judged as finished
// shots. Known suspicion: "Meet Baa" spawns a golden ring on an empty
// street — there is no giver NPC in the world at all.
// Road-centre rule: camera on road coordinates (multiples of 46).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4320;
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

// Manual render with the game camera (fog derives from it)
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
  await page.screenshot({ path: `shots/s52_${name}.png` });
  console.log('shot', name);
}

// Clear parked vehicles near a point (the s4/s51 engulf gotcha)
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

// Camera anchored on the road centre nearest a story spot, looking at the
// spot marker (8.5m across). Returns {cam, look, spot}.
const roadView = (spot) => {
  // roads are multiples of 46
  const near = (v) => Math.round(v / 46) * 46;
  // the spot sits on a footpath edge: whichever axis is OFF the road line
  const dxRoad = Math.abs(spot.x - near(spot.x));
  const dzRoad = Math.abs(spot.z - near(spot.z));
  if (dzRoad > dxRoad) {
    // horizontal road: camera on road centre, looking north/south at the spot
    const dir = Math.sign(spot.z - near(spot.z)) || 1;
    return { cam: [spot.x, 2.0, near(spot.z)], look: [spot.x, 1.3, spot.z], spot };
  }
  const dir = Math.sign(spot.x - near(spot.x)) || 1;
  return { cam: [near(spot.x), 2.0, spot.z], look: [spot.x, 1.3, spot.z], spot };
};

async function gotoChapter(idx) {
  await page.evaluate(([idx]) => {
    const s = window.__game.story;
    s.idx = idx; s.state = 'to-giver'; s._placeGiver();
    s.markerGoal.visible = false;
  }, [idx]);
}

// ============ 1. GIVER SPOT, DAY — chapter 0 (Baa, chai-run) ============
await load('?time=0.5');
const v1 = await page.evaluate(() => {
  const s = window.__game.story;
  s.idx = 0; s.state = 'to-giver'; s._placeGiver();
  const sp = s._def().spot;
  return { x: sp.x, z: sp.z };
});
console.log('baa spot', v1);
await clearParked(v1.x, v1.z);
await freeze();
{
  const v = roadView(v1);
  await snap('giver_baa_day', v.cam, v.look, 55);
  // wider context: 3/4 from further down the road
  await snap('giver_baa_wide', [v.cam[0] - 6, 2.4, v.cam[2] - 12], [v1.x, 1.5, v1.z], 58);
}
await thaw();

// ============ 2. GIVER SPOT, NIGHT ============
await load('?time=0.93');
await page.evaluate(() => {
  const s = window.__game.story;
  s.idx = 0; s.state = 'to-giver'; s._placeGiver();
});
const vn = await page.evaluate(() => {
  const sp = window.__game.story._def().spot;
  return { x: sp.x, z: sp.z };
});
await clearParked(vn.x, vn.z);
await freeze();
{
  const v = roadView(vn);
  await snap('giver_baa_night', v.cam, v.look, 55);
}
await thaw();

// ============ 3. SECOND GIVER (Lakpa, gear-up) — variety check ============
await load('?time=0.5');
await gotoChapter(2);
const vl = await page.evaluate(() => {
  const sp = window.__game.story._def().spot;
  return { x: sp.x, z: sp.z };
});
await clearParked(vl.x, vl.z);
await freeze();
{
  const v = roadView(vl);
  await snap('giver_lakpa_day', v.cam, v.look, 55);
}
await thaw();

// ============ 4. PARCEL PICKUP MARKER (random mission), DAY ============
await load('?time=0.5');
const pk = await page.evaluate(() => {
  const m = window.__game.missions;
  return { x: m.pickupPos.x, z: m.pickupPos.z };
});
await clearParked(pk.x, pk.z);
await freeze();
await snap('pickup_parcel_day', [pk.x - 1.5, 2.2, pk.z + 9], [pk.x, 1.2, pk.z], 58);
await thaw();

// ============ 5. THE DIALOG MOMENT — walk to Baa, dialog shows ============
await load('?time=0.5');
{
  const sp = await page.evaluate(() => {
    const s = window.__game.story;
    s.idx = 0; s.state = 'to-giver'; s._placeGiver();
    return { x: s._def().spot.x, z: s._def().spot.z };
  });
  await clearParked(sp.x, sp.z);
  await page.evaluate(([x, z]) => {
    const g = window.__game;
    g.player.pos.set(x + 2.0, 0, z);
    g.player.heading = Math.PI / 2;
  }, [sp.x, sp.z]);
  await step(30); // enter ring -> dialog (5.5s sim)
  const st = await page.evaluate(() => ({
    state: window.__game.story.state,
    display: document.getElementById('dialog') ? getComputedStyle(document.getElementById('dialog')).display : 'none',
  }));
  console.log('dialog state', JSON.stringify(st));
  await freeze();
  // live viewport screenshot: UI overlays render in DOM only
  await page.evaluate(([x, z]) => {
    const g = window.__game;
    g.camera.position.set(x + 1.0, 2.0, z + 6);
    g.camera.lookAt(x, 1.4, z);
    g.camera.fov = 55;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [sp.x, sp.z]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: 'shots/s52_dialog_moment.png' });
  console.log('shot dialog_moment');
  await thaw();
}

// ============ 6. MINIMAP CONTENT ============
await load('?time=0.5');
await page.evaluate(() => {
  // drive the player somewhere recognisable (near the hero plaza)
  window.__game.player.pos.set(6, 0, 4);
});
await step(10);
await freeze();
await page.evaluate(() => { window.__game.minimapTick = 1; });
// force a minimap draw via one frame
await thaw();
await step(1);
await freeze();
const mm = page.locator('#minimapWrap');
await mm.screenshot({ path: 'shots/s52_minimap.png' });
console.log('shot minimap');
await thaw();

// ============ 7. GUIDE ARROW over the player (mission active) ============
await load('?time=0.5');
await freeze();
await page.evaluate(() => { window.__game.player.pos.set(1.5, 0, -30); });
const ar = await page.evaluate(() => {
  const m = window.__game.missions;
  return { visible: m.arrow.visible, p: m.arrow.position.toArray() };
});
console.log('arrow', JSON.stringify(ar));
await snap('arrow_over_player', [1.5 + 2.4, 3.0, -30 + 7], [1.5, 2.2, -30 - 6], 60);
await thaw();

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

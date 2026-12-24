// s53: fresh-eyes batch. Two halves:
//  A) the s52 carried-forward items as evidence, not memory:
//     (1) Ratna Dai giver kerb overflow (chapter 1), (2) giver cloth reads
//     dark at night, (3) parcel box small against the 3m ring at range.
//  B) the LEAST-RECENTLY-JUDGED gameplay scenes: a shop workshop + drive-in
//     purchase (shops last judged s7 for the old torus ring), and the
//     on-foot PLAYER character close-up (last judged s23).
// Road-centre rule: camera on road coordinates (multiples of 46).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4330;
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
  await page.screenshot({ path: `shots/s53_${name}.png` });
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

const gotoChapter = (idx) => page.evaluate(([idx]) => {
  const s = window.__game.story;
  s.idx = idx; s.state = 'to-giver'; s._placeGiver();
  s.markerGoal.visible = false;
}, [idx]);

// Giver + marker world state vs the kerb: kerb line is at road +/- (5 + ~1.2?)
// ROAD_HALF=5; footpath runs from ~5 to ~7. Report giver offset from the
// nearest road centreline on the offset axis.
async function giverProbe(tag) {
  const p = await page.evaluate(() => {
    const s = window.__game.story;
    return {
      spot: s._spot, giver: s._giverModel ? s._giverModel.position.toArray() : null,
    };
  });
  if (!p.giver) { console.log(tag, 'NO GIVER'); return p; }
  const near = (v) => Math.round(v / 46) * 46;
  const offX = p.giver[0] - near(p.giver[0]);
  const offZ = p.giver[2] - near(p.giver[2]);
  console.log(tag, 'giver', p.giver.map(v => v.toFixed(2)).join(','), 'roadOffset x', offX.toFixed(2), 'z', offZ.toFixed(2), '(kerb ~5, road lane |off|<5)');
  return p;
}

// ============ A1. RATNA DAI (chapter 1) — the kerb overflow case ============
await load('?time=0.5');
await gotoChapter(1);
const r1 = await giverProbe('ratna-day');
await clearParked(r1.giver[0], r1.giver[2]);
await freeze();
{
  const gx = r1.giver[0], gz = r1.giver[2];
  const near = (v) => Math.round(v / 46) * 46;
  // camera on the road centre, looking at the giver across the street
  const camZ = Math.abs(gz - near(gz)) < Math.abs(gx - near(gx));
  const cam = camZ ? [gx, 1.9, near(gz)] : [near(gx), 1.9, gz];
  await snap('ratna_kerb_day', cam, [gx, 1.3, gz], 55);
}
await thaw();

// ============ A2. GIVER CLOTH AT NIGHT — Baa close-up ============
await load('?time=0.93');
await gotoChapter(0);
const bn = await giverProbe('baa-night');
await clearParked(bn.giver[0], bn.giver[2]);
await freeze();
{
  const gx = bn.giver[0], gz = bn.giver[2];
  await snap('baa_night_close', [gx + 2.6, 1.7, gz + 4.5], [gx, 1.3, gz], 50);
}
await thaw();

// ============ A3. PARCEL AT RANGE (~28m) ============
await load('?time=0.5');
const pk = await page.evaluate(() => {
  const m = window.__game.missions;
  return { x: m.pickupPos.x, z: m.pickupPos.z };
});
await clearParked(pk.x, pk.z);
await freeze();
await snap('parcel_at_28m', [pk.x - 1.5, 2.0, pk.z + 28], [pk.x, 1.0, pk.z], 55);
await snap('parcel_at_14m', [pk.x - 1.5, 1.9, pk.z + 14], [pk.x, 0.9, pk.z], 55);
await thaw();

// ============ B1. SHOP WORKSHOP + DRIVE-IN PURCHASE ============
await load('?time=0.5');
{
  const sh = await page.evaluate(() => {
    const g = window.__game;
    const s = g.shops.shops[0];
    return { wx: s.world.x, wz: s.world.z, px: s.pos.x, pz: s.pos.z, name: s.def.name, kind: s.def.kind };
  });
  console.log('shop0', JSON.stringify(sh));
  await clearParked(sh.wx, sh.wz, 30);
  // put the player IN a car inside the bay (purchase needs ctx.vehicle)
  // NOTE: __game.focus is the focus() FUNCTION; the driven vehicle is
  // state.vehicle (s53 harness note).
  await page.evaluate(([wx, wz]) => {
    const g = window.__game;
    window.__giveCar();
    const fv = g.state.vehicle;
    fv.pos.set(wx, fv.pos.y, wz);
    fv.mesh.position.copy(fv.pos);
    g.player.pos.set(wx, g.player.pos.y, wz);
  }, [sh.wx, sh.wz]);
  // drive-in dwell needs ~0.9s sim; also check the action fires
  await step(30);
  const acted = await page.evaluate(() => {
    const g = window.__game;
    return { driving: g.state.driving, cash: g.state.cash, label: g.story.label };
  });
  console.log('after dwell', JSON.stringify(acted));
  await freeze();
  await snap('shop_bay_day', [sh.wx, 2.2, sh.wz + 10], [sh.wx, 1.4, sh.wz - 2], 58);
  await thaw();
}

// ============ B2. ON-FOOT PLAYER CLOSE-UP ============
await load('?time=0.5');
await freeze();
{
  const pp = await page.evaluate(() => {
    const g = window.__game;
    g.player.pos.set(1.5, 0, -28); // road centre
    return g.player.pos.toArray();
  });
  await snap('player_foot_front', [pp[0] + 1.8, 1.7, pp[2] + 3.4], [pp[0], 1.15, pp[2]], 50);
  await snap('player_foot_side', [pp[0] + 3.2, 1.6, pp[2]], [pp[0], 1.1, pp[2]], 50);
}
await thaw();

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

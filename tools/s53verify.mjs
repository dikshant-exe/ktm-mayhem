// s53 verify: the three story fixes — (1) giver out of the traffic lane,
// (2) giver look (skin kept, cloth varied, gloss killed), (3) giver visible
// at night. Plus the corrected on-foot player close-up (mesh moved directly,
// not via player.pos while frozen — the s53 evidence shots missed the mesh).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4332;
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
  await page.screenshot({ path: `shots/s53v_${name}.png` });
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

async function giverProbe(tag) {
  const p = await page.evaluate(() => {
    const s = window.__game.story;
    return { spot: s._spot, giver: s._giverModel ? s._giverModel.position.toArray() : null };
  });
  const near = (v) => Math.round(v / 46) * 46;
  const offX = Math.abs(p.giver[0] - near(p.giver[0]));
  const offZ = Math.abs(p.giver[2] - near(p.giver[2]));
  console.log(tag, 'giver', p.giver.map(v => v.toFixed(2)).join(','), 'minRoadOffset', Math.min(offX, offZ).toFixed(2), '(need >=5.95)');
  return p;
}

// 1. Ratna (the red-mannequin + in-lane case), day
await load('?time=0.5');
await gotoChapter(1);
const r1 = await giverProbe('ratna');
await clearParked(r1.giver[0], r1.giver[2]);
await freeze();
{
  const gx = r1.giver[0], gz = r1.giver[2];
  const near = (v) => Math.round(v / 46) * 46;
  const fromZ = Math.abs(gz - near(gz)) >= Math.abs(gx - near(gx));
  const cam = fromZ ? [gx, 1.9, near(gz)] : [near(gx), 1.9, gz];
  await snap('ratna_day', cam, [gx, 1.3, gz], 55);
  await snap('ratna_close', [gx + 2.2, 1.6, gz + 2.6], [gx, 1.2, gz], 50);
}
await thaw();

// 2. Baa day close (male — skin must STILL survive)
await load('?time=0.5');
await gotoChapter(0);
const bd = await giverProbe('baa-day');
await clearParked(bd.giver[0], bd.giver[2]);
await freeze();
await snap('baa_day_close', [bd.giver[0] + 2.2, 1.6, bd.giver[2] + 2.6], [bd.giver[0], 1.2, bd.giver[2]], 50);
await thaw();

// 3. Bhimsen (slate — reads as a black lump?) + night check on Baa
await load('?time=0.5');
await gotoChapter(4);
const bh = await giverProbe('bhimsen');
await clearParked(bh.giver[0], bh.giver[2]);
await freeze();
await snap('bhimsen_day_close', [bh.giver[0] + 2.2, 1.6, bh.giver[2] + 2.6], [bh.giver[0], 1.2, bh.giver[2]], 50);
await thaw();

await load('?time=0.93');
await gotoChapter(0);
const bn = await giverProbe('baa-night');
await clearParked(bn.giver[0], bn.giver[2]);
await freeze();
await snap('baa_night_close2', [bn.giver[0] + 2.2, 1.6, bn.giver[2] + 2.6], [bn.giver[0], 1.2, bn.giver[2]], 50);
await thaw();

// 4. Corrected on-foot player close-up: move the MESH, not just pos
await load('?time=0.5');
await freeze();
{
  await page.evaluate(() => {
    const g = window.__game;
    g.player.pos.set(1.5, 0, -28);
    g.player.model.position.set(1.5, 0, -28); // the mesh is player.model
    g.player.model.rotation.y = 0; // facing +z, toward the camera
    g.player.rig.update(0);
  });
  await snap('player_front', [1.5 + 1.2, 1.7, -28 + 3.0], [1.5, 1.15, -28], 50);
  await snap('player_side', [1.5 + 3.0, 1.6, -28 + 0.4], [1.5, 1.1, -28], 50);
}
await thaw();

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

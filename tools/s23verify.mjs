// s23 verification: road speckle/glint, zebra, marker noon visibility,
// arrow dial, tempo glass (both ends), start-screen HUD.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4236;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function boot(q = '') {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
}
async function freeze() {
  await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
  await page.waitForTimeout(300);
}
async function unfreeze() { await page.evaluate(() => { window.requestAnimationFrame = window.__raf; }); }
async function shot(tag, from, to) {
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/${tag}.png` });
  console.log('shot', tag);
}
async function entityPose(finder, dist) {
  const p = await page.evaluate(finder);
  if (!p) return null;
  const dx = -0.6, dz = -0.8, L = Math.hypot(dx, dz);
  return { from: [p.x + dx / L * dist, p.y + 2.2, p.z + dz / L * dist], to: [p.x, p.y + 0.9, p.z] };
}

await boot();
await page.screenshot({ path: 'shots/s23v_ui_start.png' });
console.log('shot ui_start');
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

await freeze();
await entityPose(() => {
  const g = window.__game; let best = null, bd = 1e9;
  for (const c of g.cows.cows) { const d = c.pos.distanceTo(g.focus().pos); if (d < bd) { bd = d; best = c; } }
  return best && { x: best.pos.x, y: 0, z: best.pos.z };
}, 6.5).then(p => p && shot('s23v_cow_crosswalk', p.from, p.to));
// road + crosswalk head-on close
await shot('s23v_road_close', [0, 1.7, -14], [0, 0.4, 8]);
await unfreeze();

// marker at noon, 30m down the road
await freeze();
const mk = await page.evaluate(() => {
  const g = window.__game; const f = g.focus();
  g.missions.pickup.visible = true;
  g.missions.pickup.position.set(f.pos.x + 30, 0, f.pos.z);
  return { x: f.pos.x + 30, z: f.pos.z, px: f.pos.x, pz: f.pos.z };
});
await shot('s23v_marker_noon', [mk.x - 34, 2.4, mk.z - 6], [mk.x, 2.2, mk.z]);
// arrow close: dial check
await shot('s23v_arrow_close', [mk.px + 2.8, 4.6, mk.pz + 3.4], [mk.px, 4.4, mk.pz]);
await unfreeze();

// tempo both ends
await freeze();
{
  const t = await page.evaluate(() => {
    const g = window.__game; let best = null, bd = 1e9;
    for (const v of g.vehicles.vehicles) {
      if (!/tempo/i.test(v.kind || '')) continue;
      const d = v.pos.distanceTo(g.focus().pos); if (d < bd) { bd = d; best = v; }
    }
    if (!best) return null;
    const h = best.heading;
    // nose direction in world: forward = (sin h, 0, cos h)
    return { x: best.pos.x, z: best.pos.z, fx: Math.sin(h), fz: Math.cos(h) };
  });
  if (t) {
    const back = { from: [t.x - t.fx * 7 - 2.5, 2.2, t.z - t.fz * 7 - 2.5], to: [t.x, 0.9, t.z] };
    const front = { from: [t.x + t.fx * 7 + 2.5, 2.2, t.z + t.fz * 7 + 2.5], to: [t.x, 0.9, t.z] };
    await shot('s23v_tempo_rear', back.from, back.to);
    await shot('s23v_tempo_front', front.from, front.to);
  } else console.log('no tempo found');
}
await unfreeze();

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

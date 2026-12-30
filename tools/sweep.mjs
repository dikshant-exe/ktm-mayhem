// Multi-pose sweep: one server/page boot, N placed shots.
// Usage: node tools/sweep.mjs <outPrefix>
// Poses: [name, x, z, headingDeg, timeOfDay, rain]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const prefix = process.argv[2] || 'sweep';
// s89: optional argv[3] = comma list of pose names to shoot (subset sweeps
// for A/B iteration; the full 11-pose run stays the judgment gate).
const only = process.argv[3] ? new Set(process.argv[3].split(',')) : null;
mkdirSync('shots', { recursive: true });

// s86: poses RE-ANCHORED to the road grid (the s85 carry). heading 0 = +z
// (sin,cos), so PI views -z toward the mountains. Stand ON a road line
// (x=46k±2) at an intersection line (z=46k±2) looking straight along the road.
const POSES = [
  ['street_day_north', 44, -44, 180, 10.5, 0],
  ['street_day_south', -44, 46, 0, 10.5, 0],
  ['street_day_east', -44, 44, 90, 10.5, 0],
  ['street_morning', 44, -44, 0, 8.2, 0],
  ['plaza_day', 0, -20, 0, 10.5, 0],
  ['street_dusk', 44, -44, 180, 17.8, 0],
  ['street_night', 44, -44, 180, 21.5, 0],
  ['street_rain', 44, -44, 180, 14, 1],
  // s87: the old canyon_aerial row was a copy of street_day_north — placeAt
  // only moves the player, nothing lifted the camera, so it shot the same
  // street twice under an aerial name. Optional 7th field: direct cam pose +
  // fog override (paused step() never touches the camera, so it survives the
  // visible pump).
  ['canyon_aerial', 44, -44, 180, 10.5, 0,
    { pos: [60, 190, -80], look: [0, 60, -760], fogNear: 70, fogFar: 1670,
      // s85reg's anchor 0 keeps FULL distance haze at ~600 m — the aerial
      // regime rendered 80% flat blue (s87). Cancel the cam-to-ridge
      // distance instead so structure is judgeable from above.
      hazeAnchor: 520, hazeBase: 30 }],
  // s87: mid-band closeup (the s85_ab cams) — judge carry 3 (folds smooth
  // between gullies) fresh on every sweep.
  ['midband_closeup', 0, -20, 0, 10.5, 0,
    { pos: [0, 12, -300], look: [0, 45, -480], fogNear: 70, fogFar: 1670,
      hazeAnchor: 183 }],
];

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

// s86 HARNESS REBUILD: this environment's software GL runs real rAF at a
// fraction of a frame per second (dt clamps in update() make every frame a
// ~17 ms sim step), so the camera boom's 0.0008^dt lerp crawled ~1 m/s —
// poses were captured mid-flight over the city blocks (s86base/s86anch/
// s86fix all walls-in-face; tools/tmp/s86_poseprobe.mjs + s86_onepose.mjs
// evidence), and the un-pumped page also hung page.screenshot at
// "fonts loaded". Replace rAF with a manual pump BEFORE page load — the
// same shim every s84/s85 tool used (tools/tmp/s85_regimes.mjs).
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
// s86: boot takes 2-4 min under software GL — the old 120 s timeout died
// mid-boot (the rAF shim means nothing pumps until __game exists, so the
// wait is pure page-evaluate polling).
for (let i = 0; i < 150; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
// s84: pausing before step() has ever run freezes the world in an
// un-initialised state — the whole frame renders BLACK. Pump warm-up frames.
// s87: pump with GL render stubbed (the s86_regimes trick) — the boom lerp
// and dayNight state live in update(), not render(); a visible pump costs
// ~1-2 s/frame under software GL (600 frames = 15 min PER POSE, the run
// that never finished). Hidden pumps cut a pose to seconds.
await page.evaluate(() => {
  const g = window.__game;
  window.__pumpHidden = (n) => {
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(n);
    g.renderer.render = real;
  };
  // s87: the aerial pose overrides scene fog + haze uniforms; save defaults
  // so the overrides can't leak into later poses.
  window.__fogDefault = {
    near: g.scene.fog.near, far: g.scene.fog.far,
    hazeAnchor: g.sky.field.uniforms.uHazeAnchor.value,
    hazeBase: g.sky.field.uniforms.uHazeBase.value,
  };
});
await page.evaluate(() => window.__pumpHidden(30));

for (const [name, x, z, hdg, time, rain, camPose] of (only ? POSES.filter(p => only.has(p[0])) : POSES)) {
  await page.evaluate(([px, pz, h, rn, tm, cp]) => {
    const g = window.__game;
    g.scene.fog.near = window.__fogDefault.near;
    g.scene.fog.far = window.__fogDefault.far;
    g.sky.field.uniforms.uHazeAnchor.value = window.__fogDefault.hazeAnchor;
    g.sky.field.uniforms.uHazeBase.value = window.__fogDefault.hazeBase;
    g.player.placeAt({ x: px, y: 0, z: pz }, h);
    // s92 BUG: rain pose was bone-dry through the whole pump-harness era.
    // timer/rain alone leave monsoon.state at its initial 'dry', so every
    // update() lerps rain toward target=0 — after the 600-frame convergence
    // pump (10 s sim) the shot is fully dry (0.4^10). The old ?rain=1 URL
    // path set state='rain' with it, which is why rain worked before that
    // harness. Pin the STATE with the intensity.
    g.monsoon.state = rn > 0 ? 'rain' : 'dry';
    g.monsoon.timer = 99999; g.monsoon.rain = rn || 0;
    // s91 HARNESS BUG FIXED: every pose after the first inherited paused=true
    // from the previous pose, so this 600-frame convergence pump ran while
    // step()/updateCamera() never executed — the boom stayed wherever the
    // PREVIOUS pose left it and only the 8+2 post-pin frames moved it. The
    // s91 south pose shot from a camera mid-flight ~9 m off its mark, inside
    // a building gap (black wall filling the frame; sun+fill never reach
    // that face and GTAO crushed the rest). Converge UNPAUSED.
    window.__setPaused(false);
    // s86: the boom lerps at 0.0008^dt; pump enough simulated seconds to
    // fully converge before anything is pinned (600 frames = 10 s sim —
    // 0.89^600 is zero). Pausing mid-lerp was the walls-in-face bug.
    window.__pumpHidden(600);
    // s83: POSES list is written in HOURS but dayNight.time is a 0-1 DAY
    // FRACTION (0.5 = noon) that wraps %1 every update. Convert here.
    // s84: the pin must land while updates RUN (unpaused), then a few frames
    // pump so _night/sunHeight recompute at the pinned time, THEN freeze.
    // s87: the s86 destructure passed tm as `rn` and referenced the Node
    // `time` inside the browser — EVERY s86 pose rendered at drift clock,
    // time pin silently dead. Bound it; the dead-pin run still shot frames.
    window.__setPaused(false);
    g.dayNight.time = tm / 24;
    window.__pumpHidden(8);
    window.__setPaused(true);
    if (cp) {
      g.camera.position.set(...cp.pos);
      g.camera.lookAt(...cp.look);
      if (cp.fogNear) g.scene.fog.near = cp.fogNear;
      if (cp.fogFar) g.scene.fog.far = cp.fogFar;
      const u = g.sky.field.uniforms;
      if (cp.hazeAnchor !== undefined) u.uHazeAnchor.value = cp.hazeAnchor;
      if (cp.hazeBase !== undefined) u.uHazeBase.value = cp.hazeBase;
    }
    // s87: rAF is manual here — after the last __pump the loop is idle, and
    // every draw so far was render-stubbed. tick() still calls
    // post.composer.render() while paused, so pump VISIBLE frames to actually
    // put the frozen pose on the GL surface (the s87 navy-canvas run: HUD
    // only, scene never drawn).
    window.__pump(2);
    return +g.dayNight.time.toFixed(4);
  }, [x, z, hdg * Math.PI / 180, rain, time, camPose || null]).then(t => {
    const want = +(((time / 24) % 1).toFixed(4));
    if (Math.abs(t - want) > 0.01) errors.push(name + ': PIN DEAD ' + t + ' want ' + want);
  }).catch(e => errors.push(name + ': ' + e.message));
  // s86: the s86base run DIED at street_night — screenshot hung after
  // "fonts loaded" and the uncaught TimeoutError killed the remaining poses.
  // Bound it and keep going; a missing frame beats a dead sweep.
  try {
    await page.screenshot({ path: `shots/${prefix}_${name}.png`, timeout: 45000 });
  } catch (e) {
    errors.push(name + ': screenshot ' + e.message.split('\n')[0]);
    try { await page.screenshot({ path: `shots/${prefix}_${name}.png`, timeout: 45000 }); } catch {}
  }
  console.log('shot', name, errors[0] || ''); errors.length = 0;
}

const st = await page.evaluate(() => {
  const g = window.__game;
  const f = g.focus();
  return { pos: { x: +f.pos.x.toFixed(1), z: +f.pos.z.toFixed(1) }, vehicles: g.vehicles ? g.vehicles.vehicles.length : null };
});
console.log('STATE:', JSON.stringify(st));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

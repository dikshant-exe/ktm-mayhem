// s100 probe 4 — per-pool pixel census. Project every street-lamp POOL world
// position into each night pose's screen, sample the composed frame with
// pools on vs off at those pixels, and report which pools contribute. Then
// re-render with the s92 near-field fade REMOVED (onBeforeCompile nulled) to
// see if the fade is what's eating them.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
const PORT = 4604;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
const R = k => (k - 5) * 46;
const shots = [
  { name: 'n_centre', time: 0.93, ex: 0, ey: 1.7, ez: -8, tx: 0, ty: 2.0, tz: -80 },
  { name: 'n_v', time: 0.93, ex: R(4) + 3.5, ey: 1.7, ez: -110, tx: R(4) + 3.5, ty: 2.2, tz: -170 },
];
// reconstruct the exact lampPts the city builds (mirrors src/city.js)
function lampPts() {
  const roads = []; for (let k = -5; k <= 5; k++) roads.push(k * 46);
  const A = 5 + 0.3, pts = [];
  for (const rx of roads) for (const rz of roads) pts.push([rx + A, rz + A, 0]);
  let lampSide = 1;
  for (let ri = 0; ri < roads.length; ri++) {
    for (let gi = 0; gi < roads.length - 1; gi++) {
      const mid = (roads[gi] + roads[gi + 1]) / 2;
      lampSide = -lampSide;
      pts.push([roads[ri] + lampSide * A, mid, lampSide > 0 ? 0 : Math.PI]);
      lampSide = -lampSide;
      pts.push([mid, roads[ri] + lampSide * A, lampSide > 0 ? -Math.PI / 2 : Math.PI / 2]);
    }
  }
  return pts;
}
const poolCenter = ([lx, lz, ry]) => [lx - 2.5 * Math.cos(ry), 0.07, lz + 2.5 * Math.sin(ry)];
const centers = lampPts().map(poolCenter);
for (const s of shots) {
  await page.goto(`http://localhost:${PORT}/?time=${s.time}`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  const run = await page.evaluate((args) => {
    const [s, centers] = args;
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    g.dayNight.powerOn = true; g.dayNight.powerTimer = 9999;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(60);
    g.renderer.render = real;
    const cam = g.camera;
    cam.position.set(s.ex, s.ey, s.ez);
    cam.lookAt(s.tx, s.ty, s.tz);
    const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235 * (1 - farT); u.uHazeBase.value = 235 * (1 - farT);
    g.scene.fog.near = 70; g.scene.fog.far = 470 + 1200 * farT;
    cam.updateMatrixWorld();
    let pools = [];
    g.scene.traverse(o => { if (o.isInstancedMesh && o.material === g.city.lampPoolMat) pools.push(o); });
    const draw = () => g.post.composer.render();
    const sample = (buf) => buf; // decoded outside
    const project = (p) => {
      const v = new g.THREE.Vector3(p[0], p[1], p[2]).project(cam);
      return { x: Math.round((v.x * 0.5 + 0.5) * 1280), y: Math.round((-v.y * 0.5 + 0.5) * 720), z: v.z,
               d: Math.hypot(p[0] - s.ex, p[1] - s.ey, p[2] - s.ez) };
    };
    const visible = centers.map(project).filter(q => q.z < 1 && q.x > -60 && q.x < 1340 && q.y > -60 && q.y < 780);
    pools.forEach(p => p.visible = true); draw();
    const bufA = g.renderer.domElement.toDataURL('image/png');
    pools.forEach(p => p.visible = false); draw();
    const bufB = g.renderer.domElement.toDataURL('image/png');
    return { bufA, bufB, visible };
  }, [s, centers]);
  const a = PNG.sync.read(Buffer.from(run.bufA.split(',')[1], 'base64'));
  const b = PNG.sync.read(Buffer.from(run.bufB.split(',')[1], 'base64'));
  const lum = (img, x, y) => {
    const xi = Math.max(0, Math.min(1279, x)), yi = Math.max(0, Math.min(719, y));
    const i = (yi * 1280 + xi) * 4;
    return (img.data[i] + img.data[i + 1] + img.data[i + 2]) / 3;
  };
  console.log(`\n== ${s.name}: ${run.visible.length} pool centers in frame`);
  for (const q of run.visible.sort((p, q) => p.d - q.d)) {
    // sample a 7x7 max around the projected centre (projection vs first instance offset tolerance)
    let dmax = 0;
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = lum(a, q.x + dx, q.y + dy) - lum(b, q.x + dx, q.y + dy);
      if (d > dmax) dmax = d;
    }
    console.log(`  pool d=${q.d.toFixed(1)}m  screen(${q.x},${q.y})  maxDelta=${dmax.toFixed(1)}`);
  }
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);

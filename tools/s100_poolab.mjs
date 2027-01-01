// s100 A/B — do the lamp pools contribute ANY pixels in these night views?
// Render each pose twice (pools visible / pools.visible=false), diff the
// PNGs with pngjs, and census renderer.info for the pools mesh.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
const PORT = 4602;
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
  { name: 'n_v', time: 0.93, ex: R(4) + 3.5, ey: 1.7, ez: -110, tx: R(4) + 3.5, ty: 2.2, tz: -170 },
  { name: 'n_midlamp', time: 0.93, ex: R(4) + 3.0, ey: 1.6, ez: -126.5, tx: R(4) + 3.0, ty: 3.0, tz: -146 },
  { name: 'n_centre', time: 0.93, ex: 0, ey: 1.7, ez: -8, tx: 0, ty: 2.0, tz: -80 },
];
const diffPct = (a, b) => {
  let d = 0, tot = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    tot++;
    const da = Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]);
    if (da > 24) d++;
  }
  return (100 * d / tot).toFixed(2);
};
for (const s of shots) {
  await page.goto(`http://localhost:${PORT}/?time=${s.time}`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    g.dayNight.powerOn = true; g.dayNight.powerTimer = 9999;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(60);
    g.renderer.render = real;
  });
  // the diff must run against the POST pipeline the game actually shows:
  // render via g.post.composer if present, else the plain renderer.
  const info = await page.evaluate((s) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(s.ex, s.ey, s.ez);
    cam.lookAt(s.tx, s.ty, s.tz);
    const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235 * (1 - farT); u.uHazeBase.value = 235 * (1 - farT);
    g.scene.fog.near = 70; g.scene.fog.far = 470 + 1200 * farT;
    let pools = null;
    g.scene.traverse(o => { if (o.isInstancedMesh && o.material === g.city.lampPoolMat) pools = o; });
    const out = {};
    const draw = () => (g.post && g.post.composer) ? g.post.composer.render() : g.renderer.render(g.scene, cam);
    g.renderer.info.autoReset = false;
    pools.visible = true; g.renderer.info.reset(); draw();
    out.withPools = { calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles };
    const bufA = g.renderer.domElement.toDataURL('image/png');
    pools.visible = false; g.renderer.info.reset(); draw();
    out.noPools = { calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles };
    const bufB = g.renderer.domElement.toDataURL('image/png');
    g.renderer.info.autoReset = true;
    pools.visible = true; draw();
    return { out, bufA, bufB };
  }, s);
  const a = PNG.sync.read(Buffer.from(info.bufA.split(',')[1], 'base64'));
  const b = PNG.sync.read(Buffer.from(info.bufB.split(',')[1], 'base64'));
  console.log(s.name, JSON.stringify(info.out), 'diffPct', diffPct(a, b));
  require_fs_write(s.name, a, b);
}
function require_fs_write(name, a, b) {
  import('node:fs').then(fs => { fs.writeFileSync(`shots/s100ab_${name}_with.png`, PNG.sync.write(a)); fs.writeFileSync(`shots/s100ab_${name}_without.png`, PNG.sync.write(b)); });
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);

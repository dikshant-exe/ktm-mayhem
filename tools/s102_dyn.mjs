// s102h: enumerate direct scene-child meshes with pale/white materials,
// report bounds, then hide each family and shoot the 520 pose.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4536;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('ERR', e.message.slice(0, 120)));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(60);
  g.renderer.render = real;
});
const listing = await page.evaluate(() => {
  const g = window.__game;
  const rows = [];
  g.scene.children.forEach((o, idx) => {
    if (!o.isMesh && !o.isInstancedMesh) return;
    const m = o.material;
    const hex = m && m.color ? m.color.getHex().toString(16) : 'shader';
    o.geometry.computeBoundingSphere();
    const bs = o.geometry.boundingSphere;
    const c = bs.center;
    rows.push({ idx, type: o.isInstancedMesh ? 'inst' : 'mesh', hex, map: !!(m && m.map), vcol: !!(m && m.vertexColors), r: bs.radius.toFixed(0), cx: c.x.toFixed(0), cy: c.y.toFixed(1), cz: c.z.toFixed(0), vis: o.visible });
  });
  return rows.filter(r => ['ffffff', 'dcd4c2', 'd8d4c8', 'dacfc0'].includes(r.hex));
});
console.log(JSON.stringify(listing, null, 0).slice(0, 3000));
// hide families one at a time by material hex and reshoot
const targets = ['d8d4c8', 'dcd4c2', 'ffffff'];
for (const hex of targets) {
  await page.evaluate((hex) => {
    window.__hidden = [];
    g: for (const o of window.__game.scene.children) {
      if (!o.isMesh && !o.isInstancedMesh) continue;
      const m = o.material;
      if (m && m.color && m.color.getHex().toString(16) === hex) { window.__hidden.push([o, o.visible]); o.visible = false; }
    }
  }, hex);
  await page.evaluate(() => {
    const cam = new (window.__game.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(170, 520, 170);
    cam.lookAt(200, 0, 200);
    const g = window.__game;
    const farT = THREE.MathUtils.smoothstep(cam.position.y, 30, 300);
    const camR = Math.hypot(cam.position.x, cam.position.z);
    const edgeK = THREE.MathUtils.smoothstep(camR, 100, 225);
    g.scene.fog.near = 70;
    g.scene.fog.far = 470 + 1200 * farT;
    g.scene.fog.color.lerp(new (g.scene.fog.color.constructor)(0xded8c8), farT * 0.82);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235 * (1 - farT) * (1 - edgeK);
    u.uHazeBase.value = 235 * (1 - farT);
    g.renderer.render(g.scene, cam);
  });
  await page.screenshot({ path: `shots/s102h_${hex}.png` });
  await page.evaluate(() => { for (const [o, v] of window.__hidden) o.visible = v; });
  console.log('shot', hex);
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);

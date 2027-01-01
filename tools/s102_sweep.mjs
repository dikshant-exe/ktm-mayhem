// s102j: sweep EVERY pale material group, hide one at a time, score the
// white-rect window (560..640, 370..430) against base. The group whose hide
// kills the white owns it.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4540;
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
const boot = async () => {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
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
      return;
    } catch (e) {
      console.log('boot attempt', attempt, 'failed:', String(e).slice(0, 120));
      await page.waitForTimeout(3000);
    }
  }
  throw new Error('boot failed twice');
};
await boot();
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
// collect pale-material groups across the WHOLE scene graph
const groups = await page.evaluate(() => {
  const byMat = new Map();
  const all = [];
  window.__game.scene.traverse((o) => {
    if (!o.isMesh && !o.isInstancedMesh) return;
    o.__id = all.length; all.push(o);
    const m = o.material;
    if (!m || !m.color) return;
    const h = m.color.getHex();
    const { r, g: gg, b } = m.color;
    const lum = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
    if (lum < 0.75) return;
    const k = m.uuid;
    if (!byMat.has(k)) byMat.set(k, { uuid: k, hex: h.toString(16), map: !!m.map, vcol: !!m.vertexColors, meshes: [] });
    byMat.get(k).meshes.push(o);
  });
  return [...byMat.values()].map(v => ({ uuid: v.uuid, hex: v.hex, map: v.map, vcol: v.vcol, ids: v.meshes.map(m => m.__id), n: v.meshes.length }));
});
console.log('pale groups:', groups.length);
const scores = [];
for (const grp of groups) {
  await page.evaluate((meshIds) => {
    const all = [];
    window.__game.scene.traverse((o) => { if (o.isMesh || o.isInstancedMesh) all.push(o); });
    window.__hid = [];
    for (const id of meshIds) { const o = all[id]; if (o) { window.__hid.push([o, o.visible]); o.visible = false; } }
  }, grp.ids);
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
  // score the white-rect window: mean luminance of screen box
  const lum = await page.evaluate(() => {
    const gl = window.__game.renderer.getContext();
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let sum = 0, n = 0;
    for (let sy = 370; sy < 430; sy += 2) for (let sx = 560; sx < 640; sx += 2) {
      const i = (sy * w + sx) * 4; // readPixels is bottom-up; window small, symmetric enough
      sum += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]; n++;
    }
    return sum / n;
  });
  scores.push({ ...grp, lum });
  await page.evaluate(() => { for (const [o, v] of window.__hid) o.visible = v; });
}
scores.sort((a, b) => a.lum - b.lum);
for (const s of scores.slice(0, 10)) console.log(`lum=${s.lum.toFixed(1)} hex=${s.hex} map=${s.map} vcol=${s.vcol} n=${s.n}`);
console.log('---');
for (const s of scores) console.log(`${s.lum.toFixed(1)} ${s.hex} map=${s.map ? 1 : 0} v=${s.vcol ? 1 : 0} n=${s.n}`);
await browser.close(); server.kill(); process.exit(0);

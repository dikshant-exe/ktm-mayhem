// s102: roof-colour ownership A/B for the open carry (c) — "aerial city roofs
// read pale-white vs the ring aerial's terracotta". Shoot the s101t aerial
// poses, then hide material buckets by hex (roof tin / roof conc+mud / bodies)
// and classify pixels red-vs-pale to own the white blocks.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4520;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
const poses = [
  { name: 's102_520', ex: 170, ey: 520, ez: 170, tx: 200, ty: 0, tz: 200 },
  { name: 's102_300', ex: 170, ey: 300, ez: 170, tx: 200, ty: 0, tz: 200 },
];
const TIN = [0x9c5a40, 0xa85148, 0x8fa1ad, 0x7d9080, 0xa9a49b];
const CONCMUD = [0x9a958c, 0xa39e94, 0x8e897f, 0x9d8f78];
const BODY = [0x9c6b4f, 0xa88d6f, 0x8f7a5e, 0x7d6650, 0xb09a7e];
for (const s of poses) {
  await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  const census = await page.evaluate(({ TIN, CONCMUD, BODY }) => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(60);
    g.renderer.render = real;
    // bucket city-static meshes by material hex family
    const groups = { tin: [], concmud: [], body: [], other: [] };
    const inSet = (h, set) => set.includes(h);
    let cityMeshes = 0;
    g.scene.traverse((o) => {
      if (!o.isMesh || !o.userData.cityStatic) return;
      cityMeshes++;
      const mat = o.material;
      if (!mat || !mat.color) return;
      const h = mat.color.getHex();
      if (inSet(h, TIN)) groups.tin.push(o);
      else if (inSet(h, CONCMUD)) groups.concmud.push(o);
      else if (inSet(h, BODY)) groups.body.push(o);
      else groups.other.push(o);
    });
    window.__groups = groups;
    return {
      cityMeshes,
      counts: Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, v.length])),
      hexSample: [...new Set(groups.other.slice(0, 400).map(m => m.material.color.getHex()))].slice(0, 24).map(h => h.toString(16)),
    };
  }, { TIN, CONCMUD, BODY });
  console.log('census', s.name, JSON.stringify(census), (errors[0] || '').slice(0, 120)); errors.length = 0;
  for (const variant of ['base', 'no_tin', 'no_concmud', 'no_body']) {
    await page.evaluate((variant) => {
      const g = window.__groups;
      const setVis = (arr, vis) => arr.forEach(o => { o.visible = vis; });
      setVis(g.tin, variant !== 'no_tin');
      setVis(g.concmud, variant !== 'no_concmud');
      setVis(g.body, variant !== 'no_body');
    }, variant);
    await page.evaluate((s) => {
      const cam = new (window.__game.camera.constructor)(55, 16 / 9, 0.05, 4000);
      cam.position.set(s.ex, s.ey, s.ez);
      cam.lookAt(s.tx, s.ty, s.tz);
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
    }, s);
    await page.screenshot({ path: `shots/${s.name}_${variant}.png` });
    console.log('shot', s.name, variant, (errors[0] || '').slice(0, 120)); errors.length = 0;
  }
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);

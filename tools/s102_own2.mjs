// s102d: decisive ownership — noon_down pose, hide (a) every cityStatic mesh,
// (b) all roof-palette meshes, (c) the white/map kit buckets. Also dump the
// hit stack over a white patch.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4528;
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
const TIN = [0x9c5a40, 0xa85148, 0x96543e, 0xb0573f, 0x944a38, 0x8fa1ad, 0x7d9080, 0xa9a49b];
const CONCMUD = [0x8f8a80, 0x978f83, 0x857f74, 0x9d8f78];
const stack = await page.evaluate(({ TIN, CONCMUD }) => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
  cam.position.set(170, 520, 170);
  cam.lookAt(200, 0, 200);
  cam.updateMatrixWorld();
  const rc = new g.THREE.Raycaster();
  const hits = [];
  for (const [sx, sy] of [[460, 360], [520, 430], [580, 300], [420, 470]]) {
    const ndc = new g.THREE.Vector2((sx / 1280) * 2 - 1, -(sy / 720) * 2 + 1);
    rc.setFromCamera(ndc, cam);
    const hs = rc.intersectObjects(g.scene.children, true)
      .filter(h => !h.object.material || h.object.material.opacity === undefined || h.object.material.opacity > 0.05)
      .slice(0, 6)
      .map(h => {
        const m = h.object.material;
        const hex = m && m.color ? m.color.getHex().toString(16) : 'shader';
        return `${h.object.userData.cityStatic ? 'city' : h.object.isInstancedMesh ? 'inst' : 'dyn'} ${hex}${m && m.map ? '+map' : ''}${m && m.vertexColors ? '+vcol' : ''} y=${h.point.y.toFixed(1)} @${h.point.x.toFixed(0)},${h.point.z.toFixed(0)}`;
      });
    hits.push([sx, sy, ...hs]);
  }
  return hits;
}, { TIN, CONCMUD });
console.log(stack.map(s => s.join('\n  ')).join('\n---\n'));
for (const variant of ['base', 'no_city', 'no_roofs', 'no_kit']) {
  await page.evaluate(({ variant, TIN, CONCMUD }) => {
    const g = window.__game;
    g.scene.traverse((o) => {
      if (!o.isMesh || !o.userData.cityStatic) return;
      const m = o.material;
      const hex = m && m.color ? m.color.getHex() : null;
      let hide = false;
      if (variant === 'no_city') hide = true;
      else if (variant === 'no_roofs') hide = hex !== null && [...TIN, ...CONCMUD, 0x9d8f78].includes(hex);
      else if (variant === 'no_kit') hide = !!(m && m.map && m.vertexColors);
      o.visible = !hide;
    });
  }, { variant, TIN, CONCMUD });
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
  await page.screenshot({ path: `shots/s102own_${variant}.png` });
  console.log('shot', variant);
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);

// s102i: hide each white ground mesh index individually.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4538;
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
// name each white root mesh: geometry dims + material props
const names = await page.evaluate(() => {
  const rows = [];
  window.__game.scene.children.forEach((o, idx) => {
    if ((!o.isMesh && !o.isInstancedMesh) || !o.material || !o.material.color) return;
    const hex = o.material.color.getHex().toString(16);
    if (hex !== 'ffffff') return;
    const g = o.geometry;
    let desc = '';
    if (g.attributes.position) {
      g.computeBoundingSphere();
      const bs = g.boundingSphere;
      desc = `r=${bs.radius.toFixed(0)} c=(${bs.center.x.toFixed(0)},${bs.center.y.toFixed(1)},${bs.center.z.toFixed(0)}) verts=${g.attributes.position.count}`;
    }
    rows.push({ idx, type: o.isInstancedMesh ? 'inst:' + o.count : 'mesh', map: !!o.material.map, desc, probe: o.userData.probe || '' });
  });
  return rows;
});
console.log(JSON.stringify(names));
for (const { idx } of names.filter(n => n.type.startsWith('mesh'))) {
  await page.evaluate((idx) => {
    window.__saved = window.__game.scene.children[idx].visible;
    window.__game.scene.children[idx].visible = false;
  }, idx);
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
  await page.screenshot({ path: `shots/s102i_${idx}.png` });
  await page.evaluate((idx) => { window.__game.scene.children[idx].visible = window.__saved; }, idx);
  console.log('shot idx', idx);
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);

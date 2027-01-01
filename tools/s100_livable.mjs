// s100 probe 5 — live A/B of pool-material variants, no source edits:
//   A as-is | B +anisotropy | C B + no near-fade | D C + brightness
// Each variant: composed screenshot + road luminance samples at 10/20/40/70m.
// Also samples projected LENS-disc pixels vs a market bulb (why no blaze?).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import fs from 'node:fs';
const PORT = 4605;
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
const shots = [
  { name: 'n_centre', time: 0.93, ex: 0, ey: 1.7, ez: -8, tx: 0, ty: 2.0, tz: -80 },
  { name: 'n_v', time: 0.93, ex: -42.5, ey: 1.7, ez: -110, tx: -42.5, ty: 2.2, tz: -170 },
];
for (const s of shots) {
  await page.goto(`http://localhost:${PORT}/?time=${s.time}`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  // set pose once, restore material to baseline each variant
  const variants = await page.evaluate(async (s) => {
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
    const mat = g.city.lampPoolMat;
    const MAXAN = g.renderer.capabilities.getMaxAnisotropy();
    const draw = () => g.post.composer.render();
    const shot = () => g.renderer.domElement.toDataURL('image/png');
    const out = {};
    const variants = ['A', 'B', 'C', 'D'];
    for (const v of variants) {
      // restore baseline
      mat.map.anisotropy = 1; mat.map.needsUpdate = true;
      mat.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying float vPoolDist;')
          .replace('#include <project_vertex>', '#include <project_vertex>\n  vPoolDist = length(mvPosition.xyz);');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vPoolDist;')
          .replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.a *= smoothstep(9.0, 13.0, vPoolDist);');
      };
      mat.opacity = 0.40;
      mat.color.setHex(0xffffff);
      mat.needsUpdate = true;
      if (v === 'B' || v === 'C' || v === 'D') { mat.map.anisotropy = MAXAN; mat.map.needsUpdate = true; }
      if (v === 'C' || v === 'D') { mat.onBeforeCompile = () => {}; mat.needsUpdate = true; }
      if (v === 'D') { mat.color.setHex(0xffffff).multiplyScalar(1.6); mat.opacity = 0.55; }
      // fresh frame after program change
      draw(); draw();
      out[v] = shot();
    }
    // lens vs market bulb pixel evidence (variant A baseline restored above)
    mat.needsUpdate = true; draw();
    // find lens mesh: InstancedMesh with BoxGeometry 0.34 box — identify by material name? use userData
    let lens = null;
    g.scene.traverse(o => { if (o.isInstancedMesh && o.material.userData && o.material.userData.base === 0xfff2c4) lens = o; });
    const sampleAt = (wx, wy, wz) => {
      const v = new g.THREE.Vector3(wx, wy, wz).project(cam);
      const x = Math.round((v.x * 0.5 + 0.5) * 1280), y = Math.round((-v.y * 0.5 + 0.5) * 720);
      return { x, y, z: v.z };
    };
    // lenses on the x=0 road ahead: mid lamps at z=-23 (x=+4.8) and corner lamps near z=-46
    const lensSamples = lens ? [sampleAt(4.8, 5.12, -23), sampleAt(-4.8, 5.12, -23 - 46 + 46), sampleAt(4.8, 5.12, -69)].filter(q => q.z < 1) : [];
    // a market bulb: nearest market group bulb point
    const g2 = window.__game;
    let bulbSample = null;
    if (g2.market && g2.market._bulbPts && g2.market._bulbPts.length) {
      // find a bulb within 60m of camera
      for (let i = 0; i < g2.market._bulbPts.length; i += 3) {
        const dx = g2.market._bulbPts[i] - s.ex, dy = g2.market._bulbPts[i + 1] - s.ey, dz = g2.market._bulbPts[i + 2] - s.ez;
        if (dx * dx + dy * dy + dz * dz < 3600) { bulbSample = sampleAt(g2._bulbPts ? 0 : g2.market._bulbPts[i], g2.market._bulbPts[i + 1], g2.market._bulbPts[i + 2]); break; }
      }
    }
    return { out, lensSamples, bulbSample };
  }, s);
  const decode = (d) => PNG.sync.read(Buffer.from(d.split(',')[1], 'base64'));
  const imgs = {};
  for (const v of ['A', 'B', 'C', 'D']) imgs[v] = decode(variants.out[v]);
  const lum = (img, x, y) => {
    const xi = Math.max(0, Math.min(1279, x | 0)), yi = Math.max(0, Math.min(719, y | 0));
    const i = (yi * 1280 + xi) * 4;
    return (img.data[i] + img.data[i + 1] + img.data[i + 2]) / 3;
  };
  // road-centre luminance band: ground at distance d (eye 1.7m) projects to
  // y = 360 + atan(1.63/d)/(27.5deg)*360
  const rows = { d10: 482, d20: 421, d40: 390, d70: 376 };
  console.log(`\n== ${s.name}`);
  for (const [tag, y] of Object.entries(rows)) {
    const parts = ['A', 'B', 'C', 'D'].map(v => {
      let mx = 0;
      for (let x = 560; x <= 720; x++) mx = Math.max(mx, lum(imgs[v], x, y));
      return `${v}:${mx.toFixed(0)}`;
    }).join(' ');
    console.log(`  roadrow ${tag} (y=${y})  ${parts}`);
  }
  // lens + bulb pixel evidence, sampled on every variant image
  const pixAt = (q) => ['A', 'B', 'C', 'D'].map(v => lum(imgs[v], q.x, q.y).toFixed(0)).join('/');
  for (const [i, q] of (variants.lensSamples || []).entries()) console.log(`  lens${i} (${q.x},${q.y}): A/B/C/D = ${pixAt(q)}`);
  if (variants.bulbSample) console.log(`  marketBulb (${variants.bulbSample.x},${variants.bulbSample.y}): A/B/C/D = ${pixAt(variants.bulbSample)}`);
  for (const v of ['A', 'B', 'C', 'D']) fs.writeFileSync(`shots/s100v_${s.name}_${v}.png`, PNG.sync.write(imgs[v]));
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);

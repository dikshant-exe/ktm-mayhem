// s96 v3: all material mutations set needsUpdate; dump asphalt canvas texels.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import { readFileSync, mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
for (let i = 0; i < 150; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  window.__pumpHidden = (n) => {
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(n);
    g.renderer.render = real;
  };
  g.player.placeAt({ x: 44, y: 0, z: -44 }, Math.PI);
  g.monsoon.state = 'rain'; g.monsoon.timer = 99999; g.monsoon.rain = 1;
  window.__setPaused(false);
  window.__pumpHidden(600);
  g.dayNight.time = 14 / 24;
  window.__pumpHidden(8);
  window.__setPaused(true);
  g.city.roadMats.forEach((m) => {
    m.userData._map = m.map; m.userData._rough = m.roughnessMap;
    m.userData._bump = m.bumpMap; m.userData._color = m.color.getHex();
    m.userData._rough0 = m.roughness;
  });
  window.__armReset = () => {
    for (const m of g.city.roadMats) {
      m.map = m.userData._map; m.roughnessMap = m.userData._rough;
      m.bumpMap = m.userData._bump; m.color.setHex(m.userData._color);
      m.roughness = m.userData._rough0; m.metalness = 0;
      m.emissive.setHex(0x000000); m.emissiveIntensity = 1.0;
      m.needsUpdate = true;
    }
    g.scene.fog.near = 18; g.scene.fog.far = 110;
    g.dayNight.hemi.intensity = 3.1;
    if (g.post && g.post.gradePass) g.post.gradePass.enabled = true;
    if (g.post && g.post.gtaoPass) g.post.gtaoPass.enabled = true;
  };
});

// map texel dump: which meshes share roadMats, canvas texel stats
const dump = await page.evaluate(() => {
  const g = window.__game;
  const m = g.city.roadMats[0];
  const out = { users: [] };
  g.scene.traverse((o) => {
    const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    if (mats.includes(m)) out.users.push(o.name || o.type + ':' + (o.geometry ? o.geometry.type : '?'));
  });
  const img = m.map && m.map.image;
  if (img && img.width) {
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, img.width, img.height).data;
    let mn = 999, mx = 0, sum = 0, n = 0, aMn = 999;
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      mn = Math.min(mn, l); mx = Math.max(mx, l); sum += l; n++;
      aMn = Math.min(aMn, d[i + 3]);
    }
    out.tex = { w: img.width, h: img.height, minL: +mn.toFixed(1), maxL: +mx.toFixed(1),
      meanL: +(sum / n).toFixed(1), alphaMin: aMn, cs: m.map.colorSpace };
  } else out.tex = 'no canvas image';
  out.mat = { color: m.color.getHexString(), roughness: m.roughness, metalness: m.metalness,
    hasMap: !!m.map, hasRough: !!m.roughnessMap, hasBump: !!m.bumpMap };
  return out;
});
console.log('DUMP:', JSON.stringify(dump, null, 1));

const PX = [
  [640, 690, 'road5m'],
  [640, 560, 'road7m'],
  [830, 430, 'facade11m'],
  [710, 360, 'zebra25m'],
];

const ARMS = [
  ['base_rain', ''],
  ['hideRoadMesh', `
    const m0 = g.city.roadMats[0];
    const users = []; g.scene.traverse(o => {
      const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      if (ms.includes(m0)) users.push(o);
    });
    window.__roadUsers = users;
    for (const o of users) o.visible = false;`],
  ['roadFlatColor', `
    // kill ALL maps + normal Perturbation, keep Standard type
    for (const m of g.city.roadMats) {
      m.map = null; m.roughnessMap = null; m.bumpMap = null;
      m.needsUpdate = true;
    }`],
  ['glErrorProbe', `
    const gl = g.renderer.getContext();
    window.__glErrBefore = gl.getError();
    g.renderer.render(g.scene, g.camera);
    window.__glErrAfter = gl.getError();
    window.__drawCalls = g.renderer.info.render.calls;
    window.__triangles = g.renderer.info.render.triangles;`],
  ['freshWhiteMap', `
    const c2 = document.createElement('canvas'); c2.width = 8; c2.height = 8;
    const cx2 = c2.getContext('2d'); cx2.fillStyle = '#ffffff'; cx2.fillRect(0,0,8,8);
    const t2 = new g.THREE.CanvasTexture(c2);
    for (const m of g.city.roadMats) { m.map = t2; m.needsUpdate = true; }`],
  ['origMap_cloneFresh', `
    const c3 = g.city.roadMats[0].userData._map.image;
    const t3 = new g.THREE.CanvasTexture(c3); t3.colorSpace = g.city.roadMats[0].userData._map.colorSpace;
    for (const m of g.city.roadMats) { m.map = t3; m.needsUpdate = true; }`],
  ['noMap_TRUE', `for (const m of g.city.roadMats) { m.map = null; m.needsUpdate = true; }`],
  ['emissive_full', `for (const m of g.city.roadMats) { m.emissive.setHex(0xffffff); m.emissiveIntensity = 1.0; m.needsUpdate = true; }`],
];

for (const [name, src] of ARMS) {
  await page.evaluate(() => window.__armReset());
  if (src) await page.evaluate((s) => { const g = window.__game; (new Function('g', s))(g); }, src);
  await page.evaluate(() => window.__pump(2));
  const shot = `shots/s96a3_${name}.png`;
  await page.screenshot({ path: shot, timeout: 45000 });
  const png = PNG.sync.read(readFileSync(shot));
  const row = PX.map(([px, py, label]) => {
    const i = (png.width * py + px) << 2;
    return `${label}=${png.data[i]},${png.data[i + 1]},${png.data[i + 2]}`;
  }).join('  ');
  console.log(name.padEnd(16), row);
}
console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close(); server.kill(); process.exit(0);

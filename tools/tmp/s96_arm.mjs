// s96: rain near-field darkness attribution v2. Arms are source strings run
// via new Function('g', src) so they get the game handle. Road-material
// swap arms first — the zebra/road brightness split says MATERIAL, not light.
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
  // pin the pose ONCE, converge once, then freeze pose for all arms
  g.player.placeAt({ x: 44, y: 0, z: -44 }, Math.PI);
  g.monsoon.state = 'rain'; g.monsoon.timer = 99999; g.monsoon.rain = 1;
  window.__setPaused(false);
  window.__pumpHidden(600);
  g.dayNight.time = 14 / 24;
  window.__pumpHidden(8);
  window.__setPaused(true);
  window.__armReset = () => {
    const gg = window.__game;
    for (const m of gg.city.roadMats) {
      m.color.setHex(0x8e8678); m.roughness = 0.38;
      m.map = gg.city.roadMats[0].userData._map || m.map; // restored below
    }
  };
});
await page.evaluate(() => {
  const g = window.__game;
  // stash road material originals for reset between arms
  g.city.roadMats.forEach((m, i) => {
    m.userData._map = m.map; m.userData._rough = m.roughnessMap;
    m.userData._bump = m.bumpMap; m.userData._color = m.color.getHex();
    m.userData._rough0 = m.roughness;
  });
  window.__armReset = () => {
    for (const m of g.city.roadMats) {
      m.map = m.userData._map; m.roughnessMap = m.userData._rough;
      m.bumpMap = m.userData._bump; m.color.setHex(m.userData._color);
      m.roughness = m.userData._rough0; m.metalness = 0;
      m.needsUpdate = true;
    }
    g.scene.fog.near = 18; g.scene.fog.far = 110;
    g.dayNight.hemi.intensity = 3.1;
    if (g.post && g.post.gradePass) g.post.gradePass.enabled = true;
    if (g.post && g.post.gtaoPass) g.post.gtaoPass.enabled = true;
  };
});

const PX = [
  [640, 690, 'road5m'],
  [640, 560, 'road7m'],
  [830, 430, 'facade11m'],
  [710, 360, 'zebra25m'],
];

const ARMS = [
  ['base_rain', ''],
  ['road_noMap', `for (const m of g.city.roadMats) m.map = null;`],
  ['road_noRoughMap', `for (const m of g.city.roadMats) { m.roughnessMap = null; m.roughness = 0.38; }`],
  ['road_noBump', `for (const m of g.city.roadMats) m.bumpMap = null;`],
  ['road_whiteLambert', `
    for (const m of g.city.roadMats) { m.map = null; m.roughnessMap = null; m.bumpMap = null;
      m.color.setHex(0xffffff); m.roughness = 1.0; m.needsUpdate = true; }`],
  ['road_roughDry', `for (const m of g.city.roadMats) { m.roughnessMap = null; m.roughness = 1.0; }`],
  ['fogDry', `g.scene.fog.near = 70; g.scene.fog.far = 470;`],
  ['hemiX2', `g.dayNight.hemi.intensity = 6.2;`],
  ['noGrade', `if (g.post && g.post.gradePass) g.post.gradePass.enabled = false;`],
  ['noGtao', `if (g.post && g.post.gtaoPass) g.post.gtaoPass.enabled = false;`],
];

for (const [name, src] of ARMS) {
  await page.evaluate(() => window.__armReset());
  if (src) await page.evaluate((s) => { const g = window.__game; (new Function('g', s))(g); }, src);
  await page.evaluate(() => window.__pump(2));
  const shot = `shots/s96arm_${name}.png`;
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

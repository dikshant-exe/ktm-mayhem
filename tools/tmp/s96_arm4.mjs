// s96 v4: needsUpdate-correct isolation of map/roughMap/bump/shadow in rain,
// plus a Lambert-with-map arm and a dry-reference boot for the same arms.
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
  window.__setWeather = (rn) => {
    g.monsoon.state = rn ? 'rain' : 'dry';
    g.monsoon.timer = 99999; g.monsoon.rain = rn;
    window.__setPaused(false);
    window.__pumpHidden(300);
    window.__setPaused(true);
    if (rn) {
      for (const m of g.city.roadMats) { m.color.setHex(0x8e8678); m.roughness = 0.38; }
      g.scene.fog.near = 18; g.scene.fog.far = 110;
    } else {
      for (const m of g.city.roadMats) { m.color.setHex(0xb3aa99); m.roughness = 1.0; }
      g.scene.fog.near = 70; g.scene.fog.far = 470;
    }
  };
  window.__armReset = () => {
    for (const m of g.city.roadMats) {
      m.map = m.userData._map; m.roughnessMap = m.userData._rough;
      m.bumpMap = m.userData._bump; m.color.setHex(m.userData._color);
      m.roughness = m.userData._rough0; m.metalness = 0;
      m.needsUpdate = true;
    }
    if (g.dayNight.sun) g.dayNight.sun.castShadow = true;
  };
});

const PX = [
  [640, 690, 'road5m'],
  [640, 560, 'road7m'],
  [710, 360, 'zebra25m'],
];

// [name, armSrc, wet]
const ARMS = [
  ['rain_base', '', 1],
  ['rain_noBump', `for (const m of g.city.roadMats) { m.bumpMap = null; m.needsUpdate = true; }`, 1],
  ['rain_noRoughMap', `for (const m of g.city.roadMats) { m.roughnessMap = null; m.needsUpdate = true; }`, 1],
  ['rain_bumpScale0', `for (const m of g.city.roadMats) m.bumpScale = 0;`, 1],
  ['rain_noSunShadow', `g.dayNight.sun.castShadow = false;`, 1],
  ['rain_lambertSameMap', `
    const g2 = g;
    for (const m of g2.city.roadMats) {
      const lm = new g2.THREE.MeshLambertMaterial({ map: m.userData._map, color: m.color.getHex() });
      const o = g2.scene.getObjectByProperty('material', m);
      if (o) o.material = lm;
    }`, 1],
  ['dry_base', '', 0],
  ['dry_noBump', `for (const m of g.city.roadMats) { m.bumpMap = null; m.needsUpdate = true; }`, 0],
];

for (const [name, src, wet] of ARMS) {
  await page.evaluate(() => window.__armReset());
  await page.evaluate((w) => window.__setWeather(w), wet);
  if (src) await page.evaluate((s) => { const g = window.__game; (new Function('g', s))(g); }, src);
  await page.evaluate(() => window.__pump(2));
  const shot = `shots/s96a4_${name}.png`;
  await page.screenshot({ path: shot, timeout: 45000 });
  const png = PNG.sync.read(readFileSync(shot));
  const row = PX.map(([px, py, label]) => {
    const i = (png.width * py + px) << 2;
    return `${label}=${png.data[i]},${png.data[i + 1]},${png.data[i + 2]}`;
  }).join('  ');
  console.log(name.padEnd(20), row);
}
console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close(); server.kill(); process.exit(0);

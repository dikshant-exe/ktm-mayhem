// s93 A/B matrix, one server boot, one page re-navigated per variant:
//   midband  guard ON / OFF   (aerial_override pose not needed here)
//   aerial   guard ON / OFF   (override hazeAnchor 520 + hazeBase 30, exact
//                              sweep pose — the s93_line probe missed hazeBase,
//                              which skewed every mid-band tone)
// Row-consensus scan on each shot + saved crops for visual verdict.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});

const scanRows = (file, y0, y1) => {
  const png = PNG.sync.read(readFileSync(file));
  const lum = (x, y) => {
    const i = (png.width * y + x) << 2;
    return png.data[i] * 0.3 + png.data[i + 1] * 0.59 + png.data[i + 2] * 0.11;
  };
  const rows = [];
  for (let y = y0; y < y1; y++) {
    let up = 0, dn = 0;
    for (let x = 20; x < 1260; x += 20) {
      const d = lum(x, y - 4) - lum(x, y + 4);
      if (d > 10) up++; else if (d < -10) dn++;
    }
    if (up > 12 || dn > 12) rows.push({ y, up, dn });
  }
  return rows;
};

for (const [pose, guard] of [['midband', 1], ['midband', 0], ['aerial', 1], ['aerial', 0]]) {
  const url = 'http://localhost:4173/' + (guard ? '' : '?eyeguard=0');
  await page.goto(url, { waitUntil: 'load' });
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
    window.__fogDefault = {
      near: g.scene.fog.near, far: g.scene.fog.far,
      hazeAnchor: g.sky.field.uniforms.uHazeAnchor.value,
      hazeBase: g.sky.field.uniforms.uHazeBase.value,
    };
  });
  await page.evaluate(() => window.__pumpHidden(30));
  await page.evaluate(([pose]) => {
    const g = window.__game;
    g.scene.fog.near = window.__fogDefault.near;
    g.scene.fog.far = window.__fogDefault.far;
    g.sky.field.uniforms.uHazeAnchor.value = window.__fogDefault.hazeAnchor;
    g.sky.field.uniforms.uHazeBase.value = window.__fogDefault.hazeBase;
    if (pose === 'midband') {
      g.player.placeAt({ x: 0, y: 0, z: -20 }, 0);
      g.monsoon.state = 'dry'; g.monsoon.timer = 99999; g.monsoon.rain = 0;
      window.__setPaused(false);
      window.__pumpHidden(600);
      g.dayNight.time = 10.5 / 24;
      window.__pumpHidden(8);
      window.__setPaused(true);
      g.camera.position.set(0, 12, -300);
      g.camera.lookAt(0, 45, -480);
      g.scene.fog.near = 70; g.scene.fog.far = 1670;
      g.sky.field.uniforms.uHazeAnchor.value = 183;
    } else {
      g.player.placeAt({ x: 44, y: 0, z: -44 }, Math.PI);
      g.monsoon.state = 'dry'; g.monsoon.timer = 99999; g.monsoon.rain = 0;
      window.__setPaused(false);
      window.__pumpHidden(600);
      g.dayNight.time = 10.5 / 24;
      window.__pumpHidden(8);
      window.__setPaused(true);
      g.camera.position.set(60, 190, -80);
      g.camera.lookAt(0, 60, -760);
      g.scene.fog.near = 70; g.scene.fog.far = 1670;
      g.sky.field.uniforms.uHazeAnchor.value = 520;
      g.sky.field.uniforms.uHazeBase.value = 30;
    }
    window.__pump(2);
  }, [pose]);
  const shot = `shots/s93_${pose}_g${guard}.png`;
  await page.screenshot({ path: shot, timeout: 45000 });
  console.log(pose, 'guard', guard, 'rows:', JSON.stringify(scanRows(shot, pose === 'aerial' ? 380 : 360, 680)));
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

// s93 verify: (a) midband pose after the terrace eye-level guard — row scan
// must show no full-width pale band at ~y476; (b) aerial with DEFAULT haze
// (no diagnostic override) to judge whether the s92 aerial line survives real
// in-game haze.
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
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
const killf = process.argv[2] || '';
await page.goto('http://localhost:4173/' + (killf ? `?killfield=${killf}` : ''), { waitUntil: 'load' });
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

const scanRows = (file) => {
  const png = PNG.sync.read(readFileSync(file));
  const lum = (x, y) => {
    const i = (png.width * y + x) << 2;
    return png.data[i] * 0.3 + png.data[i + 1] * 0.59 + png.data[i + 2] * 0.11;
  };
  const rows = [];
  const y1 = file.includes('aerial') ? 680 : 580, y0 = file.includes('aerial') ? 380 : 360;
  for (let y = y0; y < y1; y++) {
    let up = 0, dn = 0, n = 0;
    for (let x = 20; x < 1260; x += 20) {
      const d = lum(x, y - 4) - lum(x, y + 4);
      n++; if (d > 10) up++; else if (d < -10) dn++;
    }
    if (up > 12 || dn > 12) rows.push({ y, up, dn });
  }
  return rows;
};

const POSES = {
  midband: { place: [0, -20, 0], time: 10.5, cam: { pos: [0, 12, -300], look: [0, 45, -480], fog: [70, 1670], hazeA: 183 } },
  aerial_def: { place: [44, -44, Math.PI], time: 10.5, cam: { pos: [60, 190, -80], look: [0, 60, -760], fog: [70, 1670], hazeA: null } },
};

for (const [name, P] of Object.entries(POSES)) {
  await page.evaluate(([P]) => {
    const g = window.__game;
    g.scene.fog.near = window.__fogDefault.near;
    g.scene.fog.far = window.__fogDefault.far;
    g.sky.field.uniforms.uHazeAnchor.value = window.__fogDefault.hazeAnchor;
    g.sky.field.uniforms.uHazeBase.value = window.__fogDefault.hazeBase;
    g.player.placeAt({ x: P.place[0], y: 0, z: P.place[1] }, P.place[2]);
    g.monsoon.state = 'dry'; g.monsoon.timer = 99999; g.monsoon.rain = 0;
    window.__setPaused(false);
    window.__pumpHidden(600);
    g.dayNight.time = P.time / 24;
    window.__pumpHidden(8);
    window.__setPaused(true);
    g.camera.position.set(...P.cam.pos);
    g.camera.lookAt(...P.cam.look);
    g.scene.fog.near = P.cam.fog[0]; g.scene.fog.far = P.cam.fog[1];
    if (P.cam.hazeA != null) g.sky.field.uniforms.uHazeAnchor.value = P.cam.hazeA;
    window.__pump(2);
  }, [P]);
  const shot = `shots/${process.argv[3] || 's93v'}_${name}${killf ? '_kill'+killf : ''}.png`;
  await page.screenshot({ path: shot, timeout: 45000 });
  console.log(name, 'rows:', JSON.stringify(scanRows(shot)));
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

// s95: composer pass attribution on the exact sweep rain pose — sample
// verified road pixels (projected world points, near + mid + far) and a
// facade reference under: full chain / gtao off / grade off / both off.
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
});
await page.evaluate(() => window.__pumpHidden(30));

await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: 44, y: 0, z: -44 }, Math.PI);
  g.monsoon.state = 'rain'; g.monsoon.timer = 99999; g.monsoon.rain = 1;
  window.__setPaused(false);
  window.__pumpHidden(600);
  g.dayNight.time = 14 / 24;
  window.__pumpHidden(8);
  window.__setPaused(true);
});

// project road world points once (camera frozen by pause)
const pix = await page.evaluate(() => {
  const g = window.__game;
  const v = new g.THREE.Vector3();
  const out = [];
  for (const [wx, wz, tag] of [[46, -50, 'near'], [46, -60, 'mid'], [46, -90, 'far']]) {
    v.set(wx, 0.03, wz).project(g.camera);
    out.push([Math.round((v.x * 0.5 + 0.5) * 1280), Math.round((-v.y * 0.5 + 0.5) * 720), tag]);
  }
  return out;
});
console.log('road px:', JSON.stringify(pix));
const PIX = [...pix, [900, 200, 'facade']];

const ARMS = [
  ['full', {}],
  ['noGtao', { gtao: false }],
  ['noGrade', { grade: false }],
  ['none', { gtao: false, grade: false }],
];

for (const [name, off] of ARMS) {
  await page.evaluate((off) => {
    const g = window.__game;
    g.post.gtao.enabled = off.gtao !== false;
    g.post.grade.enabled = off.grade !== false;
    g.post.composer.render();
  }, off);
  const path = `shots/s95_pass_${name}.png`;
  await page.screenshot({ path, timeout: 45000 });
  const png = PNG.sync.read(readFileSync(path));
  const vals = PIX.map(([px, py, tag]) => {
    const i = (png.width * py + px) << 2;
    return `${tag}:${png.data[i]},${png.data[i + 1]},${png.data[i + 2]}`;
  });
  console.log(name.padEnd(8), vals.join('  '));
}
console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close();
server.kill();
process.exit(0);

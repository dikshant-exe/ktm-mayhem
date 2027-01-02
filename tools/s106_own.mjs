// s106: OWN the ring-aerial radial rays (s101(b) carry, condemned again in the
// fresh s104 sweep: broad light wedges across the hazed ridge plain + comb
// teeth along the green rim fringe). Variants: existing killfields + whole-
// layer hides (ridge mesh off, city off). Diff each against base and crop the
// two ray regions so the verdict is measured, not eyeballed.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { execSync } from 'node:child_process';
import { PNG } from 'pngjs';
import { readFileSync } from 'node:fs';
const PORT = 4512;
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
// variants: base + killfields + layer hides (?hide=ridge / ?hide=city handled
// in-page after boot via scene lookup — no build change needed)
const VARIANTS = [
  'base',
  'kf=gul', 'kf=butt', 'kf=rgully', 'kf=scrub', 'kf=paintmax', 'kf=paintall',
  'hide=ridge', 'hide=city',
];
const imgs = {};
for (const v of VARIANTS) {
  const [k, val] = v.includes('=') ? v.split('=') : [null, null];
  const q = k === 'kf' ? `?time=0.5&killfield=${val}` : '?time=0.5';
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  await page.evaluate((hide) => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    if (hide === 'ridge') { const m = g.scene.getObjectByName('ridgeField'); if (m) m.visible = false; }
    if (hide === 'city') { g.scene.traverse(o => { if (o.isMesh && o.name !== 'ridgeField') o.visible = false; }); }
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(60);
    g.renderer.render = real;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(170, 260, 170);
    cam.lookAt(200, 0, 200);
    const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const farT = smooth(cam.position.y, 30, 300);
    const camR = Math.hypot(cam.position.x, cam.position.z);
    const edgeK = smooth(camR, 100, 225);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235 * (1 - farT) * (1 - edgeK);
    u.uHazeBase.value = 235 * (1 - farT);
    g.scene.fog.near = 70;
    g.scene.fog.far = 470 + 1200 * farT;
    g.renderer.render(g.scene, cam);
  }, k === 'hide' ? val : null);
  const f = `shots/s106_${v.replace(/=/g, '_')}.png`;
  await page.screenshot({ path: f });
  imgs[v] = f;
  console.log('shot', v, (errors[0] || '').slice(0, 120)); errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill();
// diff every variant against base, whole-frame + the two ray regions
function rect(img, x, y, w, h) {
  let r = 0, g = 0, b = 0, n = 0, sd = 0;
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    const k = (j * img.width + i) * 4;
    r += img.data[k]; g += img.data[k + 1]; b += img.data[k + 2]; n++;
  }
  const mr = r / n, mg = g / n, mb = b / n;
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    const k = (j * img.width + i) * 4;
    sd += (img.data[k] - mr) ** 2 + (img.data[k + 1] - mg) ** 2 + (img.data[k + 2] - mb) ** 2;
  }
  return `mean (${mr | 0},${mg | 0},${mb | 0}) sd ${Math.sqrt(sd / n) | 0}`;
}
const base = PNG.sync.read(readFileSync(imgs['base']));
function diff(a, b) {
  let d = 0;
  for (let k = 0; k < a.data.length; k += 4) {
    d += Math.abs(a.data[k] - b.data[k]) + Math.abs(a.data[k + 1] - b.data[k + 1]) + Math.abs(a.data[k + 2] - b.data[k + 2]);
  }
  return (d / (a.width * a.height * 3)).toFixed(2);
}
// wedges: upper-left pale sector; fringe: green comb band at the rim arc
const REGIONS = { wedges: [80, 40, 500, 260], fringe: [300, 180, 700, 120] };
for (const v of VARIANTS.slice(1)) {
  const im = PNG.sync.read(readFileSync(imgs[v]));
  console.log(v.padEnd(14), 'diff', diff(base, im),
    'wedges', rect(im, ...REGIONS.wedges),
    'fringe', rect(im, ...REGIONS.fringe));
}
process.exit(0);

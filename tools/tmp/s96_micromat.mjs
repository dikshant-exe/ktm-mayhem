// s96: measure the map's albedo factor empirically in ONE RT scene.
// R = white Lambert (reference). Then white+map, colored, Standard variants.
// If white+map lands ~texel-linear (~0.1 of R) the map is honest; if ~0.01,
// the texel is being decoded twice.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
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

const out = await page.evaluate(() => {
  const g = window.__game;
  const TH = g.THREE;
  const m0 = g.city.roadMats[0];
  const tex = m0.map;
  const rend = g.renderer;
  const sc = new TH.Scene();
  const cam = new TH.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  cam.position.z = 1;
  // straight-down normal: quad faces +z, light from +z
  const hemi = new TH.HemisphereLight(0xffffff, 0xffffff, 3.0);
  sc.add(hemi);
  const rt = new TH.WebGLRenderTarget(64, 64);
  const read = (label, mat) => {
    const q = new TH.Mesh(new TH.PlaneGeometry(2, 2), mat);
    sc.add(q);
    rend.setRenderTarget(rt);
    rend.render(sc, cam);
    const buf = new Uint8Array(64 * 64 * 4);
    rend.readRenderTargetPixels(rt, 0, 0, 64, 64, buf);
    sc.remove(q);
    const i = (32 * 64 + 32) * 4;
    return `${label}=${buf[i]},${buf[i + 1]},${buf[i + 2]}`;
  };
  const res = [];
  res.push(read('L_white', new TH.MeshLambertMaterial({ color: 0xffffff })));
  res.push(read('L_white_map', new TH.MeshLambertMaterial({ map: tex, color: 0xffffff })));
  res.push(read('L_col0xb3aa99', new TH.MeshLambertMaterial({ color: 0xb3aa99 })));
  res.push(read('L_col_map', new TH.MeshLambertMaterial({ map: tex, color: 0xb3aa99 })));
  res.push(read('S_white', new TH.MeshStandardMaterial({ color: 0xffffff, roughness: 1 })));
  res.push(read('S_white_map', new TH.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 1 })));
  res.push(read('S_roadWet', new TH.MeshStandardMaterial({ map: tex, color: 0x8e8678, roughness: 0.38 })));
  res.push(read('S_white_map_roughFull', new TH.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 1, roughnessMap: m0.roughnessMap, bumpMap: m0.bumpMap, bumpScale: 0.022 })));
  rend.setRenderTarget(null);
  return res;
});
console.log(out.join('\n'));
console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close(); server.kill(); process.exit(0);

// s96: read back what the GPU holds for the asphalt canvas. Render a quad
// with MeshBasicMaterial(map) into a small RT and readRenderTargetPixels.
// Also the original road Standard material under a bare hemi light.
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
// pin rain like the sweep
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.state = 'rain'; g.monsoon.timer = 99999; g.monsoon.rain = 1;
  g.player.placeAt({ x: 44, y: 0, z: -44 }, Math.PI);
  window.__setPaused(false);
  window.__pumpHidden(600);
  g.dayNight.time = 14 / 24;
  window.__pumpHidden(8);
  window.__setPaused(true);
});

const out = await page.evaluate(() => {
  const g = window.__game;
  const TH = g.THREE;
  const m0 = g.city.roadMats[0];
  const tex = m0.userData._map ? m0.userData._map : m0.map;
  const rend = g.renderer;
  const sc = new TH.Scene();
  const cam = new TH.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  cam.position.z = 1;
  const rt = new TH.WebGLRenderTarget(64, 64);
  const read = (label, mat) => {
    const q = new TH.Mesh(new TH.PlaneGeometry(2, 2), mat);
    sc.add(q);
    rend.setRenderTarget(rt);
    rend.render(sc, cam);
    const buf = new Uint8Array(64 * 64 * 4);
    rend.readRenderTargetPixels(rt, 0, 0, 64, 64, buf);
    sc.remove(q);
    const i = (32 * 64 + 32) * 4; // centre texel
    return { label, centre: [buf[i], buf[i + 1], buf[i + 2]], cs: mat.map ? mat.map.colorSpace : null,
      repeat: mat.map ? [mat.map.repeat.x, mat.map.repeat.y] : null };
  };
  const res = [];
  res.push(read('basic_white', new TH.MeshBasicMaterial({ color: 0xffffff })));
  res.push(read('basic_asphalt', new TH.MeshBasicMaterial({ map: tex })));
  const flat = tex.clone(); flat.needsUpdate = true;
  res.push(read('basic_asphalt_clone', new TH.MeshBasicMaterial({ map: flat })));
  // standard material with the road's maps, hemi-lit, straight-on
  const std = new TH.MeshStandardMaterial({ map: tex, roughnessMap: m0.roughnessMap,
    bumpMap: m0.bumpMap, bumpScale: 0.02, color: 0xb3aa99, roughness: 0.38 });
  const hemi = new TH.HemisphereLight(0xffffff, 0x444444, 3.0);
  sc.add(hemi);
  res.push(read('std_roadmaps', std));
  rend.setRenderTarget(null);
  return { res, texInfo: { uuid: tex.uuid, version: tex.version, size: [tex.image.width, tex.image.height],
    minFilter: tex.minFilter, magFilter: tex.magFilter, generateMipmaps: tex.generateMipmaps,
    wrap: [tex.wrapS, tex.wrapT], anisotropy: tex.anisotropy } };
});
console.log(JSON.stringify(out, null, 1));
console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close(); server.kill(); process.exit(0);

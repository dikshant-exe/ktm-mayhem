// s92: identify (a) the night/dusk bottom-right pale blob (lamp-pool carry)
// and (b) the street_day_south blank beige slab mid-street.
// Screenshot each pose, locate the suspect pixels, raycast back through the
// exact NDC coords, dump material/instance/world position.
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
  window.__fogDefault = { near: g.scene.fog.near, far: g.scene.fog.far };
});
await page.evaluate(() => window.__pumpHidden(30));

const POSES = {
  night: { x: 44, z: -44, h: Math.PI, t: 21.5 },
  south: { x: -44, z: 46, h: 0, t: 10.5 },
};

for (const [name, P] of Object.entries(POSES)) {
  await page.evaluate(([P]) => {
    const g = window.__game;
    g.player.placeAt({ x: P.x, y: 0, z: P.z }, P.h);
    g.monsoon.timer = 99999; g.monsoon.rain = 0;
    window.__setPaused(false);
    window.__pumpHidden(600);
    g.dayNight.time = P.t / 24;
    window.__pumpHidden(8);
    window.__setPaused(true);
    window.__pump(2);
  }, [P]);

  const shot = `shots/s92_probe_${name}.png`;
  await page.screenshot({ path: shot, timeout: 45000 });

  // scan window per pose
  const win = name === 'night' ? { x0: 860, y0: 500, x1: 1279, y1: 719 } : { x0: 560, y0: 220, x1: 860, y1: 380 };
  const png = PNG.sync.read(readFileSync(shot));
  const pts = [];
  for (let y = win.y0; y < win.y1 && pts.length < 5; y += 4) {
    for (let x = win.x0; x < win.x1 && pts.length < 5; x += 4) {
      const i = (png.width * y + x) << 2;
      const l = (png.data[i] * 0.3 + png.data[i + 1] * 0.59 + png.data[i + 2] * 0.11);
      // background: sample 60px toward frame center
      const bx = name === 'night' ? Math.max(0, x - 80) : Math.min(1279, x + 60);
      const j = (png.width * y + bx) << 2;
      const lb = (png.data[j] * 0.3 + png.data[j + 1] * 0.59 + png.data[j + 2] * 0.11);
      if (l - lb > 25) { pts.push([x, y, l | 0, lb | 0]); x += 70; y += 14; break; }
    }
  }
  console.log(name.toUpperCase(), 'PALE PIXELS:', JSON.stringify(pts));

  const idents = await page.evaluate(([pixels, nm]) => {
    const g = window.__game;
    const ray = new g.THREE.Raycaster(); ray.far = 120;
    return pixels.map(([px, py]) => {
      const ndc = new g.THREE.Vector2(px / 1280 * 2 - 1, -(py / 720 * 2 - 1));
      ray.setFromCamera(ndc, g.camera);
      const all = ray.intersectObjects(g.scene.children, true).filter(x => x.object.isMesh || x.object.isPoints);
      if (!all.length) return { px, py, miss: true };
      const h = all[0];
      const m = h.object.material;
      return {
        px, py, d: +h.distance.toFixed(1),
        obj: h.object.type + (h.object.count ? ' inst#' + h.instanceId : ''),
        mat: m.type + (m.blending === 2 ? ' ADD' : ' norm') + ' op=' + (+m.opacity).toFixed(2) +
          ' col=' + (m.color ? m.color.getHexString() : '?') +
          (m.map ? ' map=' + (m.map.image ? m.map.image.width : 'null') : ''),
        p: { x: +h.point.x.toFixed(1), y: +h.point.y.toFixed(2), z: +h.point.z.toFixed(1) },
        hits: all.slice(0, 4).map(x => x.object.type + (x.object.count ? '#' + x.instanceId : '') + '@' + x.distance.toFixed(1)),
      };
    });
  }, [pts, name]).catch(e => { errors.push(name + ' ray: ' + e.message); return null; });
  console.log(name.toUpperCase(), 'IDENT:', JSON.stringify(idents));
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

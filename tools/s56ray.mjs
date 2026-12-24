// s56: raycast through the black rectangle at the junction wall base.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4353;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
const step = (n, dt = 0.05) => page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) window.__stepOnce(dt); }, [n, dt]);
await step(8, 0.05);

const hits = await page.evaluate(() => {
  const g = window.__game;
  const T = g.THREE;
  // camera as in s56_lumpB; black rect was near pixel (668, 487)
  g.camera.position.set(-157, 1.4, 21);
  g.camera.lookAt(-163, 1.0, 24);
  g.camera.fov = 55;
  g.camera.updateProjectionMatrix();
  g.camera.updateMatrixWorld(true);
  const rc = new T.Raycaster();
  const out = [];
  for (const [px, py] of [[668, 487], [640, 480], [660, 460]]) {
    const ndc = new T.Vector2((px / 1280) * 2 - 1, 1 - (py / 720) * 2);
    rc.setFromCamera(ndc, g.camera);
    const list = rc.intersectObjects(g.scene.children, true);
    const chain = [];
    for (const h of list.slice(0, 3)) {
      let o = h.object, names = [];
      for (let i = 0; i < 4 && o; i++) { names.push(o.name || o.type + '#' + o.id); o = o.parent; }
      const m = h.object.material;
      chain.push({
        dist: +h.distance.toFixed(1),
        pt: [h.point.x.toFixed(1), h.point.y.toFixed(1), h.point.z.toFixed(1)],
        names: names.join('<'),
        mat: m && (m.name || m.type),
        col: m && m.color ? [m.color.r, m.color.g, m.color.b].map(v => v.toFixed(2)).join(',') : '-',
      });
    }
    out.push({ px, py, chain });
  }
  return out;
});
console.log(JSON.stringify(hits, null, 1));
await browser.close();
server.kill();
process.exit(0);

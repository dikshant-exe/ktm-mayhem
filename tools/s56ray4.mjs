// s56: raycast the two black lumps in the frozen junction view.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4357;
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
const dump = await page.evaluate(() => {
  const g = window.__game;
  const T = g.THREE;
  g.camera.position.set(-160, 2.2, 24);
  g.camera.lookAt(-190, 1.2, 0);
  g.camera.fov = 60;
  g.camera.updateProjectionMatrix();
  g.camera.updateMatrixWorld(true);
  const rc = new T.Raycaster();
  const rows = [];
  for (const [px, py] of [[150, 570], [180, 540], [1130, 500], [1140, 520]]) {
    const ndc = new T.Vector2((px / 1280) * 2 - 1, 1 - (py / 720) * 2);
    rc.setFromCamera(ndc, g.camera);
    const list = rc.intersectObjects(g.scene.children, true);
    rows.push({ px, py, hits: list.slice(0, 2).map(h => {
      const m = h.object.material;
      return {
        d: +h.distance.toFixed(1),
        pt: [h.point.x.toFixed(1), h.point.y.toFixed(1), h.point.z.toFixed(1)],
        n: h.face ? [h.face.normal.x.toFixed(1), h.face.normal.y.toFixed(1), h.face.normal.z.toFixed(1)].join(',') : '-',
        uuid: h.object.uuid.slice(0, 8),
        mat: m ? { col: m.color && [m.color.r.toFixed(2), m.color.g.toFixed(2), m.color.b.toFixed(2)].join(','), map: m.map ? `${m.map.image && m.map.image.width}x${m.map.image && m.map.image.height}` : null, rough: m.roughness } : null,
      };
    }) });
  }
  return rows;
});
console.log(JSON.stringify(dump));
await browser.close();
server.kill();
process.exit(0);

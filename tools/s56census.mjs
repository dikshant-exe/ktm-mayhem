// s56: life census on the west edge road vs a central road + black-rect ID.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4362;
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
const movePlayer = (x, z) => page.evaluate(([x, z]) => {
  const g = window.__game;
  const f = g.focus();
  if (f && f.pos) { f.pos.x = x; f.pos.z = z; }
  if (g.player && g.player.pos) g.player.pos.set(x, 0, z);
  if (g.player && g.player.model) g.player.model.position.set(x, 0, z);
}, [x, z]);
async function census(x, z, label) {
  await movePlayer(x, z);
  await step(30, 0.05); // let peds/vehicles settle ~1.5s
  const c = await page.evaluate(([x, z]) => {
    const g = window.__game;
    const near = (p, R) => Math.hypot(p.x - x, p.z - z) < R;
    const pedVis = g.peds.peds.filter(p => near(p.pos, 60));
    return {
      pedsTotal: g.peds.peds.length,
      pedsNear60: pedVis.length,
      pedsVisible: pedVis.filter(p => p.model.visible).length,
      vehNear80: g.vehicles && g.vehicles.vehicles ? g.vehicles.vehicles.filter(v => near(v.pos, 80)).length : (g.vehicles && g.vehicles.list ? g.vehicles.list.filter(v => near(v.pos, 80)).length : -1),
      cowsNear60: g.cows && g.cows.cows ? g.cows.cows.filter(c2 => near(c2.pos, 60)).length : -1,
    };
  }, [x, z]);
  console.log(label, JSON.stringify(c));
}
await census(-184, 60, 'west-edge(−184,60):');
await census(0, 46, 'central(0,46):');
await census(-138, -138, 'south-tile(-138,-138):');
// black facade rect: rim_east shot had one at pixel (125,285) — raycast it
const binfo = await page.evaluate(() => {
  const g = window.__game;
  const T = g.THREE;
  g.camera.position.set(-230, 1.8, 46);
  g.camera.lookAt(-184, 1.4, 46);
  g.camera.fov = 58;
  g.camera.updateProjectionMatrix();
  g.camera.updateMatrixWorld(true);
  const rc = new T.Raycaster();
  rc.setFromCamera(new T.Vector2((125 / 1280) * 2 - 1, 1 - (285 / 720) * 2), g.camera);
  const hits = rc.intersectObjects(g.scene.children, true).slice(0, 3);
  return hits.map(h => {
    const m = h.object.material;
    return { d: +h.distance.toFixed(1), pt: h.point.toArray().map(v => +v.toFixed(1)), n: h.face ? h.face.normal.toArray().map(v => +v.toFixed(1)).join(',') : '-', col: m && m.color ? '#' + m.color.getHexString() : '-', map: m && m.map ? 'yes' : 'no', uuid: h.object.uuid.slice(0, 8) };
  });
});
console.log('black rect raycast:', JSON.stringify(binfo));
await browser.close();
server.kill();
process.exit(0);

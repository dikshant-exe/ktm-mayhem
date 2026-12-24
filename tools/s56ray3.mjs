// s56: full material dump (map names, emissive, maps) for the hit meshes +
// is the black rect a shadow? Render probe view twice: shadows on/off.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4355;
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
  g.camera.position.set(-157, 1.4, 21);
  g.camera.lookAt(-163, 1.0, 24);
  g.camera.fov = 55;
  g.camera.updateProjectionMatrix();
  g.camera.updateMatrixWorld(true);
  const rc = new T.Raycaster();
  const ndc = new T.Vector2((668 / 1280) * 2 - 1, 1 - (487 / 720) * 2);
  rc.setFromCamera(ndc, g.camera);
  const list = rc.intersectObjects(g.scene.children, true);
  return list.slice(0, 3).map(h => {
    const m = h.object.material;
    return {
      pt: [h.point.x.toFixed(1), h.point.y.toFixed(1), h.point.z.toFixed(1)],
      normal: h.face ? [h.face.normal.x, h.face.normal.y, h.face.normal.z].map(v => v.toFixed(2)).join(',') : '-',
      mat: m ? { type: m.type, name: m.name || '', col: m.color && [m.color.r, m.color.g, m.color.b].map(v => v.toFixed(2)).join(','), map: m.map ? (m.map.name || `${m.map.image && m.map.image.width}x${m.map.image && m.map.image.height}`) : null, emissive: m.emissive && [m.emissive.r, m.emissive.g, m.emissive.b].map(v => v.toFixed(2)).join(',') } : null,
      uuid: h.object.uuid.slice(0, 8),
    };
  });
});
console.log(JSON.stringify(dump, null, 1));
// render the same view with and without shadows
async function snap(name, withShadows) {
  await page.evaluate(([ws]) => {
    const g = window.__game;
    const prev = g.renderer.shadowMap.enabled;
    g.renderer.shadowMap.enabled = ws;
    g.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
    g.renderer.render(g.scene, g.camera);
    g.renderer.shadowMap.enabled = prev;
  }, [withShadows]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s56_${name}.png` });
  console.log('shot', name);
}
await snap('shadow_on', true);
await snap('shadow_off', false);
await browser.close();
server.kill();
process.exit(0);

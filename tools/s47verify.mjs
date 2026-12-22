// s47 verify: A/B the three fixes + identify the dawn_street centre column.
// 1. paddy plain + farmsteads: edge_north_out, dawn_mtn_day, apron_closeup
// 2. road glitter: golden street A/B
// 3. tree-key fix: pagoda_day (tree must be gone from the temple square)
// 4. sphere census along the dawn_street sightline (what is the column?)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4319;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q, start = true) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  if (start) {
    await page.evaluate(() => document.querySelector('#startBtn')?.click());
    await page.waitForTimeout(800);
  }
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });

async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s47v_${name}.png` });
  console.log('shot', name);
}

// paddy plain + farms + tree fix
await load('?time=0.5');
{
  await freeze();
  await snap('edge_north_out', [0, 1.7, 234], [0, 3, 330], 60);
  await snap('dawn_mtn_day', [0, 1.7, -228], [0, 100, -800], 60);
  await snap('apron_closeup', [0, 14, -300], [40, 130, -680], 55);
  await snap('pagoda_day', [-100, 1.7, -38], [-69, 8, -69], 58);
  await snap('aerial_edge', [300, 260, 300], [-40, 0, 200], 55);
  await thaw();
}
// dawn street + column census (same load so the layout matches the shot)
await load('?time=0.27');
{
  await freeze();
  await snap('dawn_street_ab', [0, 1.7, -8], [0, 2.0, -60], 62);
  const census = await page.evaluate(() => {
    const g = window.__game;
    const hits = [];
    // sample the sightline from eye (0,1.7,-8) toward (0,2,-60)
    const o = [0, 1.7, -8], d = [0, 0.3, -52];
    const L = Math.hypot(...d);
    g.scene.traverse(m => {
      if (!m.isMesh || !m.geometry) return;
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      const bs = m.geometry.boundingSphere;
      // world centre (matrix applied — handles instancing roughly at origin)
      const cx = m.position.x, cy = m.position.y, cz = m.position.z;
      // skip the ridge field / sky / ground planes
      const n = m.name || (m.material && m.material.name) || m.type;
      // find world-space min distance from segment to this mesh's sphere
      const scx = cx + bs.center.x * (m.scale.x || 1);
      const scy = cy + bs.center.y * (m.scale.y || 1);
      const scz = cz + bs.center.z * (m.scale.z || 1);
      const r = Math.max(bs.radius * Math.max(m.scale.x || 1, m.scale.y || 1, m.scale.z || 1), 0.01);
      for (let tt = 2; tt < 20; tt += 0.5) {
        const px = o[0] + d[0] / L * tt, py = o[1] + d[1] / L * tt, pz = o[2] + d[2] / L * tt;
        const dd = Math.hypot(px - scx, py - scy, pz - scz);
        if (dd < r) { hits.push({ name: n, x: scx.toFixed(1), y: scy.toFixed(1), z: scz.toFixed(1), r: r.toFixed(2), at: tt }); break; }
      }
    });
    return hits.slice(0, 25);
  });
  console.log('CENSUS:', JSON.stringify(census, null, 1));
  await thaw();
}
// golden glitter A/B
await load('?time=0.72');
{
  await freeze();
  await snap('golden_market_ab', [-138, 1.7, 46], [-184, 2.0, 46], 62);
  await snap('golden_east_west_ab', [228, 1.7, 0], [100, 3, 0], 62);
  await thaw();
}
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();

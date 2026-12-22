// s44 re-shoots: probe-camera shots for the vantages the placeAt sweep missed
// (wall-to-wall trap / rooftop), plus the city->apron seam beyond the new edge.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4295;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message.slice(0, 200)));

async function load(q) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
}
async function snap(name, from, to, fov = 55) {
  // s43 lesson: freeze the live RAF loop or the screenshot never stabilizes
  await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    // probe: culling suspect — instanced scrub culls against origin bounds?
    g.scene.traverse(o => { if (o.isInstancedMesh && o.geometry.type === 'IcosahedronGeometry') { o.frustumCulled = false; window.__scrubFound = true; } });
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

// temple anchor: same relative vantage as the s42 verified pagoda_front
await load('?time=0.5');
await snap('s44_temple_front', [-69, 2.0, -52], [-69, 4.5, -69], 60);
// outermost corner intersection (roads +/-230): stand inside, look at the corner
await snap('s44_ring_corner_street', [222, 2.4, 222], [230, 3.5, 230], 60);
// city edge road looking OUT across the apron (annulus fade + scrub + mountains)
await snap('s44_edge_out', [232, 2.5, 100], [300, 8, 100], 62);
await snap('s44_edge_out_far', [220, 26, 60], [420, 10, 120], 55);
// and looking back IN from just outside: the outer blocks should read as a city wall
await snap('s44_edge_in', [252, 3, 100], [200, 6, 100], 62);
await browser.close();
server.kill();
process.exit(0);

// Per-frame draw call / tri census, split main vs shadow vs GTAO, phone & desktop.
import { chromium, devices as playwrightDevices } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();

const iPhone = playwrightDevices['iPhone 13'];
async function census(coarse) {
  const page = await browser.newPage(coarse ? { ...iPhone } : { viewport: { width: 1280, height: 720 } });
  await page.goto('http://localhost:4173/', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn').click());
  await page.waitForTimeout(8000);
  return page.evaluate(() => new Promise(res => {
    const g = window.__game;
    const r = g.renderer;
    r.info.autoReset = false;
    // one clean frame, reset right before
    function frame() {
      r.info.reset();
      g.post.composer.render();
      const scene = g.scene;
      let meshes = 0, skinned = 0, mats = 0, instanced = 0;
      scene.traverse(o => {
        if (!o.isMesh && !o.isSkinnedMesh && !o.isPoints && !o.isLine && !o.isLineSegments) return;
        meshes++;
        if (o.isSkinnedMesh) skinned++;
        if (o.isInstancedMesh) instanced++;
        mats += Array.isArray(o.material) ? o.material.length : 1;
      });
      res({
        calls: r.info.render.calls, tris: r.info.render.triangles,
        meshes, skinned, instanced, mats,
        coarse: matchMedia('(pointer: coarse)').matches,
      });
    }
    requestAnimationFrame(frame);
  })).then(x => { page.close(); return x; });
}

console.log('desktop:', JSON.stringify(await census(false)));
console.log('phone  :', JSON.stringify(await census(true)));
// s45: the phone page's context sometimes dies before close() — the census
// numbers are already printed, so a dead cleanup must not fail the gate.
try { await browser.close(); } catch (e) { console.log('(browser close:', e.message.slice(0, 60) + ')'); }
server.kill();
process.exit(0);

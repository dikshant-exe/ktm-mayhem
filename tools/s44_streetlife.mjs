// s44 outer-street life shots v2: teleport the PLAYER to the street first
// (ped visibility + AI traffic recycle are player-anchored), let the loop
// settle, then freeze and shoot.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4316;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

async function visit(name, px, pz, from, to, fov = 62) {
  await page.evaluate(([px, pz]) => {
    const g = window.__game;
    g.player.pos.set(px, 0, pz);
  }, [px, pz]);
  await page.waitForTimeout(1600); // loop: visibility + AI recycle + ped walk
  await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s44_${name}.png` });
  const census = await page.evaluate(([px, pz]) => {
    const g = window.__game;
    let vis = 0;
    for (const p of g.peds.peds) if (p.model.visible && p.pos && Math.hypot(p.pos.x - px, p.pos.z - pz) < 100) vis++;
    return vis;
  }, [px, pz]);
  console.log('shot', name, 'visible peds near player:', census);
  await page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });
}

await visit('outer_north_road', -92, -150, [-92, 1.7, -180], [-92, 1.7, -80]);
await visit('outer_east_road', 180, 92, [180, 1.7, 92], [80, 1.7, 92]);
await visit('outer_west_road', -180, 138, [-230, 1.7, 138], [-120, 1.7, 138]);
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();

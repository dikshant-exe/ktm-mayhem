// s24 roadblock visual judge: spawn one deterministically, frozen-frame shots.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4234', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
for (const t of ['0.5', '0.08']) {
  await page.goto(`http://localhost:4234/?time=${t}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
  const rb = await page.evaluate(() => {
    const g = window.__game;
    g.player.placeAt({ x: 0, y: 0, z: 23 }, 0);
    window.__giveCar();
    const v = g.state.vehicle;
    if (!v) return { err: 'no vehicle' };
    v.vel.set(0, 0, 12);
    g.police._spawnRoadblock(v.pos, v);
    const r = g.police.roadblock;
    return r ? { cx: +r.cx.toFixed(1), cz: +r.cz.toFixed(1), vertical: r.vertical } : { err: 'no roadblock' };
  });
  console.log(t, JSON.stringify(rb));
  if (!rb.cx && !rb.cz) continue;
  const dir = rb.vertical ? [0, 0, -26] : [-26, 0, 0];
  const off = rb.vertical ? [rb.cx, 1.8, rb.cz] : [rb.cx, 1.8, rb.cz];
  await page.evaluate(([rb, dir]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(rb.cx + dir[0], 1.8, rb.cz + dir[2]);
    cam.lookAt(rb.cx, 1.0, rb.cz);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [rb, dir]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s24rb_${t}.png` });
  console.log('shot', t);
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

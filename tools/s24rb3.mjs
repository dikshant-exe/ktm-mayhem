// roadblock re-shoot: settle UNFROZEN (rigs need mixer ticks), then freeze.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4239', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4239/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(700);
const rb = await page.evaluate(() => {
  const g = window.__game;
  g.player.placeAt({ x: -92, y: 0, z: -23 }, 0);
  window.__giveCar();
  const v = g.state.vehicle;
  for (const o of g.vehicles.vehicles) {
    if (o !== v && Math.hypot(o.pos.x + 92, o.pos.z + 5) < 45) { o.pos.x -= 60; o.pos.z -= 60; }
  }
  v.vel.set(0, 0, 12);
  g.police._spawnRoadblock(v.pos, v);
  const r = g.police.roadblock;
  return r ? { cx: +r.cx.toFixed(1), cz: +r.cz.toFixed(1), vertical: r.vertical } : null;
});
console.log(JSON.stringify(rb));
await page.waitForTimeout(2500); // rigs animate, explosion-free settle
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
if (rb) {
  for (const [name, pos] of [
    ['close', rb.vertical ? [rb.cx, 1.7, rb.cz - 9] : [rb.cx - 9, 1.7, rb.cz]],
    ['approach', rb.vertical ? [rb.cx, 1.7, rb.cz - 24] : [rb.cx - 24, 1.7, rb.cz]],
  ]) {
    await page.evaluate(([rb, pos]) => {
      const g = window.__game;
      const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
      cam.position.set(...pos);
      cam.lookAt(rb.cx, 0.9, rb.cz);
      cam.updateMatrixWorld(true);
      g.renderer.render(g.scene, cam);
    }, [rb, pos]);
    await page.waitForTimeout(120);
    await page.screenshot({ path: `shots/s24rb3_${name}.png` });
    console.log('shot', name);
  }
}
await browser.close(); server.kill(); process.exit(0);

// s46 probe: identify the white specks outside the aerial fog disc.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4315;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
async function snap(name, tweak) {
  await page.evaluate(([tweak]) => {
    const g = window.__game;
    if (tweak === 'nostars') { let d = g.scene; d.traverse(o => { if (o.isPoints) o.visible = false; }); }
    if (tweak === 'noridge') { const r = g.scene.getObjectByName('ridgeField'); if (r) r.visible = false; }
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.3, 4000);
    cam.position.set(0, 430, 0);
    cam.lookAt(0, 0, -80);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [tweak]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s46probe_${name}.png` });
  console.log('shot', name);
}
await snap('baseline', '');
await snap('nostars', 'nostars');
await snap('noridge', 'noridge');
await browser.close();
server.kill();

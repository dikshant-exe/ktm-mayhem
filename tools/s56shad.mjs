// s56: frozen A/B of the s55 junction view, shadows on vs off.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4356;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const step = (n, dt = 0.05) => page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) window.__stepOnce(dt); }, [n, dt]);
await step(8, 0.05);
await freeze();
async function snap(name, withShadows) {
  await page.evaluate(([ws]) => {
    const g = window.__game;
    g.renderer.shadowMap.enabled = ws;
    g.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
    g.camera.position.set(-160, 2.2, 24);
    g.camera.lookAt(-190, 1.2, 0);
    g.camera.fov = 60;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    g.renderer.render(g.scene, g.camera);
  }, [withShadows]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s56_j_${name}.png` });
  console.log('shot', name);
}
await snap('sh_on', true);
await snap('sh_off', false);
await browser.close();
server.kill();
process.exit(0);

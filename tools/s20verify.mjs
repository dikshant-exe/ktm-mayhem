// s20 ridge A/B verify: the exact street poses that exposed the s19
// regularity, plus a north-edge day + dusk pair.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4347;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function snap(name, from, to) {
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 6000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

async function goto(q = '') {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(700);
  await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
  await page.waitForTimeout(300);
}

await goto();
await snap('s20v_glance1', [0, 2.4, -170], [420, 30, -560]);   // s20_mount_glance1 pose
await snap('s20v_canyon', [0, 1.7, 63], [0, 1, 85]);           // rb_headon pose (north view)
await snap('s20v_cop', [-40, 2.0, 25], [-60, 1.2, 40]);        // cop_34-like street+ridge
await goto('?time=0.72');
await snap('s20v_dusk_glance', [0, 2.4, -170], [420, 30, -560]);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

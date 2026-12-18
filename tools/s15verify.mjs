// s15 verification: frozen-frame cameras pinned on the stupa and the race
// banner (the chase-cam takes ~8s to settle after a teleport in headless, so
// frozen-frame custom cameras give exact framing).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);

async function frozenShot(name, camPos, lookAt, fov = 55) {
  await page.evaluate(([p, l, f]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(f, 16 / 9, 0.5, 4000);
    cam.position.set(p[0], p[1], p[2]);
    cam.lookAt(l[0], l[1], l[2]);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [camPos, lookAt, fov]);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

// Stupa full silhouette from plaza distance (south edge, eye height)
await frozenShot('s15v_stupa_south', [23, 1.7, 40], [23, 5.5, 23]);
// Dome profile from the west, tighter — judging the egg-read
await frozenShot('s15v_dome_west', [14, 3.4, 26], [23, 4.5, 23]);
// Banner head-on from the approach (gate at 0,3,-30, posts ±3)
await frozenShot('s15v_banner_front', [0, 2.6, -20], [0, 2.9, -30]);
// Banner three-quarter from behind-left (mirrored back cloth check)
await frozenShot('s15v_banner_back', [-4, 2.6, -36], [0, 2.9, -30]);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

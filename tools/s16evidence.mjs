// s16 evidence batch — carried-forward items + rarely-judged scenes.
// Frozen-frame custom camera for exact framing (chase-cam settle trap).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(url) {
  await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(600);
  await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
  await page.waitForTimeout(300);
}
async function frozen(name, pos, look, waitMs = 150) {
  await page.evaluate(([pos, look]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.5, 4000);
    cam.position.set(pos[0], pos[1], pos[2]);
    cam.lookAt(look[0], look[1], look[2]);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [pos, look]);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

// Day scene: signboard distance read + dome close + aerial re-check
await load('/');
// 1+2: down a Thamel street — signboards at ~35m and ~90m
await frozen('s16_signs_35', [3, 1.7, -20], [3, 4.5, -60]);
await frozen('s16_signs_90', [3, 1.7, -20], [3, 5, -120]);
// 3: dome weathering up close (west side, dome centre ~ (23,3,23))
await frozen('s16_dome_close', [15.5, 2.2, 23], [23, 3.4, 23]);
// 4: stupa 3/4 from plaza distance
await frozen('s16_stupa_34', [30, 1.8, 34], [23, 3.5, 23]);
// 5: aerial 260m — the aerial-only dark ridge bands from s13
await frozen('s16_aerial', [23, 260, 23], [23, 0, 60]);
// 6+7: mountain headings 5 and 6 at noon (the "grey felt" item)
await frozen('s16_mount_5', [23, 9, 44], [23 + Math.sin(5 / 8 * Math.PI * 2) * 300, 16, 44 + Math.cos(5 / 8 * Math.PI * 2) * 300]);
await frozen('s16_mount_6', [23, 9, 44], [23 + Math.sin(6 / 8 * Math.PI * 2) * 300, 16, 44 + Math.cos(6 / 8 * Math.PI * 2) * 300]);
// 8: kerbside parked row + shopfront bays head-on, street level
await frozen('s16_shops_headon', [0, 1.7, -46 + 23], [30, 3, -46 + 23]);

// Night scene: lamp-lit street + neon
await load('/?time=0.93');
await frozen('s16_night_street', [3, 1.7, -20], [3, 4, -80]);
await frozen('s16_night_signs', [3, 1.7, -20], [3, 4.5, -60]);

// Dusk scene (alpenglow check after the s15b lift — must not have regressed)
await load('/?time=0.72');
await frozen('s16_dusk_mount', [23, 9, 44], [23 + Math.sin(0.125 * Math.PI * 2) * 300, 16, 44 + Math.cos(0.125 * Math.PI * 2) * 300]);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

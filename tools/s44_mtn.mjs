// s44 mountain rig: fixed viewpoints, day, for harsh judgment + A/B.
// Usage: node tools/s44_mtn.mjs <tag>
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const TAG = process.argv[2] || 'base';
const PORT = 4312;
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
// Freeze the live loop — otherwise the chase camera overwrites each manual
// render between the render call and the screenshot (s44 v1 bug: every
// shot came back as the spawn view).
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });

async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/mtn_${TAG}_${name}.png` });
  console.log('shot', name);
}

// 1. The damning close-up from the fresh-eyes pass (direct A/B anchor).
await snap('closeup', [0, 60, -350], [0, 120, -900], 50);
// 2. Street level, eye 1.7m, four headings over the rooftops.
await snap('north', [0, 1.7, 200], [0, 55, 900], 55);
await snap('east', [200, 1.7, 0], [900, 60, 0], 55);
await snap('south', [0, 1.7, -200], [0, 55, -900], 55);
await snap('west', [-200, 1.7, 0], [-900, 60, 0], 55);
// 3. Over-the-street view: buildings + range (the player's actual framing).
await snap('overstreet', [0, 1.7, -8], [0, 60, -300], 62);
// 4. Aerial ring overview.
await snap('aerial', [-350, 130, -200], [0, 60, 0], 55);
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();

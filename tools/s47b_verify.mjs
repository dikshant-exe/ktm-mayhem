// s47b verification of the four fresh-eyes defects: aerial ocean/disc edge,
// polar farmland arcs + confetti palette, black scrub chips, smooth apron.
// Same rig rules as s46 (game camera + stepped __applyFog), but the fog
// lerps are stepped 8x so the height-dust term fully converges (2x left it
// at ~70%).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4313;
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });

async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    for (let i = 0; i < 8; i++) window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s47b_${name}.png` });
  console.log('shot', name);
}

await load('?time=0.5');
{
  await freeze();
  // AERIAL: the ocean/disc-edge verdict
  await snap('aerial_high', [0, 430, 0], [0, 0, -80], 55);
  await snap('aerial_edge_ne', [300, 260, 300], [-40, 0, -40], 55);
  // eye-level from the city edge, all four headings (farmland + scrub)
  await snap('mtn_north_eye', [0, 1.7, -225], [0, 90, -800], 60);
  await snap('mtn_south_eye', [0, 1.7, 225], [0, 90, 800], 60);
  await snap('mtn_east_eye', [225, 1.7, 0], [800, 90, 0], 60);
  await snap('mtn_west_eye', [-225, 1.7, 0], [-800, 90, 0], 60);
  // the smooth-apron verdict
  await snap('mtn_closeup_n', [0, 40, -330], [60, 160, -780], 55);
  // scrub field from range
  await snap('scrub_range', [230, 12, 60], [420, 20, 140], 55);
  await thaw();
}
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();

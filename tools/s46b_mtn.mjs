// s46b: A/B rig for the s46 mountain-shading pass (detail normals, strata,
// couloir gate, peak asymmetry, taller foothills) + fog-by-height aerial.
// Aims reuse the s46 fresh-eyes street-verified coordinates (roads at
// multiples of SPACING=46 — the wall-to-wall trap).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const TAG = process.argv[2] || 'v1';
const PORT = 4312;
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
  await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
}
async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    // Use the GAME camera (not a throwaway one): fog far + ridge uHazeBase
    // are computed from its position, so a custom camera silently skipped
    // every height-dependent fix (the v1 aerial bug). Step fog explicitly —
    // the live tick is frozen.
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s46b_${TAG}_${name}.png` });
  console.log('shot', name);
}

await load('?time=0.5');
await snap('north', [0, 1.7, -225], [0, 90, -800], 60);
await snap('east', [225, 1.7, 0], [800, 90, 0], 60);
await snap('south', [0, 1.7, 225], [0, 90, 800], 60);
await snap('west', [-225, 1.7, 0], [-800, 90, 0], 60);
await snap('closeup', [0, 40, -330], [60, 160, -780], 55);
await snap('south_band', [0, 26, 200], [0, 60, 700], 62);
await snap('aerial', [0, 430, 0], [0, 0, -80], 55);
await snap('scrub', [230, 12, 60], [420, 20, 140], 55);

await load('?time=0.72');
await snap('golden_west', [-225, 1.7, 0], [-800, 90, 0], 60);

console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();

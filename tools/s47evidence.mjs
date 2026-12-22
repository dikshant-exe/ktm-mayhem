// s47: fresh-eyes batch. Targets:
// 1. s46 carried-forward: smooth valley apron closeup, aerial right-limb disc
//    seam, torana macro, golden-hour anti-sun heading.
// 2. NEVER judged: the city-edge transition at the s44 11x11 growth (roads
//    now reach +-230; earlier sessions only ever shot the old 9x9 edge).
// 3. Regression: dawn (0.27) after the s45/s46 mountain + shader changes,
//    monsoon day street (?rain=1) after s31/s33 changes.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4317;
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q, start = true) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  if (start) {
    await page.evaluate(() => document.querySelector('#startBtn')?.click());
    await page.waitForTimeout(800);
  }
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
    window.__applyFog(0.5);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s47_${name}.png` });
  console.log('shot', name);
}

// ---------- s46 carried: mountain valley apron + limb seam ----------
await load('?time=0.5');
{
  await freeze();
  // valley-floor foreground apron (s46: detGate keyed on steep leaves the
  // low-steep floor smooth) — closeup from just outside the plain
  await snap('apron_closeup', [0, 14, -300], [40, 130, -680], 55);
  // the right-limb disc seam: aerial looking at the limb, not centre
  await snap('aerial_limb', [0, 430, 0], [260, 0, 260], 55);
  await snap('aerial_edge_se', [300, 260, 300], [-40, 0, 200], 55);
  await thaw();
}
// ---------- NEVER judged: the 11x11 city edge ----------
await load('?time=0.5');
{
  await freeze();
  // north transition street: stand on the outermost road (z=230) looking in
  await snap('edge_north_in', [0, 1.7, 228], [0, 2.0, 160], 62);
  // and looking out onto the plain
  await snap('edge_north_out', [0, 1.7, 234], [0, 3, 330], 60);
  // east edge block corner: outermost road x=230 at the far corner
  await snap('edge_east_street', [228, 1.7, -138], [120, 2.0, -138], 62);
  // corner generic block (4,4)-ish: between roads 184 and 230
  await snap('edge_corner_block', [207, 1.7, -138], [207, 6, -190], 62);
  await thaw();
}
// ---------- dawn regression ----------
await load('?time=0.27');
{
  await freeze();
  await snap('dawn_street', [0, 1.7, -8], [0, 2.0, -60], 62);
  await snap('dawn_plaza', [23, 1.7, 52], [23, 6, 23], 58);
  await snap('dawn_mtn_north', [0, 1.7, -228], [0, 100, -800], 60);
  await thaw();
}
// ---------- golden-hour anti-sun (s46 carried) ----------
await load('?time=0.72');
{
  await freeze();
  // two opposite headings from the west street edge: sun-side and anti-sun
  await snap('golden_west_east', [-228, 1.7, 0], [-100, 3, 0], 62);
  await snap('golden_east_west', [228, 1.7, 0], [100, 3, 0], 62);
  await snap('golden_market', [-138, 1.7, 46], [-184, 2.0, 46], 62);
  await thaw();
}
// ---------- monsoon day + night regression ----------
await load('?time=0.5&rain=1');
{
  await freeze();
  await snap('rain_day_street', [0, 1.7, -8], [0, 2.0, -60], 62);
  await thaw();
}
await load('?time=0.93&rain=1');
{
  await freeze();
  await snap('rain_night_street', [0, 1.7, -8], [0, 2.0, -60], 62);
  await thaw();
}
// ---------- torana macro (s43 carried) ----------
await load('?time=0.5');
{
  await freeze();
  await snap('torana_macro', [-52, 4.5, -55], [-69, 9, -69], 45);
  // pagoda day 3/4 (s42 rebuild, last judged night)
  await snap('pagoda_day', [-100, 1.7, -38], [-69, 8, -69], 58);
  await thaw();
}
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();

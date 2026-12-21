// s40 fresh-eyes sweep. Targets:
//   A. carried-forward macros: taxi topper END FACE (lettering squish at
//      oblique angles), ambulance window band boldness, moon macro shape.
//   B. fresh world survey with NEW angles the previous sessions never shot:
//      dusk golden-hour street, dawn haze, foot-level crowd crossing,
//      cow + rider close, temple square evening, low sun mountains vista,
//      market stall night, rain? (skip), minimap/UI frame.
// Judge the build as a player sees it; harsh verdicts only.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4292;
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
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; });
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
  await page.screenshot({ path: `shots/s40_${name}.png` });
  console.log('shot', name);
}

// ---------- A. carry-forward macros ----------
await load('?time=0.5');
{
  await freeze();
  // find a live taxi in the fleet and teleport it to x=0 plaza road
  const ok = await page.evaluate(() => {
    const g = window.__game;
    const t = g.vehicles.vehicles.find(v => v.mesh.userData.carName === 'taxi' && !v.wrecked);
    if (!t) return false;
    t.pos.set(0, 0, 6); t.mesh.position.copy(t.pos); t.mesh.rotation.set(0, 0.5, 0);
    for (const v of g.vehicles.vehicles) {
      if (v === t || v.kind === 'scooter') continue;
      if (Math.abs(v.pos.x) < 45 && Math.abs(v.pos.z) < 90) { v.pos.set(130, 0, v.pos.z); v.mesh.position.copy(v.pos); }
    }
    return true;
  });
  console.log('taxi placed', ok);
  // end face: from front-high oblique, the near-square sign ends
  await snap('taxi_endface_oblique', [3.2, 3.1, 9.4], [0, 2.6, 6], 40);
  await snap('taxi_endface_low', [-2.4, 2.9, 9.0], [0, 2.55, 6], 40);
  await thaw();
}
// moon macro: night, moon rides opposite the sun vector
await load('?time=0.95');
{
  await freeze();
  const mpos = await page.evaluate(() => {
    const g = window.__game;
    // sky dome shader computes the moon; find a moon-ish disc in scene
    const picks = [];
    g.scene.traverse(o => { if (o.userData && (o.userData.moon || /moon/i.test(o.name || ''))) picks.push(o.name || 'unnamed'); });
    return picks;
  });
  console.log('moon nodes', JSON.stringify(mpos));
  await snap('moon_macro', [40, 200, 320], [-260, 380, -700], 46);
  await thaw();
}

// ---------- B. fresh world survey ----------
await load('?time=0.62'); // golden hour
{
  await freeze();
  await snap('dusk_street', [2.4, 5.5, 42], [0, 3, -55], 60);
  await snap('dusk_plaza', [-30, 8, 30], [0, 5, 0], 56);
  await snap('dusk_mountains', [-6, 4.5, 60], [-30, 90, -380], 58);
  await thaw();
}
await load('?time=0.22'); // dawn haze
{
  await freeze();
  await snap('dawn_canyon', [2.2, 6.0, 40], [0, 2.5, -60], 62);
  await snap('dawn_aerial', [70, 85, 70], [0, 0, 0], 55);
  await thaw();
}
await load('?time=0.5'); // midday
{
  await freeze();
  await snap('crowd_cross', [1.8, 1.7, 8], [-6, 1.3, 18], 52);
  await snap('market_day', [4.5, 1.7, 10], [8, 1.1, 12], 50);
  await snap('temple_square', [16, 3.5, 16], [0, 6, 0], 50);
  await thaw();
}
await load('?time=0.92'); // night
{
  await freeze();
  await snap('night_market', [4.0, 2.0, 8], [9, 1.2, 14], 52);
  await snap('night_street_far', [2.0, 7.5, 60], [0, 3, -70], 58);
  await thaw();
}

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

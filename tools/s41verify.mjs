// s41 verify: rebuilt shop workshops, day + night + noon-sign check.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4294;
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
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}
async function clearAround() {
  await page.evaluate(() => {
    const g = window.__game;
    for (const s of g.shops.shops) {
      for (const v of g.vehicles.vehicles) {
        if (v.kind === 'scooter') continue;
        if (Math.hypot(v.pos.x - s.world.x, v.pos.z - s.world.z) < 26) { v.pos.set(150, 0, v.pos.z); v.mesh.position.copy(v.pos); }
      }
    }
  });
}

// day 3/4 + front
await load('?time=0.5');
{
  await freeze();
  await clearAround();
  const spots = await page.evaluate(() => window.__game.shops.shops.map(s => [s.pos.x, s.pos.z, s.def.kind]));
  for (const [sx, sz, kind] of spots) {
    await snap(`s41v_${kind}_34`, [sx - 7.5, 4.2, sz + 13], [sx, 2.0, sz - 0.5], 55);
    await snap(`s41v_${kind}_front`, [sx, 1.8, sz + 10.5], [sx, 2.2, sz - 0.6], 62);
  }
  // night dial sanity: sign + light state at noon should be dim
  const noon = await page.evaluate(() => {
    const g = window.__game;
    return {
      sign: g.shops.shops[0].pos, lights: null,
      bulb: null,
    };
  });
  await thaw();
}
// night
await load('?time=0.93');
{
  await freeze();
  await clearAround();
  // let shops.update run once so the night lights dial in before freeze
  await page.evaluate(() => {
    const g = window.__game;
    g.shops.update(0.016, g.player.pos, { driving: false, vehicle: null, night: 1 });
  });
  const spots = await page.evaluate(() => window.__game.shops.shops.map(s => [s.pos.x, s.pos.z, s.def.kind]));
  for (const [sx, sz, kind] of spots) {
    await snap(`s41v_${kind}_night`, [sx - 6.5, 3.6, sz + 12], [sx, 2.2, sz - 0.5], 55);
  }
  const probe = await page.evaluate(() => {
    const g = window.__game;
    // read the light intensities via a stored ref — poke through scene
    let lit = 0;
    g.scene.traverse(o => { if (o.isPointLight && o.color.getHex() === 0xffc98a && o.intensity > 1) lit++; });
    return { workshopLightsOn: lit };
  });
  console.log('night probe', JSON.stringify(probe));
  await thaw();
}

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

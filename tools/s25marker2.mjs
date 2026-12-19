// s25 marker verify b: park the goal marker at a clean intersection, then
// judge day eye-level at 18m, 60m down the street, and night.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4221', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q) {
  await page.goto(`http://localhost:4221/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
}
async function snap(name, from, to) {
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s25_${name}.png` });
  console.log('shot', name);
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; });

await load('?time=0.5');
{
  const ix = await page.evaluate(() => {
    const g = window.__game;
    g.story.idx = 0;
    g.story.state = 'active';
    g.story._startObjective();
    // intersection of two road lines near centre
    return { x: -52.5, z: -20 }; // footpath edge (road line -46 minus 6.5) — the burial case
  });
  console.log('intersection', JSON.stringify(ix));
  await page.evaluate(([x, z]) => { window.__game.story.markerGoal.position.set(x, 0, z); }, [ix.x, ix.z]);
  await page.waitForTimeout(400);
  await freeze();
  await snap('marker_eye18', [ix.x, 1.7, ix.z - 18], [ix.x, 1.1, ix.z]);
  await snap('marker_far60', [ix.x, 1.7, ix.z - 60], [ix.x, 1.2, ix.z]);
  await snap('marker_glance', [ix.x + 24, 1.7, ix.z - 30], [ix.x, 1.0, ix.z]);
  await thaw();
}

// night check: beam + emissive + disc under lamps
await load('?time=0.05');
{
  const ix = await page.evaluate(() => {
    const g = window.__game;
    g.story.idx = 0;
    g.story.state = 'active';
    g.story._startObjective();
    g.story.markerGoal.position.set(-52.5, 0, -20);
    g.story.nightFactor = 1;
    return { x: -46, z: -20 };
  });
  await page.waitForTimeout(400);
  await freeze();
  await snap('marker_night', [ix.x, 1.7, ix.z - 18], [ix.x, 1.1, ix.z]);
  await thaw();
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

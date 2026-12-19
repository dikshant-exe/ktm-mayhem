// s25 probe d: is the daylight mission marker visible at all? bird's-eye +
// level shots; identify the grey box w/ red roof near the deliver goal.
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
await page.evaluate(() => {
  const g = window.__game;
  g.story.idx = 0;
  g.story.state = 'active';
  g.story._startObjective();
});
await page.waitForTimeout(1500);
{
  const mk = await page.evaluate(() => {
    const g = window.__game;
    const p = g.story.markerGoal.position;
    const ring = g.story.markerGoal.userData.ring;
    const beam = g.story.markerGoal.userData.beam;
    const icon = g.story.markerGoal.userData.icon;
    return {
      x: p.x, z: p.z,
      ringVis: ring ? ring.visible : null,
      beamVis: beam ? beam.visible : null,
      beamOpacity: beam ? beam.material.opacity : null,
      beamColor: beam ? '#' + beam.material.color.getHexString() : null,
      ringColor: ring ? '#' + ring.material.color.getHexString() : null,
      iconInt: icon ? icon.material.emissiveIntensity : null,
      iconScale: icon ? icon.scale.toArray() : null,
      grpPos: g.story.markerGoal.position.toArray(),
      grpVis: g.story.markerGoal.visible,
    };
  });
  console.log('marker state', JSON.stringify(mk));
  await freeze();
  // from above: nothing can occlude
  await snap('marker_bird', [mk.x + 6, 22, mk.z + 10], [mk.x, 0.5, mk.z]);
  // eye level along road
  await snap('marker_eye', [mk.x, 1.7, mk.z - 14], [mk.x, 1.2, mk.z]);
  // identify grey box: scan obstacles near the marker
  const near = await page.evaluate(([x, z]) => {
    const g = window.__game;
    const obs = (g.city && g.city.obstacles) || [];
    return obs
      .map(o => ({ x: o.min ? (o.min.x + o.max.x) / 2 : o.x, z: o.min ? (o.min.z + o.max.z) / 2 : o.z, min: o.min ? [o.min.x, o.min.z] : null, max: o.max ? [o.max.x, o.max.z] : null }))
      .filter(o => Math.hypot(o.x - x, o.z - z) < 20)
      .slice(0, 12);
  }, [mk.x, mk.z]);
  console.log('near obstacles', JSON.stringify(near));
  await thaw();
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

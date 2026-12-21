// s40 sign-dedup verification: street-level shots around the Thamel junctions
// + a programmatic census of visible sign names near the plaza.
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
  await page.screenshot({ path: `shots/s40s_${name}.png` });
  console.log('shot', name);
}

await load('?time=0.5');
await freeze();
// census: names on sign planes within 60m of the plaza, grouped by quad centre
const census = await page.evaluate(() => {
  const g = window.__game;
  const names = [];
  const mats = g.scene.traverse;
  // sign materials carry userData.base + map canvas; find meshes whose material map is a sign canvas
  const out = {};
  g.scene.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.material || Array.isArray(o.material)) return;
    const m = o.material;
    if (!m.map || !m.map.image || !m.map.image.getContext) return;
    const px = o.geometry.attributes.position;
    if (!px || px.count !== 4) return; // sign planes are quads
    o.updateMatrixWorld(true);
    const wp = o.getWorldPosition(new g.THREE.Vector3());
    if (Math.abs(wp.x) > 70 || Math.abs(wp.z) > 70) return;
    // read the name back from the canvas is unreliable post-merge; just cluster positions
    const k = `${Math.round(wp.x / 10)},${Math.round(wp.z / 10)}`;
    (out[k] = out[k] || 0) + 1;
    // canvas text via 2d readback
    const ctx = m.map.image.getContext('2d');
    names.push({ x: Math.round(wp.x), z: Math.round(wp.z) });
  });
  return { count: names.length };
});
console.log('sign quads near plaza:', JSON.stringify(census));
await snap('junction_east', [10, 2.2, 24], [22, 2.4, 2], 62);
await snap('junction_north', [24, 2.2, -10], [2, 2.4, -22], 62);
await snap('street_west', [-24, 2.0, 8], [-4, 2.2, 16], 58);
await snap('thamel_row', [6, 2.4, -30], [18, 2.2, -10], 58);
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

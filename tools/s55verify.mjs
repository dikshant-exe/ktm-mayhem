// s55 verify: night ped cloth lift + facade weathering A/B.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4349;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);

const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { if (window.__raf) window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });
const step = (n, dt = 0.05) => page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) window.__stepOnce(dt); }, [n, dt]);
async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s55v_${name}.png` });
  console.log('shot', name);
}
async function setTime(t) {
  await thaw();
  await page.evaluate(([t]) => { window.__game.dayNight.time = t; }, [t]);
  await step(8, 0.05);
  await freeze();
}
async function movePlayer(x, z) {
  await page.evaluate(([x, z]) => {
    const g = window.__game;
    const f = g.focus();
    if (f && f.pos) { f.pos.x = x; f.pos.z = z; }
    if (g.player && g.player.pos) { g.player.pos.set(x, 0, z); }
    if (g.player && g.player.model) g.player.model.position.set(x, 0, z);
  }, [x, z]);
}
async function pedClose(name, x, z) {
  await movePlayer(x, z);
  const info = await page.evaluate(() => {
    const g = window.__game;
    const f = g.focus();
    let best = null, bd = 1e9;
    for (const p of g.peds.peds) {
      if (!p.model.visible) continue;
      const d = Math.hypot(p.pos.x - f.pos.x, p.pos.z - f.pos.z);
      if (d < bd) { bd = d; best = p; }
    }
    return best ? { pos: [best.pos.x, best.pos.z] } : null;
  });
  if (!info) { console.log('no ped near', name); return; }
  const [px, pz] = info.pos;
  await snap(name, [px - 4.4, 1.6, pz + 2.6], [px, 1.0, pz], 48);
}

// --- NIGHT: ped close + wide street ---
await setTime(0.97);
await pedClose('night_ped', 0, 46);
await snap('night_street', [-4, 2.0, 72], [-2, 1.4, 30], 60);
const emis = await page.evaluate(() => {
  const g = window.__game;
  const out = [];
  for (const p of g.peds.peds.slice(0, 5)) {
    const m = [];
    p.model.traverse(o => {
      const ms = o.isMesh || o.isSkinnedMesh ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const x of ms) if (/^(Shirt|Dress|Pants)/.test(x.name || '')) m.push(x.emissiveIntensity);
    });
    out.push(m);
  }
  return out;
});
console.log('cloth emissive dials:', JSON.stringify(emis));

// --- DAY: same edge street as the evidence batch (A/B vs s55b_ground_south) ---
await setTime(0.5);
await snap('day_edge_south', [-184, 1.8, 60], [-184, 1.2, 10], 60);
await snap('day_edge_junction', [-160, 2.2, 24], [-190, 1.2, 0], 60);
await snap('day_edge_close', [-176, 1.7, 30], [-183, 1.3, 10], 50);
// central street day (regression: weathering must not muddy Thamel)
await pedClose('day_central', 0, 46);
await snap('day_central_wide', [-4, 2.0, 72], [-2, 1.4, 30], 60);
console.log('ERRORS:', errors);
await browser.close();
server.kill();
process.exit(0);

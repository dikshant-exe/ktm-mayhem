// s55: fresh-eyes batch over the GENERIC PEDESTRIAN layer as itself.
// Crowds were last judged as a crowd in s7 (count/spread) and s53 judged the
// GIVERS' appearance, but generic peds — the largest night population — have
// never had a close-up since the Quaternius swap. Suspect carried in: peds
// get NO night cloth-lift (story.js givers + s54 dogs/cows got it; Ped.update
// doesn't even receive nightFactor).
// Scenes: night ped close-up, night wide street, day ped close-ups (front +
// side + variety), night kora pilgrims, day edge-tile street, plus code
// probes (material names, emissive, template census).
// Road-corridor rule: cameras within ~5m of a road centreline (s7 lesson).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4343;
mkdirSync('shots', { recursive: true });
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
await page.waitForTimeout(800);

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
  await page.screenshot({ path: `shots/s55_${name}.png` });
  console.log('shot', name);
}

// Set time of day and let a few live frames run so dayNight + lamps apply.
async function setTime(t) {
  await thaw();
  await page.evaluate(([t]) => { window.__game.dayNight.time = t; }, [t]);
  await step(8, 0.05);
  await freeze();
}

// Teleport the player near a point so 100m visibility windows fill.
async function movePlayer(x, z) {
  await page.evaluate(([x, z]) => {
    const g = window.__game;
    const p = g.player ? g.player.pos : g.focus().pos;
    p.x = x; p.z = z;
    if (g.player && g.player.model) { g.player.model.position.set(x, 0, z); }
    if (g.player && g.player.pos) { g.player.pos.set(x, 0, z); }
    const f = g.focus();
    if (f && f.pos) { f.pos.x = x; f.pos.z = z; }
  }, [x, z]);
}

// --- CODE PROBES -----------------------------------------------------------
console.log('--- probe: ped materials + night emissive ---');
await setTime(0.97); // full night
const probe = await page.evaluate(() => {
  const g = window.__game;
  const out = { night: g.dayNight.nightFactor, peds: [], mats: {} };
  const byName = {};
  for (const p of g.peds.peds) {
    if (!p.model.visible) continue;
    let mats = [];
    p.model.traverse(o => {
      const ms = o.isMesh || o.isSkinnedMesh ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of ms) {
        mats.push({
          name: m.name || '(unnamed)',
          color: m.color ? `#${m.color.getHexString()}` : null,
          emis: m.emissiveIntensity ?? null,
        });
        byName[m.name || '(unnamed)'] = (byName[m.name || '(unnamed)'] || 0) + 1;
      }
    });
    out.peds.push({ pos: [p.pos.x.toFixed(1), p.pos.z.toFixed(1)], mats });
    if (out.peds.length >= 4) break;
  }
  out.matNames = byName;
  // template census
  const tmpl = {};
  for (const p of g.peds.peds) {
    let n = '(?)';
    p.model.traverse(o => { if (o.userData && o.userData.template) n = o.userData.template; });
    tmpl[n] = (tmpl[n] || 0) + 1;
  }
  out.templates = tmpl;
  return out;
});
console.log(JSON.stringify(probe, null, 1));

// --- NIGHT SCENES ----------------------------------------------------------
// Pick the nearest visible ped to the player and shoot it close (camera on
// the road corridor: offset along the road axis, small lateral offset).
async function pedClose(name, night) {
  const info = await page.evaluate(() => {
    const g = window.__game;
    const f = g.focus();
    let best = null, bd = 1e9;
    for (const p of g.peds.peds) {
      if (!p.model.visible) continue;
      const d = Math.hypot(p.pos.x - f.pos.x, p.pos.z - f.pos.z);
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return null;
    return { pos: [best.pos.x, best.pos.z] };
  });
  if (!info) { console.log('no ped near', name); return; }
  const [px, pz] = info.pos;
  // camera 5m back and slightly to the side, low angle like a street phone cam
  await snap(name, [px - 4.4, 1.6, pz + 2.6], [px, 1.0, pz], 48);
  await snap(name + '_far', [px - 9, 2.2, pz + 5], [px, 1.1, pz], 55);
}

await movePlayer(0, 46); // central Thamel street
await setTime(0.97);
await pedClose('night_ped', true);
await snap('night_street_wide', [-4, 2.0, 72], [-2, 1.4, 30], 60);

// kora pilgrims at night
await movePlayer(23, 69);
await pedClose('night_kora', true);
await snap('night_plaza_wide', [8, 2.4, 62], [23, 1.2, 69], 62);

// --- DAY SCENES ------------------------------------------------------------
await setTime(0.5); // noon
await movePlayer(0, 46);
await pedClose('day_ped', false);
await snap('day_street_wide', [-4, 2.0, 72], [-2, 1.4, 30], 60);

// variety lineup: three different peds, same street
const trio = await page.evaluate(() => {
  const g = window.__game;
  const f = g.focus();
  const cands = g.peds.peds.filter(p => p.model.visible)
    .sort((a, b) => (Math.hypot(a.pos.x - f.pos.x, a.pos.z - f.pos.z)) - Math.hypot(b.pos.x - f.pos.x, b.pos.z - f.pos.z))
    .slice(0, 3).map(p => [p.pos.x, p.pos.z]);
  return cands;
});
console.log('trio', trio);
for (let i = 0; i < trio.length; i++) {
  const [px, pz] = trio[i];
  await snap(`day_ped_${i}`, [px - 4.4, 1.6, pz + 2.6], [px, 1.0, pz], 48);
}

// edge tile day
await movePlayer(-184, 0);
await snap('day_edge_street', [-184 - 4, 2.0, 30], [-184, 1.4, -10], 60);

console.log('ERRORS:', errors);
await browser.close();
server.kill();
process.exit(0);

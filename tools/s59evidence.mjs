// s59 evidence batch — least-recently-judged SCENES:
//   A. golden hour (0.73): canyon toward sun, market stall close, chai pasal
//   B. vehicle lineup at noon: taxi / tempo / micro-van / car close 3/4 shots
//   C. fireworks at night: chaos bursts over a street + celebrate at plaza
//   D. UI surface: HUD + cash + speedo + minimap + toast + story dialog
//   E. street dog close (day)
//   F. race gate at night (s57 only judged the day gate)
// Harness rules: build BEFORE run (preview serves dist); freeze before every
// snap; hide player model+scooter group in teleported shots; cameras on road
// corridors (roads = k*46, +-5m).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4391;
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
  await page.waitForTimeout(600);
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });
const step = (n, dt = 0.05) => page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) window.__stepOnce(dt); }, [n, dt]);
const setTime = t => page.evaluate(([t]) => { window.__game.dayNight.time = t; }, [t]);
const movePlayer = (x, z) => page.evaluate(([x, z]) => {
  const g = window.__game;
  const f = g.focus();
  if (f && f.pos) { f.pos.x = x; f.pos.z = z; }
  if (g.player && g.player.pos) g.player.pos.set(x, 0, z);
  // hide the whole scooter group + ped model (s58 note: hiding vehicle.model
  // alone still photobombs — hide via the group if one wraps it)
  if (g.player && g.player.model) g.player.model.visible = false;
  if (g.player && g.player.vehicle && g.player.vehicle.model) g.player.vehicle.model.visible = false;
}, [x, z]);
async function snap(name, from, to, fov = 58, hideUI = false) {
  await page.evaluate(([from, to, fov, hideUI]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
    if (hideUI) { const h = document.getElementById('hud'); if (h) h.style.display = 'none'; }
  }, [from, to, fov, hideUI]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s59_${name}.png` });
  console.log('shot', name);
}

// ---------- A. GOLDEN HOUR (0.73) ----------
await load('?time=0.73');
await setTime(0.73);
await step(10); await freeze();
await movePlayer(0, 60);
await snap('golden_canyon', [0, 1.7, 60], [0, 1.5, 0], 58);
await snap('golden_canyon_west', [-46, 1.7, -38], [-46, 1.5, 20], 58);
// market stall + chai pasal close-ups — find stalls
const stallInfo = await page.evaluate(() => {
  const g = window.__game;
  const out = { stalls: [], chai: null };
  const m = g.market;
  if (m && m.stalls) out.stalls = m.stalls.slice(0, 8).map(s => ({ x: +(s.pos?.x ?? s.x)?.toFixed?.(1), z: +(s.pos?.z ?? s.z)?.toFixed?.(1) }));
  if (g.chaiStop && g.chaiStop.pos) out.chai = { x: +g.chaiStop.pos.x.toFixed(1), z: +g.chaiStop.pos.z.toFixed(1) };
  return out;
});
console.log('stalls', JSON.stringify(stallInfo));
if (stallInfo.stalls[0]) {
  const s = stallInfo.stalls[0];
  await snap('golden_stall', [s.x + 4, 1.6, s.z + 5], [s.x, 1.1, s.z], 55);
}
if (stallInfo.chai) {
  const c = stallInfo.chai;
  await snap('golden_chai', [c.x + 5, 1.6, c.z + 6], [c.x, 1.2, c.z], 55);
}
thaw();

// ---------- B. VEHICLE LINEUP at noon ----------
await load('?time=0.5');
await page.evaluate(() => {
  const g = window.__game;
  const kinds = ['taxi', 'tempo', 'micro', 'car'];
  const found = [];
  for (const k of kinds) {
    const v = g.vehicles.vehicles.find(x => x.kind === k);
    if (v) found.push(v);
  }
  // also a parked parked-variety: parked micro
  window.__lineup = found;
  found.forEach((v, i) => {
    v.mode = 'parked'; v.speed = 0;
    v.pos.set(-6 + i * 4.5, 0, -46 + i * 0.3);
    v.heading = Math.PI * 0.06;
    v.mesh.position.copy(v.pos);
  });
});
await step(8); await freeze();
await movePlayer(0, -30);
const lineup = await page.evaluate(() => (window.__lineup || []).map(v => ({ k: v.kind, x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1) })));
console.log('lineup', JSON.stringify(lineup));
for (const v of lineup) {
  await snap(`veh_${v.k}`, [v.x + 3.2, 2.0, v.z + 6.5], [v.x, 1.0, v.z], 50);
}
await snap('veh_row', [-2, 2.4, -24], [-2, 1.0, -46], 55);
thaw();

// ---------- C. FIREWORKS at night ----------
await load('?time=0.97');
await page.evaluate(() => {
  const g = window.__game;
  g.fireworks.startChaos(6);
});
await step(40, 0.05); // let rockets rise + burst
freeze();
await movePlayer(0, 30);
await snap('fw_street', [0, 1.7, 46], [-6, 11, 10], 62);
await thaw();
await page.evaluate(() => { window.__game.fireworks.celebrate(window.__game.player.pos); });
await step(30, 0.05); freeze();
await snap('fw_plaza', [10, 1.7, 30], [0, 9, 14], 62);
thaw();

// ---------- D. UI SURFACE ----------
await load('?time=0.5');
await page.evaluate(() => {
  const g = window.__game;
  // force a toast + fake dialog text visible at the same time as HUD
  const t = document.getElementById('toast');
  if (t) { t.textContent = '🎨 Resprayed! The police lost you.'; t.classList.add('show'); }
});
await movePlayer(0, 0);
await step(5);
await page.screenshot({ path: 'shots/s59_ui_hud.png' });
console.log('shot ui_hud');
// dialog: teleport near chapter giver
const dlgInfo = await page.evaluate(() => {
  const g = window.__game;
  const ch = g.story.chapters && g.story.chapters[0];
  const spot = ch && ch.spot;
  if (!spot) return null;
  return { x: +spot.x.toFixed(1), z: +spot.z.toFixed(1) };
});
console.log('giver spot', JSON.stringify(dlgInfo));
if (dlgInfo) {
  await movePlayer(dlgInfo.x, dlgInfo.z + 4);
  await step(20);
  const dlg = await page.evaluate(() => {
    const d = document.getElementById('dialog');
    return { display: d ? d.style.display : null, text: d ? d.textContent.slice(0, 60) : null };
  });
  console.log('dialog', JSON.stringify(dlg));
  await page.screenshot({ path: 'shots/s59_ui_dialog.png' });
  console.log('shot ui_dialog');
}

// ---------- E. STREET DOG close (day) ----------
await load('?time=0.5');
const dogInfo = await page.evaluate(() => {
  const g = window.__game;
  const dogs = (g.peds && g.peds.dogs) || [];
  return dogs.filter(d => d && d.pos).slice(0, 6).map(d => ({ x: +d.pos.x.toFixed(1), z: +d.pos.z.toFixed(1) }));
});
console.log('dogs', JSON.stringify(dogInfo));
if (dogInfo[0]) {
  const d = dogInfo[0];
  await movePlayer(d.x, d.z + 5);
  await step(4); freeze();
  await snap('dog_close', [d.x + 2.2, 1.3, d.z + 4.2], [d.x, 0.6, d.z], 48);
  thaw();
}

// ---------- F. RACE GATE at night ----------
await load('?time=0.97');
await step(10); freeze(); await movePlayer(0, 8);
await snap('race_gate_night', [0, 1.7, 8], [0, 1.6, -29], 58);
thaw();

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

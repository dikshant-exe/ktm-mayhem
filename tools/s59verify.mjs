// s59 verify — (1) tempo driver-head clamp (post-fix close shot + census),
// (2) dog close-up from a LEGAL corridor camera (s59 evidence shot was
// engulfed by a facade — harness, not scene), (3) race gate at night framed
// properly (the evidence shot missed it entirely).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4393;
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
  await page.screenshot({ path: `shots/s59v_${name}.png` });
  console.log('shot', name);
}

// ---------- 1. TEMPO driver head ----------
await load('?time=0.5');
await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles.vehicles.find(x => x.kind === 'tempo');
  if (!v) return;
  window.__tempo = v;
  v.mode = 'parked'; v.speed = 0;
  v.pos.set(0, 0, -46);
  v.heading = Math.PI * 0.02;
  v.mesh.position.copy(v.pos);
});
await step(6); freeze();
const census = await page.evaluate(() => window.__driverProbe().filter(d => ['tempo', 'micro', 'taxi', 'car', 'police', 'ambulance'].includes(d.kind)));
console.log('driver census', JSON.stringify(census));
await snap('tempo_close', [4.5, 2.4, -39.5], [0, 1.3, -46], 46);
// top-down on the canopy
await snap('tempo_top', [0, 6.5, -40.5], [0, 1.2, -46], 50);
thaw();

// ---------- 2. DOG close, corridor-safe ----------
await load('?time=0.5');
const dog = await page.evaluate(() => {
  const g = window.__game;
  const dogs = (g.peds && g.peds.dogs) || [];
  const roadLines = k => Math.abs(k / 46 - Math.round(k / 46)) < 0.06;
  // pick a dog ON a road line (legal corridor)
  for (const d of dogs) {
    if (!d || !d.pos) continue;
    if (roadLines(d.pos.x) || roadLines(d.pos.z)) return { x: +d.pos.x.toFixed(1), z: +d.pos.z.toFixed(1), rx: +d.pos.x.toFixed(1), rz: +d.pos.z.toFixed(1) };
  }
  return null;
});
console.log('dog', JSON.stringify(dog));
if (dog) {
  await freeze();
  // camera further down the SAME road line the dog sits on
  const onX = Math.abs(dog.x / 46 - Math.round(dog.x / 46)) < 0.06;
  const from = onX ? [dog.x, 1.2, dog.z + 3.2] : [dog.x + 3.2, 1.2, dog.z];
  const to = onX ? [dog.x, 0.5, dog.z] : [dog.x, 0.5, dog.z];
  await snap('dog_close', from, to, 44);
  thaw();
}

// ---------- 3. RACE GATE at night ----------
await load('?time=0.97');
await step(6); freeze();
await snap('race_gate_night', [3, 1.7, -14], [0, 2.4, -29], 58);
await snap('race_gate_night_wide', [0, 1.7, -2], [0, 2.0, -30], 62);
thaw();

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

// s51d: verify the market stall re-dress (brighter tarps + shelf rack) from
// the same two angles that failed, plus an aimed nakabandi shot (camera on
// the road, looking along it at the known rb coords).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4327;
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
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });
const stepDrive = (n, dt = 0.05, speed = 12) => page.evaluate(([n, dt, speed]) => {
  const g = window.__game;
  for (let i = 0; i < n; i++) {
    if (g.state.vehicle) g.state.vehicle.speed = speed;
    window.__stepOnce(dt);
  }
}, [n, dt, speed]);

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
  await page.screenshot({ path: `shots/s51d_${name}.png` });
  console.log('shot', name);
}

// ---------- 1. Market row re-judge (the two failing angles) ----------
await load('?time=0.5');
await freeze();
await snap('market_day', [0, 1.7, -20], [6.5, 1.6, -30], 55);
await snap('market_stall_close', [2.5, 1.9, -24], [6.8, 1.5, -30], 60);
await thaw();

// Night market re-check (tarps under lamps)
await load('?time=0.93');
await freeze();
await snap('market_night', [0, 1.7, -20], [6.5, 1.6, -30], 55);
await thaw();

// ---------- 2. Aimed nakabandi ----------
await load('?time=0.5');
await page.evaluate(() => {
  const g = window.__game;
  g.player.pos.set(1.5, 0, 60); // on road x=0 heading south? drive along z? roadblock needs driving+speed
  g.player.heading = Math.PI;   // face -z... heading semantics: probe
  const s = g.vehicles.vehicles.find((x) => x.kind === 'scooter' && x.mode === 'parked');
  if (s) { s.pos.set(1.5, 0, 58.5); s.mesh.position.copy(s.pos); }
  window.__giveCar();
  g.police.addCrime(4.5);
});
await stepDrive(200); // 10s south along x~1.5
await freeze();
const rb = await page.evaluate(() => {
  const g = window.__game;
  const v = g.state.vehicle;
  return {
    p: v ? v.pos.toArray().map(n => +n.toFixed(1)) : null,
    rb: g.police.roadblock ? { cx: g.police.roadblock.cx, cz: g.police.roadblock.cz, vertical: g.police.roadblock.vertical } : null,
  };
});
console.log('nakabandi', JSON.stringify(rb));
if (rb.rb) {
  const { cx, cz, vertical } = rb.rb;
  // camera 22m behind the barrier along its approach axis, 3.2m up, on the road
  const from = vertical ? [cx + 1.5, 3.2, cz + 22] : [cx + 22, 3.2, cz + 1.5];
  await snap('nakabandi_ahead', from, [cx, 1.2, cz], 58);
  const from2 = vertical ? [cx - 10, 2.2, cz - 14] : [cx - 14, 2.2, cz - 10];
  await snap('nakabandi_glance', from2, [cx, 1.1, cz], 55);
} else {
  console.log('NO ROADBLOCK SPAWNED');
}
await thaw();

console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

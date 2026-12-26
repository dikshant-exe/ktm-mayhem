// s68: probe the police cruiser's live materials — which mesh carries qhead,
// its color/emissive/intensity at noon, plus the body paint split. Parked on
// the road centreline, frozen frame, front 3/4 shot for reference.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4468;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);

const info = await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  if (g.dayNight) g.dayNight.time = 0.5;
  window.__setPaused(true);
  window.__raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;

  const v = window.__spawnKind('police');
  v.pos.set(0.8, 0, -30);
  v.heading = 0;
  v.mesh.position.set(0.8, 0, -30);
  v.mesh.rotation.set(0, 0, 0);
  v.mesh.updateMatrixWorld(true);

  const out = { dayNight: g.dayNight ? g.dayNight.time : null, night: g.dayNight ? g.dayNight.nightFactor : null, mats: [], lights: !!v.headlight, lightbar: !!v.lightbar };
  v.mesh.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      out.mats.push({
        mesh: o.name || '(unnamed)', mat: m.name || '(anon)',
        color: '#' + m.color.getHexString(),
        emissive: m.emissive ? '#' + m.emissive.getHexString() : null,
        ei: m.emissiveIntensity,
        hasMap: !!m.map, vertexColors: !!m.vertexColors,
      });
    }
  });
  // dedupe by mat name
  const seen = {};
  out.mats = out.mats.filter(e => { const k = e.mesh + '|' + e.mat; if (seen[k]) return false; seen[k] = 1; return true; });
  return out;
});
console.log(JSON.stringify(info, null, 1));

// reference front 3/4 shot
await page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
  cam.position.set(4.2, 2.2, -24.5);
  cam.lookAt(0.8, 0.9, -29.5);
  cam.updateMatrixWorld(true);
  window.__applyFog(0.5);
  g.renderer.render(g.scene, cam);
});
await page.waitForTimeout(120);
await page.screenshot({ path: 'shots/s68_cop_ref.png', timeout: 20000 });

console.log('ERRORS:', errors[0] || 'none');
await browser.close();
server.kill();
process.exit(0);

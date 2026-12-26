// s68: cop close-ups (nose 2.5m, flank 4m, rear 4m) + enter-prompt check.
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

const setup = () => {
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
  // let the day/night lamp dial run once so lamps are at their REAL noon values
  window.__dialOnce && window.__dialOnce();
  return true;
};
await page.evaluate(setup);

const shot = async (name, ex, ey, ez, tx, ty, tz) => {
  await page.evaluate(([ex, ey, ez, tx, ty, tz]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(ex, ey, ez);
    cam.lookAt(tx, ty, tz);
    cam.updateMatrixWorld(true);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, cam);
  }, [ex, ey, ez, tx, ty, tz]);
  await page.waitForTimeout(80);
  await page.screenshot({ path: `shots/${name}.png`, timeout: 20000 });
  console.log('shot', name);
};

// nose is +z: cop faces +z at z=-30
await shot('s68_cop_nose', 0.8, 0.9, -26.5, 0.8, 0.8, -30);
await shot('s68_cop_flank', 4.5, 1.4, -28, 0.8, 0.8, -30);
await shot('s68_cop_rear', 0.8, 1.2, -34.5, 0.8, 0.9, -30);

// enter-prompt reality check: put the ON-FOOT player 2m from the cop
const prompt = await page.evaluate(() => {
  const g = window.__game;
  const v = g.vehicles ? g.vehicles.vehicles.find(x => x.spec.label === 'Police Cruiser') : null;
  if (!v) return 'NO police vehicle registered: ' + (g.vehicles ? g.vehicles.vehicles.length + ' vehicles' : 'no vehicles');
  // teleport player next to it
  g.player.pos.set(v.pos.x + 2.2, 0, v.pos.z);
  if (g.updateEnterHint) g.updateEnterHint(g.vehicles.nearest(g.player.pos, 3.2));
  const hint = document.getElementById('enterHintText') || document.querySelector('#enterHint span, #enterHint');
  return 'hint text: ' + (hint ? hint.textContent : '(not found)');
});
console.log(prompt);

console.log('ERRORS:', errors[0] || 'none');
await browser.close();
server.kill();
process.exit(0);

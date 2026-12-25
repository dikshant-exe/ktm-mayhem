// s61 evidence: fleet in context — day street, police close, night, wreck.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4427;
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
  await page.evaluate(() => { const g = window.__game; g.monsoon.timer = 99999; g.monsoon.rain = 0; });
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });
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
  await page.screenshot({ path: `shots/s61_${name}.png` });
  console.log('shot', name);
}
// day street
await load('?time=0.5');
await freeze();
await snap('day_street', [0, 1.7, -8], [0, 2.2, -70], 62);
await snap('day_market_row', [8, 1.7, -30], [-28, 1.4, -42], 58);
await thaw();
// police close: force wanted, freeze a cruiser next to the player
await load('?time=0.5');
{
  await page.evaluate(() => { const g = window.__game; g.police.wanted = 2; for (let i = 0; i < 40; i++) window.__stepOnce(1 / 30); });
  await freeze();
  const pose = await page.evaluate(() => {
    const g = window.__game;
    const cop = g.vehicles.vehicles.find(v => v.kind === 'police');
    if (!cop) return null;
    cop.mode = 'parked';
    cop.pos.set(g.player.pos.x + 4, 0, g.player.pos.z - 3);
    cop.heading = 0.5;
    cop.mesh.position.copy(cop.pos);
    cop.mesh.rotation.y = cop.heading;
    const p = g.player.pos;
    return [[p.x - 1.2, 1.6, p.z + 4.5], [cop.pos.x, 1.0, cop.pos.z]];
  });
  if (pose) await snap('police_close', pose[0], pose[1], 55);
  else console.log('NO COP');
  await thaw();
}
// night street
await load('?time=0.92');
await freeze();
await snap('night_street', [0, 1.7, -8], [0, 2.2, -70], 62);
await thaw();
// parked row day (kerbside)
await load('?time=0.5');
await freeze();
await snap('parked_row', [6, 1.7, 20], [-30, 1.0, 46], 58);
await thaw();
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);

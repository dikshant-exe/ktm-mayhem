// s37b: chase-in-action with cruisers genuinely closing. No parking,
// no teleport — crime, sim seconds, then freeze mid-pursuit and shoot
// from behind/beside the player toward the nearest cruiser.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4277;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

const setup = await page.evaluate(() => {
  const g = window.__game;
  // player stays on foot beside the scooter (enterVehicle is module-local);
  // police targets player.pos either way
  g.player.placeAt(new g.THREE.Vector3(0, 0, 0), 0);
  g.police.addCrime(1.6);
  for (let i = 0; i < 210; i++) window.__stepOnce(1 / 30); // 7s of pursuit
  const cs = g.police.cruisers.map(c => ({ d: +c.pos.distanceTo(g.player.pos).toFixed(1), p: c.pos.toArray().map(v => +v.toFixed(1)) }));
  return { stars: g.police.stars, cruisers: cs, player: g.player.pos.toArray().map(v => +v.toFixed(1)) };
});
console.log(JSON.stringify(setup));

await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
// shoot toward the closest cruiser from a chase-cam behind the player
const shot = await page.evaluate(() => {
  const g = window.__game;
  const c = g.police.cruisers.reduce((a, b) => a.pos.distanceTo(g.player.pos) < b.pos.distanceTo(g.player.pos) ? a : b);
  const p = g.player.pos;
  const dir = new g.THREE.Vector3().subVectors(c.pos, p); dir.y = 0;
  const d = dir.length(); dir.normalize();
  const side = new g.THREE.Vector3(-dir.z, 0, dir.x);
  const from = p.clone().addScaledVector(dir, Math.max(6, d * 0.45)).addScaledVector(side, 3.5);
  from.y = 2.6;
  return { from: from.toArray().map(v => +v.toFixed(1)), to: [c.pos.x, 1.1, c.pos.z], d: +d.toFixed(1) };
});
console.log('cam:', JSON.stringify(shot));
await page.evaluate(([from, to]) => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.3, 4000);
  cam.position.set(...from);
  cam.lookAt(...to);
  cam.updateMatrixWorld(true);
  g.renderer.render(g.scene, cam);
}, [shot.from, shot.to]);
await page.waitForTimeout(120);
await page.screenshot({ path: 'shots/s37c_chase_live.png' });
console.log('shot chase_live');
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);

// Session-11 verify round 2: fireworks bursts (headless slow-mo needs long
// waits) + tempo swarm posed along the convoy's own lane (line-to-tempos
// poses keep landing the camera inside shopfronts).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function snap(name, time, pre, post = null, waitMs = 2500) {
  const q = time ? `?time=${time}` : '/';
  await page.goto(`http://localhost:4173/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  if (pre) await page.evaluate(pre);
  await page.waitForTimeout(waitMs);
  if (post) await page.evaluate(post);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

// 1-2. fireworks: chaos mode, first burst lands ~10-14s real in slow-mo
await snap('s11w_fw1', 0.97, () => {
  const g = window.__game;
  g.player.placeAt({ x: 4, y: 0, z: -18 }, 0);
  g.fireworks.startChaos(120);
}, null, 13000);

await snap('s11w_fw2', 0.97, () => {
  const g = window.__game;
  g.player.placeAt({ x: 4, y: 0, z: -18 }, 0);
  g.fireworks.startChaos(120);
}, null, 17000);

// 3-4. tempo parade: stand ON the lead tempo's lane, 16m back, facing it
await snap('s11w_swarm1', 0.5, () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
  g.swarm.timer = 0;
}, () => {
  const g = window.__game;
  const conv = g.swarm.convoy || [];
  if (!conv.length) return;
  const t = conv[0];
  t.mesh.updateMatrixWorld(true);
  const ry = t.mesh.rotation.y;
  const fx = Math.sin(ry), fz = Math.cos(ry);
  const px = t.pos.x - fx * 16, pz = t.pos.z - fz * 16;
  g.player.placeAt({ x: px, y: 0, z: pz }, Math.atan2(fx, fz));
}, 11000);

await snap('s11w_swarm2', 0.5, () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
  g.swarm.timer = 0;
}, () => {
  const g = window.__game;
  const conv = g.swarm.convoy || [];
  if (!conv.length) return;
  const t = conv[0];
  t.mesh.updateMatrixWorld(true);
  const ry = t.mesh.rotation.y;
  const fx = Math.sin(ry), fz = Math.cos(ry);
  const px = t.pos.x - fx * 26, pz = t.pos.z - fz * 26;
  g.player.placeAt({ x: px, y: 0, z: pz }, Math.atan2(fx, fz));
}, 9000);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

// Session-11 evidence batch: scenes never/rarely judged — sunrise, stunt ramp,
// fireworks, police cruiser, tempo swarm, HUD. One server run, several snaps.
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

async function snap(name, time, place, waitMs = 2500) {
  const q = time ? `?time=${time}` : '/';
  await page.goto(`http://localhost:4173/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  await page.evaluate(place);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

// 1. sunrise street canyon facing east-ish (+X = heading -PI/2... forward=(sin h,0,cos h))
await snap('s11a_sunrise_east', 0.28, () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, -Math.PI / 2); // face -X
});

// 2. sunrise facing the other way (west) — mountains catch early light?
await snap('s11a_sunrise_west', 0.28, () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, Math.PI / 2); // face +X
});

// 3. stunt ramp at (roads[3], roads[3]+8) = (-46,-38), facing +Z
await snap('s11b_ramp', 0.5, () => {
  const g = window.__game;
  g.player.placeAt({ x: -46, y: 0, z: -54 }, 0);
});

// 4. ramp close-up from its side (judge the wedge + stripes)
await snap('s11b_ramp_side', 0.5, () => {
  const g = window.__game;
  g.player.placeAt({ x: -40, y: 0, z: -42 }, Math.PI / 2); // face +X toward ramp line
});

// 5. fireworks burst at night — two celebratory rockets 20m ahead
await snap('s11c_fireworks', 0.97, () => {
  const g = window.__game;
  g.player.placeAt({ x: 4, y: 0, z: -18 }, 0);
  // fireworks not on __game — trip the edge-triggered flag input.js exposes
  g.input.fireworkPressed = true;
}, 10000);

// 6. police cruiser approaching at 3 stars — pose camera toward nearest cruiser
await snap('s11d_police', 0.5, () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
  g.police.addCrime(3);
}, 6000);

// 7. same but face the nearest cruiser right before the shot
await snap('s11d_police_face', 0.5, () => {
  const g = window.__game;
  const cs = g.police.cruisers || [];
  if (!cs.length) return;
  let best = cs[0], bd = 1e9;
  for (const c of cs) { const d = c.pos.distanceTo(g.player.pos); if (d < bd) { bd = d; best = c; } }
  const p = g.player.pos, cp = best.pos;
  const dir = Math.atan2(cp.x - p.x, cp.z - p.z);
  // stand 14m from the cruiser along the line between us
  g.player.placeAt({ x: cp.x - Math.sin(dir) * 14, y: 0, z: cp.z - Math.cos(dir) * 14 }, dir);
}, 1200);

// 8. tempo swarm convoy — force the timer, wait for spawn, face nearest tempo
await snap('s11e_swarm', 0.5, () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
  g.swarm.timer = 0;
}, 9000);

await snap('s11e_swarm_face', 0.5, () => {
  const g = window.__game;
  const conv = g.swarm.convoy || [];
  if (!conv.length) return;
  let best = conv[0], bd = 1e9;
  for (const c of conv) { const d = c.pos.distanceTo(g.player.pos); if (d < bd) { bd = d; best = c; } }
  const p = g.player.pos, cp = best.pos;
  const dir = Math.atan2(cp.x - p.x, cp.z - p.z);
  g.player.placeAt({ x: cp.x - Math.sin(dir) * 16, y: 0, z: cp.z - Math.cos(dir) * 16 }, dir);
}, 1200);

// 9. HUD detail — day street, default HUD visible (zoom crop separately)
await snap('s11f_hud', 0.5, () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
  g.police.addCrime(2);
}, 1500);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

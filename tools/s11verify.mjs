// Session-11 verify batch: rebuilt stunt ramp, banner back face, dawn tint,
// fireworks bursts, late-pose police + swarm shots (pose AFTER waiting —
// cruisers/tempos keep driving during the settle wait, s10 lesson).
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
  if (post) await page.evaluate(post); // right before the frame — late pose
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

// 1-2. rebuilt ramp: head-on from the low end + 3/4 from the side
await snap('s11v_ramp_front', 0.5, () => {
  const g = window.__game;
  g.player.placeAt({ x: -46, y: 0, z: -52 }, 0);
});
await snap('s11v_ramp_34', 0.5, () => {
  const g = window.__game;
  g.player.placeAt({ x: -42, y: 0, z: -44 }, 0.8);
});

// 3. ramp from BEHIND (tall back wall + posts were the floating-plank tell)
await snap('s11v_ramp_behind', 0.5, () => {
  const g = window.__game;
  g.player.placeAt({ x: -46, y: 0, z: -32 }, Math.PI);
});

// 4. banner from the NORTH approach (was mirrored)
await snap('s11v_banner_north', 0.5, () => {
  const g = window.__game;
  const s = g.races?.ring?.position || { x: 0, z: -92 };
  g.player.placeAt({ x: s.x, y: 0, z: s.z + 26 }, Math.PI);
});

// 5. dawn: warm tint now? windows dark?
await snap('s11v_dawn', 0.28, () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, Math.PI / 2);
});

// 6. fireworks: chaos mode on, shoot on a burst cadence
await snap('s11v_fireworks', 0.97, () => {
  const g = window.__game;
  g.player.placeAt({ x: 4, y: 0, z: -18 }, 0);
  g.fireworks.startChaos(60);
}, null, 5000);

// 7. police: pose toward nearest cruiser RIGHT before the frame
await snap('s11v_police', 0.5, () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
  g.police.addCrime(3);
}, () => {
  const g = window.__game;
  const cs = g.police.cruisers || [];
  if (!cs.length) return;
  let best = cs[0], bd = 1e9;
  for (const c of cs) { const d = c.pos.distanceTo(g.player.pos); if (d < bd) { bd = d; best = c; } }
  const p = g.player.pos, cp = best.pos;
  const dir = Math.atan2(cp.x - p.x, cp.z - p.z);
  g.player.placeAt({ x: cp.x - Math.sin(dir) * 13, y: 0, z: cp.z - Math.cos(dir) * 13 }, dir);
}, 6000);

// 8. tempo swarm: late pose toward nearest convoy tempo
await snap('s11v_swarm', 0.5, () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
  g.swarm.timer = 0;
}, () => {
  const g = window.__game;
  const conv = g.swarm.convoy || [];
  if (!conv.length) return;
  let best = conv[0], bd = 1e9;
  for (const c of conv) { const d = c.pos.distanceTo(g.player.pos); if (d < bd) { bd = d; best = c; } }
  const p = g.player.pos, cp = best.pos;
  const dir = Math.atan2(cp.x - p.x, cp.z - p.z);
  g.player.placeAt({ x: cp.x - Math.sin(dir) * 15, y: 0, z: cp.z - Math.cos(dir) * 15 }, dir);
}, 9000);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

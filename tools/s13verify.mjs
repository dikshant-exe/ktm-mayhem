// Session-13 verify: marker daylight-glow fix A/B (noon vs night), plus
// re-shoots of the two harness-broken evidence shots: tempo parade (pose
// BEHIND the convoy's tail, on the road) and the full-city aerial
// (frozen-frame custom camera — the chase cam overrides manual moves).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function snap(name, url, place, waitMs = 2500) {
  await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  await page.evaluate(place);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

// 1+2. mission pickup marker pinned to a road point 14m ahead, noon vs dusk
const pinMarker = () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -60 }, 0); // face +Z
  const m = g.missions.pickup;
  m.position.set(0, 0, -46);
  m.visible = true;
  g.missions.pickupPos = { x: 0, z: -46 };
  g.missions.state = 'toPickup';
  g.missions.timer = 999;
};
await snap('s13v_marker_noon', '/', pinMarker, 1800);
await snap('s13v_marker_night', '/?time=0.93', pinMarker, 1800);

// 3. race start ring halo at noon (was a glowing gold coin)
await snap('s13v_race_noon', '/', () => {
  const g = window.__game;
  g.player.placeAt({ x: 0, y: 0, z: -50 }, 0);
}, 1500);

// 4. parade re-shoot: tail car of the convoy, posed behind its own lane
await snap('s13v_parade', '/', () => {
  const g = window.__game;
  g.swarm._spawn();
  const c = g.swarm.convoy;
  const tail = c[c.length - 1];
  const h = tail.heading ?? 0;
  // 16m behind the tail car, looking forward along the convoy's travel
  g.player.placeAt({ x: tail.pos.x - Math.sin(h) * 16, y: 0, z: tail.pos.z - Math.cos(h) * 16 }, h);
}, 1500);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);

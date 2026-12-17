// s10 close-ups: tempo rear detail (wheels? tail? driver head?) and the
// black jagged silhouette at the end of the rain-night street.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

async function snap(name, url, body, waitMs = 2000) {
  await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  await page.evaluate(`(() => { const g = window.__game; ${body} })()`);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

// Tempo pinned on an empty road stretch, player 6m behind at eye height.
await snap('s10d_tempo_back', '?time=0.5', `
  const v = g.vehicles.vehicles.find(x => x.kind === 'tempo');
  v.mode = 'traffic'; v.parked = false;
  v.pos.set(1.5, 0, -40); v.heading = Math.PI;
  v.mesh.position.copy(v.pos); v.mesh.rotation.y = Math.PI;
  v.speed = 0;
  g.player.placeAt({ x: 1.5, y: 0, z: -34 }, Math.PI);
`);
// Tempo 3/4 rear.
await snap('s10d_tempo_34', '?time=0.5', `
  const v = g.vehicles.vehicles.find(x => x.kind === 'tempo');
  v.mode = 'traffic'; v.parked = false;
  v.pos.set(1.5, 0, -40); v.heading = Math.PI;
  v.mesh.position.copy(v.pos); v.mesh.rotation.y = Math.PI;
  v.speed = 0;
  g.player.placeAt({ x: -3.5, y: 0, z: -35 }, Math.PI * 0.62);
`);

// Rain-night: walk toward the black silhouette (it sat at the far end of the
// north-south road from z=-23; approach to z=-70 and re-frame).
await snap('s10d_blacksil', '?time=0.97&rain=1', `
  g.dayNight.powerOn = true; g.dayNight.powerTimer = 99999;
  g.player.placeAt({ x: 1.5, y: 0, z: -70 }, 0);
`);

console.log('done');
await browser.close(); server.kill(); process.exit(0);
